const { Addon, Command } = require("@zileriel/command-z");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { randomUUID } = require("node:crypto");

const addon = new Addon();

const directory = path.join(
  process.env.APPDATA ||
    process.env.XDG_CONFIG_HOME ||
    path.join(os.homedir(), ".config"),
  "command-z",
  "addons",
  "notes",
);

const file = path.join(directory, "notes.json");

let queue = Promise.resolve();

async function readNotes() {
  try {
    const content = await fs.readFile(file, "utf8");
    const notes = JSON.parse(content);

    if (!Array.isArray(notes)) {
      throw new Error("Invalid notes file.");
    }

    return notes;
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function writeNotes(notes) {
  await fs.mkdir(directory, { recursive: true });

  const temporary = `${file}.tmp`;

  await fs.writeFile(temporary, JSON.stringify(notes, null, 2), "utf8");

  await fs.rename(temporary, file);
}

function transaction(action) {
  const operation = queue.then(action, action);

  queue = operation.catch(() => {});

  return operation;
}

function sortNotes(notes) {
  return [...notes].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt,
  );
}

addon.register(
  new Command({
    id: "manage-notes",
    name: "Notes",
    description: "Create, search and manage notes.",
    category: "Utilities",
    priority: 90,
    match: /\bnotes?\b/i,
    page: "src/page.tsx",

    execute({ itemId, input, host }) {
      return transaction(async () => {
        try {
          const notes = await readNotes();
          const payload = input ? JSON.parse(input) : {};

          switch (itemId) {
            case "list":
              return { notes: sortNotes(notes) };

            case "create": {
              const now = Date.now();

              const note = {
                id: randomUUID(),
                title: "",
                content: "",
                pinned: false,
                createdAt: now,
                updatedAt: now,
              };

              notes.push(note);

              await writeNotes(notes);

              return { note };
            }

            case "update": {
              const note = notes.find((note) => note.id === payload.id);

              if (!note) {
                throw new Error("Note not found.");
              }

              if (typeof payload.title === "string") {
                note.title = payload.title;
              }

              if (typeof payload.content === "string") {
                note.content = payload.content;
              }

              note.updatedAt = Date.now();

              await writeNotes(notes);

              return { note };
            }

            case "pin": {
              const note = notes.find((note) => note.id === payload.id);

              if (!note) {
                throw new Error("Note not found.");
              }

              note.pinned = !note.pinned;

              await writeNotes(notes);

              return { note };
            }

            case "delete": {
              const remaining = notes.filter((note) => note.id !== payload.id);

              if (remaining.length === notes.length) {
                throw new Error("Note not found.");
              }

              await writeNotes(remaining);

              return { success: true };
            }

            case "copy": {
              const note = notes.find((note) => note.id === payload.id);

              if (!note) {
                throw new Error("Note not found.");
              }

              await host.copy(
                [note.title, note.content].filter(Boolean).join("\n\n"),
              );

              return { success: true };
            }

            default:
              throw new Error(`Unknown action: ${itemId}`);
          }
        } catch (error) {
          return {
            error: error instanceof Error ? error.message : String(error),
          };
        }
      });
    },
  }),
);

addon.start();
