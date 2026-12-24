function defineAddon(manifest, commands = []) {
  const port = process.parentPort;

  if (!port) {
    throw new Error("command-z-addon must run as an addon utility process");
  }

  const commandMap = new Map(commands.map((command) => [command.id, command]));

  const pendingHostCalls = new Map();
  let nextHostCall = 0;

  function callHost(method, ...args) {
    const requestId = `host:${++nextHostCall}`;

    return new Promise((resolve, reject) => {
      pendingHostCalls.set(requestId, { resolve, reject });

      port.postMessage({
        type: "host-call",
        requestId,
        method,
        args,
      });
    });
  }

  const host = Object.freeze({
    copy: (text) => callHost("copy", text),
    openUrl: (url) => callHost("openUrl", url),
    hide: () => callHost("hide"),
  });

  port.postMessage({
    type: "addon-ready",
    manifest: {
      ...manifest,
      commands: commands.map((command) => ({
        id: command.id,
        name: command.name,
        description: command.description,
        prefix: command.prefix,
        priority: command.priority,
        category: command.category,
        fallback: command.fallback,
        matchEmpty: command.matchEmpty,
        hiddenOnHome: command.hiddenOnHome,
        placement: command.placement,
        match:
          command.match instanceof RegExp
            ? command.match.source
            : typeof command.match === "string"
              ? command.match
              : undefined,
        view: command.view,
      })),
    },
  });

  port.on("message", async ({ data: message }) => {
    if (message?.type === "host-result") {
      const pending = pendingHostCalls.get(message.requestId);

      if (!pending) return;

      pendingHostCalls.delete(message.requestId);

      if (message.error) {
        pending.reject(new Error(message.error));
      } else {
        pending.resolve(message.result);
      }

      return;
    }

    if (message?.type === "resolve") {
      try {
        const input = String(message.input ?? "");
        const results = [];

        for (const command of commands) {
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
            const resolved = await command.resolve(input, host);

            for (const item of resolved ?? []) {
              results.push({
                ...item,
                commandId: command.id,
                view: item.view ?? command.view,
              });
            }
          } else {
            results.push({
              commandId: command.id,
              title: command.name,
              subtitle: command.description,
              view: command.view,
              canRun: Boolean(command.execute),
            });
          }
        }

        port.postMessage({
          type: "resolve-result",
          requestId: message.requestId,
          results,
        });
      } catch (error) {
        port.postMessage({
          type: "resolve-result",
          requestId: message.requestId,
          results: [],
          error: String(error),
        });
      }

      return;
    }

    if (message?.type === "execute") {
      try {
        const command = commandMap.get(message.commandId);

        if (!command?.execute) {
          throw new Error(`Command cannot execute: ${message.commandId}`);
        }

        const result = await command.execute({
          input: message.input,
          itemId: message.itemId,
          host,
        });

        port.postMessage({
          type: "execute-result",
          requestId: message.requestId,
          result,
        });
      } catch (error) {
        port.postMessage({
          type: "execute-result",
          requestId: message.requestId,
          error: String(error),
        });
      }
    }
  });
}

module.exports = { defineAddon };
