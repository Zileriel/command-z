const { defineAddon } = require("command-z-addon");
const path = require("node:path");
const os = require("node:os");

try {
  process.loadEnvFile(path.join(os.homedir(), ".gideon", ".env"));
} catch {}

const chats = new Map();
let runtime;

function initialize() {
  return (runtime ??= (async () => {
    const { Gideon } = await import("gideon");
    const connections = await Promise.allSettled(
      Gideon.agent.mcpServers.map((server) => server.connect()),
    );
    return {
      Gideon,
      warning: connections.some((result) => result.status === "rejected")
        ? "Some Gideon integrations could not connect."
        : "",
    };
  })());
}

function getChat(id) {
  if (!chats.has(id))
    chats.set(id, {
      messages: [],
      busy: false,
      approvals: new Map(),
      handle: null,
      session: null,
      error: "",
      warning: "",
    });
  return chats.get(id);
}

function snapshot(chat) {
  return {
    messages: chat.messages.map((message) => ({ ...message })),
    busy: chat.busy,
    error: chat.error,
    warning: chat.warning,
    approvals: [...chat.approvals.keys()],
  };
}

async function start(chat, prompt) {
  if (chat.busy || !prompt.trim()) return;
  chat.busy = true;
  chat.error = "";
  chat.messages.push(
    { role: "user", text: prompt },
    { role: "assistant", text: "" },
  );
  const reply = chat.messages.at(-1);

  try {
    const { Gideon, warning } = await initialize();
    chat.warning = warning;
    chat.session ??= Gideon.createSession();
    const handle = await Gideon.run(prompt, { session: chat.session });
    chat.handle = handle;

    const unsubscribe = handle.onEvent((event) => {
      switch (event.type) {
        case "text":
          reply.text += event.delta;
          break;
        case "tool_call":
          reply.tool = event.toolName;
          break;
        case "interruption": {
          const id = require("node:crypto").randomUUID();
          chat.approvals.set(id, event.interruption);
          break;
        }
        case "error":
          chat.error = event.error;
          break;
      }
    });

    try {
      await handle.completed;
    } finally {
      unsubscribe();
    }
  } catch (error) {
    chat.error = error instanceof Error ? error.message : String(error);
  } finally {
    chat.busy = false;
    chat.handle = null;
    chat.approvals.clear();
  }
}

defineAddon(
  {
    id: "gideon",
    name: "Gideon",
    version: "1.0.0",
    entry: "entry.cjs",
    view: "view.tsx",
  },
  [
    {
      id: "chat",
      name: "Gideon",
      description: "Chat with your AI assistant",
      match: /.+/s,
      priority: 10,
      fallback: true,
      view: "view.tsx",

      resolve: (input) => [
        {
          key: "gideon:chat",
          title: "Ask Gideon",
          subtitle: input.trim(),
          view: "view.tsx",
          priority: 10,
        },
      ],
      execute({ input, itemId }) {
        try {
          const action = JSON.parse(input || "{}");
          const chat = getChat(itemId || "default");

          if (action.type === "send" && typeof action.prompt === "string")
            void start(chat, action.prompt);
          else if (action.type === "cancel") chat.handle?.cancel();
          else if (action.type === "new" && !chat.busy) {
            chats.delete(itemId || "default");
            return snapshot(getChat(itemId || "default"));
          } else if (action.type === "approval") {
            const interruption = chat.approvals.get(action.id);
            if (interruption && chat.handle) {
              chat.approvals.delete(action.id);
              if (action.approve) chat.handle.approve(interruption);
              else chat.handle.reject(interruption);
            }
          }
          return snapshot(chat);
        } catch (error) {
          return {
            messages: [],
            busy: false,
            approvals: [],
            error: String(error),
          };
        }
      },
    },
  ],
);
