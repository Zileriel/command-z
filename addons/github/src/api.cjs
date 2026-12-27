const API = "https://api.github.com";
const TTL = 60_000;
const cache = new Map();

const repo = (item) => ({
  id: String(item.id),
  fullName: item.full_name,
  title: item.full_name,
  detail: item.description ?? "",
  meta: [item.private && "Private", item.language, `★ ${item.stargazers_count}`]
    .filter(Boolean)
    .join(", "),
  url: item.html_url,
});

const issue = (item) => {
  const name = item.repository_url.split("/repos/")[1];
  return {
    id: String(item.id),
    title: item.title,
    detail: `${name} #${item.number} by ${item.user?.login ?? "unknown"}`,
    meta: item.draft ? "Draft" : "",
    url: item.html_url,
  };
};

const searchIssues = (type) => (size) =>
  `/search/issues?sort=updated&per_page=${size}&q=${encodeURIComponent(`is:open is:${type} involves:@me`)}`;

const views = {
  repos: [(size) => `/user/repos?sort=pushed&per_page=${size}`, repo],
  pulls: [searchIssues("pr"), issue],
  issues: [searchIssues("issue"), issue],
  search: [(size, query) => `/search/repositories?per_page=${size}&q=${encodeURIComponent(query)}`, repo],
};

function failure(response, body) {
  if (response.status === 401) return "GitHub rejected the token. Update it in the addon settings.";
  if (response.headers.get("x-ratelimit-remaining") === "0" || response.status === 429)
    return "GitHub rate limit reached. Wait a minute, then press Ctrl+R.";
  if (response.status === 403)
    return `The token lacks permission for this list. ${body.message ?? ""}`.trim();
  return body.message ?? `GitHub request failed (${response.status}).`;
}

async function load({ view, query = "", force = false }, { token, size }, signal) {
  if (!token) throw new Error("Add a token in Addons → GitHub → Settings.");
  if (!Object.hasOwn(views, view)) throw new Error(`Unknown view: ${view}`);
  if (view === "search" && !query.trim()) return [];

  const [path, map] = views[view];
  const url = API + path(size, query.trim());
  const key = `${token} ${url}`;
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.time < TTL) return hit.items;

  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "Command-Z",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(failure(response, body));

  const items = (Array.isArray(body) ? body : body.items ?? []).map(map);
  cache.set(key, { time: Date.now(), items });
  return items;
}

module.exports = { load };
