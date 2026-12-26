const BASE_INSTRUCTIONS = [
  "You are an assistant inside Command-Z, a desktop command palette.",
  "Answer concisely in Markdown. Use tools when they improve accuracy,",
  "and keep working until the task is complete.",
  "When you create a file, always link to it in your answer.",
].join(" ");

const createChat = () => ({
  messages: [],
  history: [],
  controller: null,
  status: "",
});

let chat = createChat();
let timer;
const watchers = new Set();

const state = () => ({ busy: Boolean(chat.controller), status: chat.status });
const snapshot = () => ({
  type: "snapshot",
  messages: chat.messages,
  ...state(),
});
const broadcast = (data) => watchers.forEach((emit) => emit(data));

function publishAll() {
  clearTimeout(timer);
  timer = undefined;
  broadcast(snapshot());
}

function publishLast() {
  timer ??= setTimeout(() => {
    timer = undefined;
    const message = chat.messages.at(-1);
    if (message) broadcast({ type: "message", message, ...state() });
  }, 50);
}

function watch(emit, signal) {
  watchers.add(emit);
  emit(snapshot());
  return new Promise((resolve) => {
    signal.addEventListener(
      "abort",
      () => {
        watchers.delete(emit);
        resolve();
      },
      { once: true },
    );
  });
}

function addFiles(reply, item) {
  const citations = (item.content ?? [])
    .flatMap((part) => part.annotations ?? [])
    .filter((note) => note.type === "container_file_citation");
  let added = false;

  for (const note of citations) {
    if (reply.files.some((file) => file.fileId === note.file_id)) continue;
    reply.files.push({
      fileId: note.file_id,
      containerId: note.container_id,
      name: note.filename,
    });
    added = true;
  }
  return added;
}

async function download(fileId, config, signal) {
  const file = chat.messages
    .flatMap((message) => message.files ?? [])
    .find((entry) => entry.fileId === fileId);
  if (!file) throw new Error("That file is not part of this chat.");

  const apiKey = (await config.get("apiKey")).trim();
  const url =
    "https://api.openai.com/v1/containers/" +
    `${encodeURIComponent(file.containerId)}/files/` +
    `${encodeURIComponent(file.fileId)}/content`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal,
  });
  if (!response.ok) {
    throw new Error(
      `Download failed (${response.status}). The file may have expired.`,
    );
  }
  return {
    name: file.name,
    bytes: new Uint8Array(await response.arrayBuffer()),
  };
}

async function buildAgent(config) {
  const keys = [
    "apiKey",
    "model",
    "instructions",
    "webSearch",
    "codeInterpreter",
    "fileSearch",
    "vectorStoreIds",
  ];
  const [apiKey, model, custom, web, code, files, stores] = await Promise.all(
    keys.map((key) => config.get(key)),
  );
  if (!apiKey.trim()) {
    throw new Error("Add your API key in Addons → ChatGPT → Settings.");
  }

  const sdk = require("@openai/agents");
  const ids = stores
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (files && !ids.length) {
    throw new Error("File search needs at least one vector store ID.");
  }

  const tools = [];
  if (web) tools.push(sdk.webSearchTool());
  if (code) tools.push(sdk.codeInterpreterTool());
  if (files) tools.push(sdk.fileSearchTool(ids));

  const agent = new sdk.Agent({
    name: "Command-Z Assistant",
    instructions: [BASE_INSTRUCTIONS, custom].filter(Boolean).join("\n\n"),
    model: model.trim() || "gpt-6-luna",
    tools,
  });
  const runner = new sdk.Runner({
    modelProvider: new sdk.OpenAIProvider({ apiKey: apiKey.trim() }),
    tracingDisabled: true,
  });
  return { agent, runner };
}

function toolStatus(type) {
  if (type.startsWith("response.web_search_call")) return "Searching the web…";
  if (type.startsWith("response.code_interpreter_call")) return "Running code…";
  if (type.startsWith("response.file_search_call")) return "Searching files…";
  return "";
}

async function generate(target, text, reply, config) {
  const { signal } = target.controller;
  const input = { role: "user", content: text };
  let history;

  try {
    const { agent, runner } = await buildAgent(config);
    signal.throwIfAborted();
    const result = await runner.run(agent, [...target.history, input], {
      stream: true,
      signal,
      maxTurns: null,
    });

    for await (const event of result) {
      if (signal.aborted) break;
      if (event.type !== "raw_model_stream_event") continue;
      const { data } = event;

      if (data.type === "output_text_delta") {
        if (!reply.content) reply.createdAt = Date.now();
        reply.content += data.delta;
        target.status = "";
      } else if (data.type === "model") {
        const raw = data.event;
        const status = toolStatus(raw?.type ?? "");
        if (status) target.status = status;
        else if (
          raw?.type === "response.output_item.done" &&
          raw.item?.type === "message"
        ) {
          if (!addFiles(reply, raw.item)) continue;
        } else if (
          raw?.type === "response.output_item.added" &&
          raw.item?.type === "message" &&
          reply.content
        ) {
          reply.content += "\n\n";
        } else continue;
      } else continue;

      if (chat === target) publishLast();
    }

    if (!signal.aborted) {
      await result.completed;
      if (result.error) throw result.error;
      history = result.history;
    }
  } catch (error) {
    if (!signal.aborted) reply.error = String(error?.message ?? error);
  } finally {
    reply.stopped = signal.aborted;
    if (history) {
      target.history = history;
    } else if (reply.content) {
      target.history.push(input, {
        role: "assistant",
        status: "completed",
        content: [{ type: "output_text", text: reply.content }],
      });
    }
    target.controller = null;
    target.status = "";
    if (chat === target) publishAll();
  }
}

function send(value, config) {
  const text = value.trim();
  if (!text || chat.controller) return { ok: false };

  const createdAt = Date.now();
  const reply = {
    id: crypto.randomUUID(),
    role: "assistant",
    content: "",
    createdAt,
    files: [],
  };
  chat.messages.push(
    {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      createdAt,
    },
    reply,
  );
  chat.controller = new AbortController();
  publishAll();
  void generate(chat, text, reply, config);
  return { ok: true };
}

const stop = () => chat.controller?.abort();

function reset() {
  stop();
  chat = createChat();
  publishAll();
}

module.exports = { send, stop, reset, watch, download };
