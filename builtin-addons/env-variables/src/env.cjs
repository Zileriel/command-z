const { execFile } = require("node:child_process");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const windows = process.platform === "win32";
const envFile = (home) => path.join(home, ".config", "command-z", "env.sh");

function powershell(script, extra = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `$ErrorActionPreference='Stop'; ${script}`,
      ],
      {
        env: { ...process.env, ...extra },
        windowsHide: true,
        timeout: 20_000,
        maxBuffer: 10 * 1024 * 1024,
      },
      (error, stdout, stderr) =>
        error
          ? reject(new Error(stderr.trim() || error.message))
          : resolve(stdout),
    );
  });
}

const READ = `
[Console]::OutputEncoding=[Text.Encoding]::UTF8
function dump($hive,$sub,$scope) {
  $key=$hive.OpenSubKey($sub)
  foreach($n in $key.GetValueNames()) {
    [pscustomobject]@{name=$n; value=[string]$key.GetValue($n,'','DoNotExpandEnvironmentNames'); scope=$scope}
  }
}
ConvertTo-Json -Compress -InputObject @(
  dump ([Microsoft.Win32.Registry]::CurrentUser) 'Environment' 'User'
  dump ([Microsoft.Win32.Registry]::LocalMachine) 'SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment' 'System'
)`;

const WRITE = `
$key=[Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment',$true)
$name=$env:CZ_NAME
if ($env:CZ_DELETE) { $key.DeleteValue($name,$false) }
else {
  $kind='String'
  if ($key.GetValueNames() -contains $name) { $kind=$key.GetValueKind($name) }
  if ($env:CZ_VALUE.Contains('%')) { $kind='ExpandString' }
  $key.SetValue($name,$env:CZ_VALUE,$kind)
}
[Environment]::SetEnvironmentVariable('CZ_REFRESH','1','User')
[Environment]::SetEnvironmentVariable('CZ_REFRESH',$null,'User')`;

async function readManaged(home) {
  const text = await fs.readFile(envFile(home), "utf8").catch((error) => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  return new Map(
    [...text.matchAll(/^export ([A-Za-z_]\w*)='((?:[^']|'\\'')*)'$/gm)].map(
      (m) => [m[1], m[2].replaceAll("'\\''", "'")],
    ),
  );
}

async function writeManaged(home, values) {
  const file = envFile(home);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const lines = [...values].map(
    ([name, value]) => `export ${name}='${value.replaceAll("'", "'\\''")}'\n`,
  );
  await fs.writeFile(
    `${file}.tmp`,
    `# Managed by Command-Z\n${lines.join("")}`,
    { mode: 0o600 },
  );
  await fs.rename(`${file}.tmp`, file);

  const shell = path.basename(process.env.SHELL || "");
  const name =
    shell === "zsh"
      ? ".zshrc"
      : shell === "bash"
        ? process.platform === "darwin"
          ? ".bash_profile"
          : ".bashrc"
        : ".profile";
  const profile = path.join(home, name);
  const content = await fs.readFile(profile, "utf8").catch((error) => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  if (!content.includes(file))
    await fs.appendFile(profile, `\n[ -f "${file}" ] && . "${file}"\n`);
}

async function list(home = os.homedir()) {
  if (windows) {
    const rows = JSON.parse(await powershell(READ));
    return rows.map((row) => ({ ...row, editable: row.scope === "User" }));
  }
  const managed = await readManaged(home);
  return [
    ...[...managed].map(([name, value]) => ({
      name,
      value,
      scope: "Saved",
      editable: true,
    })),
    ...Object.entries(process.env)
      .filter(([name]) => !managed.has(name))
      .map(([name, value]) => ({
        name,
        value,
        scope: "Session",
        editable: false,
      })),
  ];
}

async function save(name, value, home = os.homedir()) {
  if (!(windows ? /^[^=\0]+$/ : /^[A-Za-z_]\w*$/).test(name))
    throw new Error("Invalid variable name.");
  if (value !== null && (!value || value.includes("\0")))
    throw new Error("Enter a value.");
  if (windows)
    return powershell(WRITE, {
      CZ_NAME: name,
      CZ_VALUE: value ?? "",
      CZ_DELETE: value === null ? "1" : "",
    });
  const values = await readManaged(home);
  if (value === null) values.delete(name);
  else values.set(name, value);
  await writeManaged(home, values);
}

const isSecret = (name) =>
  /key|token|secret|password|passwd|credential|auth|connection|database_url/i.test(
    name,
  );

module.exports = { list, save, isSecret };
