import type { SafeStorage } from "electron";

const PREFIX = "enc:v1:";

export function createSecrets(
  storage: Pick<
    SafeStorage,
    "isEncryptionAvailable" | "encryptString" | "decryptString"
  >,
) {
  const needsSealing = (value: unknown): value is string =>
    typeof value === "string" && value !== "" && !value.startsWith(PREFIX);

  const seal = (value: unknown): unknown => {
    if (typeof value !== "string" || value === "") return value;
    if (!storage.isEncryptionAvailable())
      throw new Error(
        "Secure storage is unavailable, so the secret was not saved.",
      );
    return PREFIX + storage.encryptString(value).toString("base64");
  };

  const open = (value: unknown): unknown => {
    if (typeof value !== "string" || !value.startsWith(PREFIX)) return value;
    try {
      return storage.decryptString(
        Buffer.from(value.slice(PREFIX.length), "base64"),
      );
    } catch (error) {
      console.error("Could not decrypt a saved secret:", error);
      return undefined;
    }
  };

  return { seal, open, needsSealing };
}
