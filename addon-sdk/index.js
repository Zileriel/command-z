module.exports.defineAddon = (manifest, commands = []) => {
  const parentPort = process.parentPort;
  if (!parentPort)
    throw new Error("command-z-addon must run as an addon utility process");

  const commandMap = new Map(commands.map((command) => [command.id, command]));

  parentPort.postMessage({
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

  parentPort.on("message", async (event) => {
    const message = event.data;
    if (message?.type === "resolve") {
      const input = String(message.input ?? "");
      const results = [];
      for (const command of commands) {
        const matches =
          command.match instanceof RegExp
            ? command.match.test(input)
            : typeof command.match === "function"
              ? command.match(input)
              : typeof command.match === "string"
                ? new RegExp(command.match, "i").test(input)
                : (!!command.prefix && input.startsWith(command.prefix)) ||
                  (!command.prefix && !!command.resolve);
        if (!matches) continue;
        if (typeof command.resolve === "function") {
          const resolved = await command.resolve(input);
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
          });
        }
      }
      parentPort.postMessage({
        type: "resolve-result",
        requestId: message.requestId,
        results,
      });
      return;
    }
    if (message?.type === "execute") {
      const command = commandMap.get(message.commandId);
      const result = await command?.execute?.({
        input: message.input,
        itemId: message.itemId,
      });
      parentPort.postMessage({
        type: "execute-result",
        requestId: message.requestId,
        result,
      });
    }
  });
};
