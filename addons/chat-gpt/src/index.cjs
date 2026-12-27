const { Addon, Command } = require("@zileriel/command-z");
const chat = require("./chat.cjs");

const addon = new Addon();

addon.config.register([
  {
    id: "apiKey",
    label: "OpenAI API key",
    type: "string",
    default: "",
    secret: true,
    placeholder: "sk-...",
  },
  {
    id: "model",
    label: "Model",
    description: "Any OpenAI model ID that supports the enabled tools.",
    type: "string",
    default: "gpt-6.2-sol",
  },
  {
    id: "instructions",
    label: "Custom instructions",
    type: "string",
    default: "",
    multiline: true,
  },
  { id: "webSearch", label: "Web search", type: "boolean", default: true },
  {
    id: "codeInterpreter",
    label: "Code interpreter",
    type: "boolean",
    default: false,
  },
  { id: "fileSearch", label: "File search", type: "boolean", default: false },
  { id: "terminal", label: "Terminal", type: "boolean", default: false },
  {
    id: "computerUse",
    label: "Computer use",
    type: "boolean",
    default: false,
  },
  {
    id: "vectorStoreIds",
    label: "Vector store IDs",
    description: "Comma-separated. Required for file search.",
    type: "string",
    default: "",
  },
  {
    id: "terminalApproval",
    label: "Require terminal approval",
    description: "Ask before running PowerShell commands.",
    type: "boolean",
    default: true,
  },
]);

addon.register(
  new Command({
    id: "chat",
    name: "Ask ChatGPT",
    description: "Chat with ChatGPT",
    category: "AI",
    priority: 81,
    fallback: true,
    page: "src/page.tsx",
    execute({ itemId, input, config, host }) {
      if (itemId === "send") return chat.send(input, config, host);
      if (itemId === "stop") chat.stop();
      if (itemId === "new") chat.reset();
      if (itemId === "approve") chat.decide(true);
      if (itemId === "reject") chat.decide(false);
      return { ok: true };
    },
    stream: ({ itemId, input, config, emit, signal }) =>
      itemId === "download"
        ? chat.download(input, config, signal)
        : chat.watch(emit, signal),
  }),
);

addon.start();
