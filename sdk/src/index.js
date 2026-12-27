class Command {
  constructor(options) {
    if (!options?.id || !options?.name) {
      throw new Error("A command requires an id and name.");
    }

    this.id = options.id;
    this.name = options.name;
    this.description = options.description;
    this.prefix = options.prefix;
    this.priority = options.priority ?? 82;
    this.category = options.category;
    this.fallback = options.fallback ?? false;
    this.matchEmpty = options.matchEmpty ?? false;
    this.hidden = options.hidden ?? false;
    this.match = options.match;
    this.page = options.page;
    this.resolve = options.resolve;
    this.execute = options.execute;
    this.stream = options.stream;
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      prefix: this.prefix,
      priority: this.priority,
      category: this.category,
      fallback: this.fallback,
      matchEmpty: this.matchEmpty,
      hidden: this.hidden,
      hasResolver: Boolean(this.resolve),
      match:
        this.match instanceof RegExp
          ? this.match.source
          : typeof this.match === "string"
            ? this.match
            : undefined,
      page: this.page,
      canRun: Boolean(this.execute),
      canStream: Boolean(this.stream),
    };
  }
}

class Addon {
  constructor(options = {}) {
    this.commands = new Map();
    this.configSchema = new Map();
    this.started = false;
    this.port = process.parentPort;

    if (!this.port) {
      throw new Error("command-z must run as an addon utility process");
    }

    this.pendingHostCalls = new Map();
    this.nextHostCall = 0;
    this.streams = new Map();

    this.host = Object.freeze({
      copy: (text) => this.callHost("copy", text),
      openUrl: (url) => this.callHost("openUrl", url),
      hide: () => this.callHost("hide"),
      notify: (title, body) => this.callHost("notify", title, body),
    });

    this.config = Object.freeze({
      register: (definitions) => this.registerConfig(definitions),
      get: (id) => this.callHost("configGet", id),
      set: (id, value) => this.callHost("configSet", id, value),
    });

    this.port.on("message", ({ data: message }) => {
      void this.handleMessage(message);
    });
  }

  register(command) {
    if (!(command instanceof Command)) {
      throw new TypeError("Addon.register() expects a Command instance.");
    }

    if (this.started) {
      throw new Error("Commands must be registered before addon.start().");
    }

    if (this.commands.has(command.id)) {
      throw new Error(`Duplicate command id: ${command.id}`);
    }

    this.commands.set(command.id, command);
    return this;
  }

  registerConfig(definitions) {
    if (this.started) {
      throw new Error("Configuration must be registered before addon.start().");
    }

    for (const definition of definitions) {
      if (!definition?.id || !definition?.type) {
        throw new Error("Each config option requires an id and type.");
      }

      if (this.configSchema.has(definition.id)) {
        throw new Error(`Duplicate config option: ${definition.id}`);
      }

      const allowed = ["string", "number", "boolean", "select"];

      if (!allowed.includes(definition.type)) {
        throw new Error(`Unsupported config type: ${definition.type}`);
      }

      this.configSchema.set(definition.id, {
        id: definition.id,
        label: definition.label ?? definition.id,
        description: definition.description,
        type: definition.type,
        default: definition.default,
        options: definition.options,
        min: definition.min,
        max: definition.max,
        step: definition.step,
        placeholder: definition.placeholder,
        secret: definition.secret,
        multiline: definition.multiline,
      });
    }

    return this;
  }

  callHost(method, ...args) {
    const requestId = `host:${++this.nextHostCall}`;

    return new Promise((resolve, reject) => {
      this.pendingHostCalls.set(requestId, { resolve, reject });
      this.port.postMessage({
        type: "host-call",
        requestId,
        method,
        args,
      });
    });
  }

  start() {
    if (this.started) return this;
    this.started = true;

    this.port.postMessage({
      type: "addon-ready",
      commands: [...this.commands.values()].map((command) => command.toJSON()),
      config: [...this.configSchema.values()],
    });

    return this;
  }

  async handleStream({ requestId, commandId, itemId, input }) {
    const controller = new AbortController();
    this.streams.set(requestId, controller);
    const send = (event) =>
      this.port.postMessage({ type: "stream-event", requestId, event });

    try {
      const command = this.commands.get(commandId);
      if (!command?.stream) {
        throw new Error(`Command cannot stream: ${commandId}`);
      }
      const result = await command.stream({
        input,
        itemId,
        host: this.host,
        config: this.config,
        signal: controller.signal,
        emit: (data) => {
          if (!controller.signal.aborted) send({ type: "data", data });
        },
      });
      send({ type: "done", result });
    } catch (error) {
      send({ type: "error", error: String(error?.message ?? error) });
    } finally {
      this.streams.delete(requestId);
    }
  }

  async handleMessage(message) {
    if (!message) return;

    if (message.type === "stream-start") {
      void this.handleStream(message);
      return;
    }

    if (message.type === "stream-cancel") {
      this.streams.get(message.requestId)?.abort();
      return;
    }

    if (message.type === "host-result") {
      const pending = this.pendingHostCalls.get(message.requestId);
      if (!pending) return;

      this.pendingHostCalls.delete(message.requestId);

      if (message.error) pending.reject(new Error(message.error));
      else pending.resolve(message.result);

      return;
    }

    if (message.type === "resolve") {
      try {
        const input = String(message.input ?? "");
        const results = [];

        for (const command of this.commands.values()) {
          const matches =
            command.match instanceof RegExp
              ? new RegExp(command.match.source, command.match.flags).test(
                  input,
                )
              : typeof command.match === "function"
                ? command.match(input)
                : typeof command.match === "string"
                  ? new RegExp(command.match, "i").test(input)
                  : Boolean(command.resolve);

          if (!matches) continue;

          if (command.resolve) {
            const resolved = await command.resolve(input, this.host);

            for (const item of resolved ?? []) {
              results.push({
                ...item,
                commandId: command.id,
                page: item.page ?? command.page,
                canRun: Boolean(command.execute),
              });
            }
          } else {
            results.push({
              commandId: command.id,
              title: command.name,
              subtitle: command.description,
              page: command.page,
              canRun: Boolean(command.execute),
            });
          }
        }

        this.port.postMessage({
          type: "resolve-result",
          requestId: message.requestId,
          results,
        });
      } catch (error) {
        this.port.postMessage({
          type: "resolve-result",
          requestId: message.requestId,
          results: [],
          error: String(error),
        });
      }

      return;
    }

    if (message.type === "execute") {
      try {
        const command = this.commands.get(message.commandId);

        if (!command?.execute) {
          throw new Error(`Command cannot execute: ${message.commandId}`);
        }

        const result = await command.execute({
          input: message.input,
          itemId: message.itemId,
          host: this.host,
          config: this.config,
        });

        this.port.postMessage({
          type: "execute-result",
          requestId: message.requestId,
          result,
        });
      } catch (error) {
        this.port.postMessage({
          type: "execute-result",
          requestId: message.requestId,
          error: String(error),
        });
      }
    }
  }
}

module.exports = { Addon, Command };
