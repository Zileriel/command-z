const windows = require("./windows.cjs");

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
  approval: null,
  decide: null,
});

let chat = createChat();
let timer;
const watchers = new Set();

const state = () => ({
  busy: Boolean(chat.controller),
  approval: chat.approval,
});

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

function confirm(target, message) {
  const { signal } = target.controller;

  if (signal.aborted) return Promise.resolve(false);

  return new Promise((resolve) => {
    let settled = false;

    const finish = (approved) => {
      if (settled) return;
      settled = true;

      signal.removeEventListener("abort", cancel);
      target.approval = null;
      target.decide = null;

      if (chat === target) publishAll();
      resolve(approved);
    };

    const cancel = () => finish(false);

    target.approval = message;
    target.decide = finish;

    signal.addEventListener("abort", cancel, { once: true });

    if (chat === target) publishAll();
  });
}

function decide(approved) {
  chat.decide?.(approved);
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

async function buildAgent(config, host, controller, target) {
  const keys = [
    "apiKey",
    "model",
    "instructions",
    "webSearch",
    "codeInterpreter",
    "fileSearch",
    "vectorStoreIds",
    "terminal",
    "computerUse",
    "terminalApproval",
  ];
  const [
    apiKey,
    model,
    custom,
    web,
    code,
    files,
    stores,
    terminal,
    computer,
    terminalApproval,
  ] = await Promise.all(keys.map((key) => config.get(key)));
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

  if ((terminal || computer) && process.platform !== "win32") {
    throw new Error("Terminal and computer use are only supported on Windows.");
  }

  const tools = [];
  if (web) tools.push(sdk.webSearchTool());
  if (code) tools.push(sdk.codeInterpreterTool());
  if (files) tools.push(sdk.fileSearchTool(ids));

  if (terminal) {
    const { z } = require("zod");
    tools.push(
      sdk.tool({
        name: "run_command",
        description:
          "Run a PowerShell command on the user's Windows PC. cwd defaults to the home folder.",
        parameters: z.object({
          command: z.string().max(2000),
          cwd: z.string().nullable(),
        }),
        needsApproval: terminalApproval,
        execute: ({ command, cwd }) =>
          windows.runCommand(command, cwd, controller.signal),
      }),
    );
  }

  const agent = new sdk.Agent({
    name: "Command-Z Assistant",
    instructions: [BASE_INSTRUCTIONS, custom].filter(Boolean).join("\n\n"),
    model: model.trim() || "gpt-6-luna",
    tools,
    modelSettings: { reasoning: { effort: "low", summary: "concise" } },
  });
  const runner = new sdk.Runner({
    modelProvider: new sdk.OpenAIProvider({ apiKey: apiKey.trim() }),
    tracingDisabled: true,
  });

  let close = () => {};
  if (computer) {
    const desktop = await windows.createComputer(host, controller);
    close = desktop.close;
    agent.tools.push(
      sdk.computerTool({
        computer: desktop.computer,
        needsApproval: false,
        onSafetyCheck: async ({ pendingSafetyChecks }) =>
          pendingSafetyChecks.length === 0 ||
          confirm(
            target,
            "OpenAI flagged a safety concern. Continue?\n\n" +
              pendingSafetyChecks.map((check) => check.message).join("\n"),
          ),
      }),
    );
  }

  return { agent, runner, close, maxTurns: 50 };
}

function describe({ rawItem }) {
  if (rawItem.type === "computer_call") {
    const actions = rawItem.actions ?? [rawItem.action];
    return (
      "ChatGPT wants to control your PC:\n\n" +
      actions.map((action) => JSON.stringify(action)).join("\n") +
      "\n\nScreenshots are sent to OpenAI. Ctrl+Shift+F12 stops."
    );
  }
  const { command, cwd } = JSON.parse(rawItem.arguments);
  return `ChatGPT wants to run this in ${cwd || "your home folder"}:\n\n${command}`;
}

function consume(reply, event) {
  if (event.type !== "raw_model_stream_event") return false;
  const { data } = event;

  if (data.type === "output_text_delta") {
    if (!reply.content) reply.createdAt = Date.now();
    reply.content += data.delta;
    return true;
  }
  if (data.type !== "model") return false;

  const { type, item, delta } = data.event ?? {};
  if (type === "response.reasoning_summary_part.added") {
    reply.thinking = "";
  } else if (type === "response.reasoning_summary_text.delta") {
    reply.thinking = (reply.thinking ?? "") + delta;
  } else if (type === "response.output_item.done" && item?.type === "message") {
    return addFiles(reply, item);
  } else if (
    type === "response.output_item.added" &&
    item?.type === "message" &&
    reply.content
  ) {
    reply.content += "\n\n";
  } else return false;
  return true;
}

async function generate(target, text, reply, config, host) {
  const { controller } = target;
  const { signal } = controller;
  const input = { role: "user", content: text };
  let history;
  let session;
  let usedComputer = false;

  try {
    session = await buildAgent(config, host, controller, target);
    const { agent, runner, maxTurns } = session;
    let next = [...target.history, input];

    while (!signal.aborted) {
      const options = { stream: true, signal, maxTurns };
      const result = await runner.run(agent, next, options);
      for await (const event of result) {
        if (signal.aborted) break;
        if (consume(reply, event) && chat === target) publishLast();
      }
      if (signal.aborted) break;
      await result.completed;
      if (result.error) throw result.error;

      if (!result.interruptions.length) {
        if (!usedComputer) history = result.history;
        break;
      }
      for (const item of result.interruptions) {
        if (signal.aborted) break;
        const isComputer = item.rawItem.type === "computer_call";
        usedComputer ||= isComputer;
        if (await confirm(target, describe(item))) {
          result.state.approve(item);
        } else {
          result.state.reject(item);
        }
      }
      next = result.state;
    }
  } catch (error) {
    if (!signal.aborted) reply.error = String(error?.message ?? error);
  } finally {
    session?.close();
    target.approval = null;
    target.decide = null;
    reply.thinking = "";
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
    if (chat === target) publishAll();
  }
}

function send(value, config, host) {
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
  void generate(chat, text, reply, config, host);
  return { ok: true };
}

const stop = () => chat.controller?.abort();

function reset() {
  stop();
  chat = createChat();
  publishAll();
}

module.exports = { send, stop, reset, watch, download, decide };
