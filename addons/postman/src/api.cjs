const BASE = "https://api.getpostman.com";
const cache = new Map();

async function get(path, key, signal, force) {
  if (!key) throw new Error("Add your API key in Addons → Postman → Settings.");
  const id = `${key} ${path}`;
  const hit = cache.get(id);
  if (!force && hit && Date.now() - hit.time < 300_000) return hit.body;
  const response = await fetch(BASE + path, {
    headers: { "X-API-Key": key },
    signal,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(
      body.error?.message ?? `Postman request failed (${response.status}).`,
    );
  cache.set(id, { time: Date.now(), body });
  return body;
}

const pairs = (list = []) =>
  Object.fromEntries(
    list
      .filter((v) => !v.disabled && v.enabled !== false)
      .map((v) => [v.key, v.value ?? ""]),
  );

function flatten(items = [], auth, folder = []) {
  return items.flatMap((item) => {
    if (item.item)
      return flatten(item.item, item.auth ?? auth, [...folder, item.name]);
    const request = item.request;
    if (!request) return [];
    return [
      {
        id: item.id ?? [...folder, item.name].join("/"),
        name: item.name,
        folder: folder.join(" / "),
        method: request.method ?? "GET",
        url:
          typeof request.url === "string"
            ? request.url
            : (request.url?.raw ?? ""),
        pathVariables: request.url?.variable ?? [],
        headers: request.header ?? [],
        body: request.body,
        auth: request.auth ?? auth,
      },
    ];
  });
}

function build(request, variables) {
  const fill = (text) =>
    String(text ?? "").replace(/\{\{([^{}]+)\}\}/g, (all, name) => {
      if (!(name in variables))
        throw new Error(`Unresolved variable ${all}. Pick an environment.`);
      return variables[name];
    });

  let raw = request.url;
  for (const v of request.pathVariables ?? [])
    raw = raw.replace(
      new RegExp(`/:${v.key}(?=[/?#]|$)`),
      () => `/${encodeURIComponent(fill(v.value))}`,
    );
  raw = fill(raw).trim();
  const url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `http://${raw}`);
  if (!/^https?:$/.test(url.protocol))
    throw new Error("Only HTTP and HTTPS are supported.");

  const headers = new Headers();
  for (const h of request.headers ?? [])
    if (!h.disabled && h.key) headers.append(fill(h.key), fill(h.value));

  const auth = request.auth;
  if (auth && auth.type !== "noauth") {
    const values = pairs(auth[auth.type]);
    if (auth.type === "bearer")
      headers.set("Authorization", `Bearer ${fill(values.token)}`);
    else if (auth.type === "basic")
      headers.set(
        "Authorization",
        `Basic ${Buffer.from(`${fill(values.username)}:${fill(values.password)}`).toString("base64")}`,
      );
    else if (auth.type === "apikey") {
      if (values.in === "query")
        url.searchParams.set(fill(values.key), fill(values.value));
      else headers.set(fill(values.key), fill(values.value));
    } else throw new Error(`Unsupported auth type: ${auth.type}`);
  }

  let body;
  const data = request.body;
  const type = (value) =>
    headers.has("content-type") || headers.set("Content-Type", value);
  if (data?.mode === "raw" && data.raw) {
    body = fill(data.raw);
    if (data.options?.raw?.language === "json") type("application/json");
  } else if (data?.mode === "urlencoded") {
    body = new URLSearchParams(
      Object.entries(pairs(data.urlencoded)).map(([k, v]) => [k, fill(v)]),
    );
  } else if (data?.mode === "graphql") {
    body = JSON.stringify({
      query: data.graphql.query,
      variables: JSON.parse(fill(data.graphql.variables) || "{}"),
    });
    type("application/json");
  } else if (data?.mode && data.mode !== "raw") {
    throw new Error(`Unsupported body type: ${data.mode}`);
  }

  const method = String(request.method).toUpperCase();
  if (method === "GET" || method === "HEAD") body = undefined;
  return { url, init: { method, headers, body } };
}

async function send(request, variables, signal) {
  const { url, init } = build(request, variables);
  const started = Date.now();
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
  });
  const data = Buffer.from(await response.arrayBuffer());
  let text = data.toString("utf8");
  if (text.includes("\0")) text = "(binary response)";
  else if (response.headers.get("content-type")?.includes("json")) {
    try {
      text = JSON.stringify(JSON.parse(text), null, 2);
    } catch {}
  }
  return {
    status: `${response.status} ${response.statusText}`,
    time: Date.now() - started,
    size: data.length,
    headers: [...response.headers].map(([k, v]) => `${k}: ${v}`).join("\n"),
    body: text.slice(0, 100_000),
  };
}

module.exports = { get, pairs, flatten, build, send };
