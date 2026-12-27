"use strict";

const $ = selector => document.querySelector(selector);
const query = $("#query");
const category = $("#category");
const order = $("#sort-order");
const panel = $("#package");
const guide = $("#guide");
const types = new Map([
  ["all", "All"], ["provider", "Provider"], ["tool", "Tool"],
  ["role", "Agent"], ["workflow", "Workflow"], ["extension", "Extension"]
]);
const packages = new Map();
let current;

// Each illustration is local. Unrecognized IDs use the mark for their category.
const marks = new Map([
  ["provider", ["sky", "M6 17a4 4 0 0 1 0-8 6 6 0 0 1 12 0 4 4 0 0 1 0 8ZM9 13l3-3 3 3m-3-3v10"]],
  ["tool", ["amber", "M4 20q-2-2 0-4l6-6Q8 3 16 3l-3 4 4 4 4-3q0 8-7 6l-6 6q-2 2-4 0Z"]],
  ["role", ["mint", "M5 20v-2q0-4 7-4t7 4v2M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0"]],
  ["workflow", ["violet", "M5 13V7h5m4 10h5v-6M3 15h5v5H3Zm13-11h5v5h-5Z"]],
  ["extension", ["sky", "M3 7l9-5 9 5-9 5Zm0 0v10l9 5 9-5V7m-9 5v10"]],
  ["antigravity", ["violet", "M3 18q4-1 6-10c1-4 5-4 6 0q2 9 6 10M7 20q3-1 5-7 2 6 5 7"]],
  ["chatgpt-plan", ["mint", "M12 2l8 5v10l-8 5-8-5V7ZM4 7l8 5 8-5M12 12v10M8 4.5l8 5v10M4 12l8 5 8-5M8 19.5v-10l8-5"]],
  ["commandcode-goat", ["amber", "M2 19L10 5l4 7 2-3 6 10H2Zm7 0 5-7M7 11l3 2 2-3"]],
  ["deepseek-api", ["sky", "M3 9Q8 3 15 12Q16 8 21 8l-2 4 2 4-5-1Q6 23 3 9ZM7 11h.1M11 7q1-4 4-4"]],
  ["github-copilot", ["ink", "M4 10C3 4 11 4 12 7c1-3 9-3 8 3v6l-4 4H8l-4-4Zm0 0q6 5 8-3 2 8 8 3M9 15v1m6-1v1M2 11v4m20-4v4"]],
  ["glm-coding-plan-cn", ["sky", "M4 5h16L4 19h16M7 10h10M7 14h10"]],
  ["kimi-code", ["ink", "M6 4v16M18 4 6 14m6-5 7 11"]],
  ["opencode-go", ["violet", "M4 4h16v16H4ZM8 8h8v8H8Z"]],
  ["opendesign-go", ["rose", "M4 4h8a8 8 0 1 1-8 8Zm8 0v16m-8-8h16"]],
  ["openrouter-api", ["mint", "M3 12h5c5 0 4-6 9-6h4l-3 3m3-3-3-3M8 12c5 0 4 6 9 6h4l-3-3m3 3-3 3"]],
  ["qianwen-token-plan", ["violet", "M12 2l4 6h6l-4 6 2 6-8-3-8 3 2-6-4-6h6Zm-3 9h6l-3 4Z"]],
  ["filesystem", ["lemon", "M2 8V6q0-2 2-2h5l3 3h8q2 0 2 2v8q0 2-2 2H4q-2 0-2-2ZM2 10h20"]],
  ["shell", ["ink", "M4 6l6 6-6 6m9 0h7"]],
  ["web", ["sky", "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0ZM12 3q-8 9 0 18 8-9 0-18ZM3 12h18"]],
  ["code-query", ["violet", "M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0ZM15 15l6 6M8.5 8l-2 2 2 2m3-4 2 2-2 2"]],
  ["philosophy-corpus", ["amber", "M3 19q4-2 9 1 5-3 9-1V5q-5-2-9 1-4-3-9-1Zm9-13v14M6 9l3 1m6 0 3-1"]],
  ["developer", ["ink", "M7 6l-5 6 5 6M17 6l5 6-5 6M14 4l-4 16"]],
  ["operator", ["sky", "M3 4h18v6H3ZM3 14h18v6H3ZM6 7h.1M6 17h.1"]],
  ["philosophist", ["violet", "M9 21h6M9 18h6c0-4 4-4 4-9a7 7 0 0 0-14 0c0 5 4 5 4 9Zm3 0v-6l-3-3m3 3 3-3"]],
  ["review", ["mint", "M4 4h16v16H4Zm4 8 3 3 5-6"]],
  ["scout", ["amber", "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0ZM8 16l2-6 6-2-2 6Z"]],
  ["preflight", ["rose", "M3 12 21 3l-6 18-4-6ZM11 15 21 3"]]
]);

function draw(container, item) {
  const [tone, d] = marks.get(item.id) || marks.get(item.kind);
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const path = document.createElementNS(ns, "path");
  svg.setAttribute("viewBox", "0 0 24 24");
  path.setAttribute("d", d);
  svg.append(path);
  container.className = "art " + tone;
  container.replaceChildren(svg);
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function size(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KiB";
  return (bytes / 1048576).toFixed(1) + " MiB";
}

function href(id) {
  return "#plugin/" + encodeURIComponent(id);
}

function heading(node, item) {
  draw(node.querySelector(".art"), item);
  node.querySelector("h2").textContent = item.name;
  node.querySelector(".metadata").textContent = types.get(item.kind) + "  ·  v" + item.version;
}

function filters() {
  for (const [kind, label] of types) {
    const entries = [...packages.values()].filter(item => kind === "all" || kind === item.kind);
    if (!entries.length) continue;
    const name = kind === "all" ? label : label + "s";
    const button = element("button", name);
    button.value = kind;
    button.append(element("span", entries.length));
    button.onclick = () => {
      category.value = kind;
      render();
    };
    $("#tabs").append(button);
    category.add(new Option(name + " (" + entries.length + ")", kind));
  }
  $(".toolbar").hidden = false;
}

function notice(title, body, button) {
  $(".notice").hidden = !title;
  $("#notice-title").textContent = title || "";
  $("#notice-body").textContent = body || "";
  $("#retry").hidden = button !== "retry";
  $("#reset").hidden = button !== "reset";
}

function render() {
  const words = query.value.trim().toLowerCase().split(/\s+/);
  const visible = [...packages.values()].filter(item =>
    (category.value === "all" || item.kind === category.value)
    && words.every(word => item.search.includes(word))
  );
  const compare = (a, b) => a.name.localeCompare(b.name, "en");
  if (order.value === "size") visible.sort((a, b) => b.size - a.size || compare(a, b));
  else visible.sort((a, b) => order.value === "za" ? compare(b, a) : compare(a, b));

  for (const button of $("#tabs").children) {
    button.setAttribute("aria-pressed", String(category.value === button.value));
  }
  const cards = document.createDocumentFragment();
  for (const item of visible) {
    const card = $("#card").content.cloneNode(true);
    card.querySelector("a").href = href(item.id);
    heading(card, item);
    if (order.value === "size") card.querySelector(".metadata").append(" · " + size(item.size));
    card.querySelector("p").textContent = item.description;
    cards.append(card);
  }
  $("#plugins").replaceChildren(cards);
  $("#status").textContent = visible.length + (visible.length === 1 ? " plugin" : " plugins");
  if (visible.length) notice();
  else notice("No matching plugins", "Try another search or change the category.", "reset");
}

function details(item) {
  heading(panel, item);
  $("#description").textContent = item.description;
  $("#package-id").textContent = item.id;
  $("#distribution").hidden = !item.distribution;
  $("#distribution-id").textContent = item.distribution;
  if (item.distribution) {
    $("#recipe").href = "https://github.com/runnuo-hub/" + item.distribution;
  } else {
    $("#recipe").removeAttribute("href");
  }
  copyState(false);
  const facts = $("#facts");
  facts.replaceChildren();
  function fact(name, value) {
    facts.append(element("dt", name), element("dd", value));
  }
  fact("Publisher", item.publisher);
  fact("Size", size(item.size));
  if (item.endpoint) fact("Endpoint", item.endpoint);
  if (item.kind === "provider") fact("Connection", item.static_key ? "API key" : "Account sign-in");
  if (item.required_agents?.length) fact("Required agents", item.required_agents.join(", "));

  const permissions = item.permissions.length ? item.permissions : ["No additional permissions declared."];
  $("#permissions").replaceChildren(...permissions.map(p => element("li", p)));
  $("#requires").hidden = !item.dependencies.length;
  $("#dependencies").replaceChildren(...item.dependencies.map(id => {
    const dependency = packages.get(id);
    if (!dependency) return element("span", id);
    const link = element("a", dependency.name);
    link.href = href(id);
    return link;
  }));
  $("#digest").textContent = item.digest;
  $("#files").replaceChildren();
  for (const file of item.files) {
    $("#files").append(element("h4", file.path + " · " + size(file.size)), element("code", file.sha256));
  }
  $("details").open = false;
  if (!panel.open) panel.showModal();
  $("#package-name").focus();
  $("#package .dialog-content").scrollTop = 0;
}

function route() {
  if (guide.open) guide.close();
  current = [...packages.values()].find(item => href(item.id) === location.hash);
  if (current) details(current);
  else if (panel.open) panel.close();
}

function showGuide(item) {
  $("#guide-search").textContent = item ? item.id : "the plugin name or ID";
  let note = "";
  if (!item || ["workflow", "extension"].includes(item.kind)) {
    note = "For workflows and extensions, installation stages a revision. Open Plugins → Server to activate and configure its members.";
  } else if (item.kind === "provider") {
    note = item.static_key
      ? "Enter your API key in Desktop and choose a model."
      : "Sign in from Desktop, then choose a model.";
  }
  $("#after-install").textContent = note;
  guide.showModal();
  $("#guide .dialog-content").scrollTop = 0;
}

let copyTimer;
function copyState(copied) {
  clearTimeout(copyTimer);
  $("#copy-id use").setAttribute("href", copied ? "#check" : "#copy");
  $("#copy-id span").textContent = copied ? "Copied" : "Copy ID";
  $("#clipboard-hint").textContent = "";
  if (copied) copyTimer = setTimeout(() => copyState(false), 2000);
}

$("#copy-id").onclick = async () => {
  const item = current;
  try {
    await navigator.clipboard.writeText(item.id);
    if (current === item) copyState(true);
  } catch {
    if (current !== item) return;
    window.getSelection()?.selectAllChildren($("#package-id"));
    $("#clipboard-hint").textContent = "Copy the selected ID using your device’s copy command.";
  }
};

for (const dialog of [guide, panel]) {
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target === dialog) dialog.close();
  };
}
panel.onclose = () => {
  if (current && location.hash === href(current.id)) {
    history.replaceState(null, "", location.pathname + location.search);
  }
  current = null;
};
$("#guide-open").onclick = () => showGuide();
$("#guide-package").onclick = () => showGuide(current);
category.onchange = order.onchange = query.oninput = render;
$(".clear").onclick = () => {
  query.value = "";
  query.focus();
  render();
};
$("#reset").onclick = () => {
  category.value = "all";
  $(".clear").click();
};
document.addEventListener("keydown", event => {
  if (event.key !== "/" || event.altKey || event.ctrlKey || event.metaKey
    || event.target === query || panel.open || guide.open || query.disabled) return;
  event.preventDefault();
  query.focus();
});

async function readJSON(path, timeout) {
  const response = await fetch(path, {
    cache: "no-cache", credentials: "omit", redirect: "error", signal: AbortSignal.timeout(timeout)
  });
  if (!response.ok) throw new Error("File unavailable");
  return response.json();
}

function distributionId(index, id) {
  // Only accept a single repository name under the fixed Hub organization.
  const name = index?.schema === 1 && index.packages?.[id];
  return typeof name === "string" && /^io\.github\.runnuo\.[A-Z][A-Za-z0-9]{0,82}$/.test(name)
    ? name : "";
}

async function load() {
  notice("Loading the catalog…");
  try {
    const [catalog, distributions] = await Promise.all([
      readJSON("./stable/linux-x86_64/catalog.json", 15000),
      readJSON("./distributions.json", 5000).catch(() => null)
    ]);
    if (catalog.target !== "linux-x86_64" || ![1, 2].includes(catalog.schema)
      || !Array.isArray(catalog.entries) || !catalog.entries.length) throw new Error("Unsupported catalog");

    // This is a display-only index. Desktop performs signature and package verification.
    for (const item of catalog.entries) {
      if (!item.id || !item.name || packages.has(item.id) || item.kind === "all"
        || !types.has(item.kind) || !Array.isArray(item.permissions)
        || !Array.isArray(item.dependencies) || !Array.isArray(item.files)) throw new Error("Invalid entry");
      item.size = item.files.reduce((sum, file) => sum + file.size, 0);
      item.distribution = distributionId(distributions, item.id);
      item.search = [item.name, item.id, item.distribution, item.description, item.publisher, types.get(item.kind)]
        .join(" ").toLowerCase();
      packages.set(item.id, item);
    }
    $("#revision").textContent += " · Revision " + catalog.version;
    $("#expired").hidden = !catalog.expires || catalog.expires * 1000 > Date.now();
    filters();
    render();
    query.disabled = false;
    window.addEventListener("hashchange", route);
    route();
  } catch {
    packages.clear();
    notice("Catalog unavailable", "Check your connection and try loading the catalog again.", "retry");
  }
}

$("#retry").onclick = load;
load();
