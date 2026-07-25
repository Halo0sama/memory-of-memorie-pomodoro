
const PROTOCOL = "hana.plugin.ui";
const VERSION = 1;
let seq = 0;

function targetOrigin() {
  const params = new URLSearchParams(window.location.search);
  const explicit = params.get("hana-host-origin");
  if (explicit) return explicit;
  try {
    return new URL(document.referrer).origin;
  } catch {
    return "*";
  }
}

function post(message) {
  window.parent.postMessage(message, targetOrigin());
}

function event(type, payload) {
  post({ protocol: PROTOCOL, version: VERSION, kind: "event", type, payload });
}

function request(type, payload, timeoutMs = 10000) {
  const id = `hana-plugin-${Date.now()}-${++seq}`;
  const origin = targetOrigin();
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      window.removeEventListener("message", onMessage);
      reject(new Error(`Host request timed out: ${type}`));
    }, timeoutMs);

    function onMessage(evt) {
      if (evt.source !== window.parent) return;
      if (origin !== "*" && evt.origin !== origin) return;
      const msg = evt.data || {};
      if (msg.protocol !== PROTOCOL || msg.version !== VERSION || msg.id !== id || msg.type !== type) return;
      window.clearTimeout(timeout);
      window.removeEventListener("message", onMessage);
      if (msg.kind === "error") reject(new Error(msg.error?.message || `Host request failed: ${type}`));
      else resolve(msg.payload);
    }

    window.addEventListener("message", onMessage);
    post({ protocol: PROTOCOL, version: VERSION, id, kind: "request", type, payload });
  });
}

function currentPluginId() {
  const match = /^\/api\/plugins\/([^/]+)(?:\/|$)/.exec(window.location.pathname || "");
  if (!match) throw new Error("Plugin API helper requires an iframe route under /api/plugins/:pluginId/.");
  return decodeURIComponent(match[1]);
}

function normalizePluginApiPath(input) {
  if (typeof input !== "string" || !input.trim()) throw new Error("Invalid plugin API path.");
  const trimmed = input.trim();
  if (
    trimmed.includes("\\") ||
    trimmed.includes("\0") ||
    trimmed.includes("#") ||
    trimmed.startsWith("//") ||
    /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
  ) throw new Error("Invalid plugin API path.");

  const stripped = trimmed.replace(/^\/+/, "");
  if (!stripped || stripped.startsWith("./") || stripped === "api/plugins" || stripped.startsWith("api/plugins/")) {
    throw new Error("Invalid plugin API path. Use a route path relative to the current plugin.");
  }
  const queryIndex = stripped.indexOf("?");
  const rawPath = queryIndex >= 0 ? stripped.slice(0, queryIndex) : stripped;
  const segments = rawPath.split("/");
  for (const segment of segments) {
    if (!segment) throw new Error("Invalid plugin API path.");
    const decoded = decodeURIComponent(segment);
    if (decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) {
      throw new Error("Invalid plugin API path.");
    }
  }
  const parsed = new URL(`http://hana.local/${stripped}`);
  return `${segments.map(segment => encodeURIComponent(decodeURIComponent(segment))).join("/")}${parsed.search}`;
}

function pluginApiUrl(path) {
  return `${window.location.origin}/api/plugins/${encodeURIComponent(currentPluginId())}/${normalizePluginApiPath(path)}`;
}

function pluginApiFetch(path, init = {}) {
  const surfaceSession = new URLSearchParams(window.location.search).get("pluginSurfaceSession");
  if (!surfaceSession) throw new Error("hana.api.fetch requires pluginSurfaceSession in the iframe URL.");
  const headers = new Headers(init.headers || {});
  headers.set("X-Hana-Plugin-Surface-Session", surfaceSession);
  return fetch(pluginApiUrl(path), { ...init, headers });
}

const hana = {
  ready: () => event("hana.ready"),
  ui: { resize: (size) => event("ui.resize", size) },
  api: { url: pluginApiUrl, fetch: pluginApiFetch },
  toast: { show: (input) => request("toast.show", input) },
  external: { open: (url) => request("external.open", typeof url === "string" ? { url } : url) },
  clipboard: { writeText: (text) => request("clipboard.writeText", typeof text === "string" ? { text } : text) },
  resources: {
    open: (input) => request("resource.open", input),
    pick: (input = {}) => request("resource.pick", input),
    requestAccess: (input) => request("resource.requestAccess", input),
  },
  theme: {
    getSnapshot: () => {
      const params = new URLSearchParams(window.location.search);
      return { theme: params.get("hana-theme") || undefined, cssUrl: params.get("hana-css") || undefined };
    },
  },
};

const root = document.getElementById("root");
const surface = root?.dataset.surface || "page";

function render() {
  if (!root) return;
  root.innerHTML = `
    <main class="panel">
      <section class="card">
        <header class="card-header">
          <div>
            <h1 id="titleText"></h1>
            <p>A no-build Hana plugin panel.</p>
          </div>
          <button id="openBtn" class="button ghost" type="button">Open</button>
        </header>
        <label class="field">
          <span>Title</span>
          <input id="titleInput" type="text">
        </label>
        <div class="row">
          <div>
            <strong>Enabled</strong>
            <p>Local iframe state for this starter panel.</p>
          </div>
          <button id="toggleBtn" class="switch on" type="button" aria-pressed="true"><span></span></button>
        </div>
        <ul class="list">
          <li><span>Tool</span><em>Agent callable</em></li>
          <li><span>Page</span><em>Full iframe</em></li>
          <li><span>Widget</span><em>Sidebar iframe</em></li>
        </ul>
        <footer>
          <button id="copyBtn" class="button primary" type="button">Copy title</button>
        </footer>
      </section>
    </main>
  `;

  const titleInput = document.getElementById("titleInput");
  const titleText = document.getElementById("titleText");
  const toggleBtn = document.getElementById("toggleBtn");
  titleInput.value = "Memory Of Memorie Pomodoro";
  titleText.textContent = titleInput.value;

  titleInput.addEventListener("input", () => {
    titleText.textContent = titleInput.value || "Memory Of Memorie Pomodoro";
  });
  toggleBtn.addEventListener("click", () => {
    const on = !toggleBtn.classList.contains("on");
    toggleBtn.classList.toggle("on", on);
    toggleBtn.setAttribute("aria-pressed", String(on));
  });
  document.getElementById("copyBtn").addEventListener("click", async () => {
    await hana.clipboard.writeText(titleInput.value);
    await hana.toast.show({ message: "Copied title", type: "success" });
  });
  document.getElementById("openBtn").addEventListener("click", () => {
    hana.external.open("https://example.com");
  });
}

render();
hana.ready();
hana.ui.resize({ height: surface === "widget" ? 320 : 500 });
