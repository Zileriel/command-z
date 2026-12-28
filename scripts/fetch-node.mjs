import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const windows = process.platform === "win32";
const version = process.version;
const name = `node-${version}-${windows ? "win" : process.platform}-${process.arch}`;
const file = `${name}.${windows ? "zip" : "tar.gz"}`;
const base = `https://nodejs.org/dist/${version}`;
const target = path.resolve("vendor/node");
const marker = path.join(target, `.${name}`);

if (!existsSync(marker)) {
  const get = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
  };
  console.log(`Downloading ${file}...`);
  const [archive, sums] = await Promise.all([
    get(`${base}/${file}`),
    get(`${base}/SHASUMS256.txt`),
  ]);
  const hash = createHash("sha256").update(archive).digest("hex");
  if (!sums.toString().includes(`${hash}  ${file}`))
    throw new Error("Node.js download failed the checksum test.");

  await rm(target, { recursive: true, force: true });
  await mkdir("vendor", { recursive: true });
  await writeFile(path.join("vendor", file), archive);
  const tar = windows
    ? path.join(process.env.SystemRoot, "System32", "tar.exe")
    : "tar";
  execFileSync(tar, ["-xf", file], { cwd: "vendor", stdio: "inherit" });
  await rename(path.join("vendor", name), target);
  await rm(path.join("vendor", file));
  await writeFile(marker, "");
}
console.log(`Node.js ${version} is ready in vendor/node`);
