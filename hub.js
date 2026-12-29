"use strict";

const $ = selector => document.querySelector(selector);
const query = $("#query");
const category = $("#category");
const order = $("#sort-order");
const panel = $("#package");
const guide = $("#guide");
const types = new Map([
  ["all", "All"], ["provider", "Provider"], ["tool", "Tool"],
  ["agent", "Agent"], ["skill", "Skill"], ["workflow", "Workflow"], ["bundle", "Bundle"],
  ["extension", "Extension"]
]);
const packages = new Map();
let current;

// Render immediately. Verified artwork can replace these generic marks later.
const icons = new Map();
const marks = new Map([
  ["provider", ["sky", "M6 17a4 4 0 0 1 0-8 6 6 0 0 1 12 0 4 4 0 0 1 0 8ZM9 13l3-3 3 3m-3-3v10"]],
  ["tool", ["amber", "M4 20q-2-2 0-4l6-6Q8 3 16 3l-3 4 4 4 4-3q0 8-7 6l-6 6q-2 2-4 0Z"]],
  ["agent", ["mint", "M5 20v-2q0-4 7-4t7 4v2M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0"]],
  ["workflow", ["violet", "M5 13V7h5m4 10h5v-6M3 15h5v5H3Zm13-11h5v5h-5Z"]],
  ["skill", ["mint", "M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-4-2-10 1v14"]],
  ["bundle", ["sky", "M3 7l9-5 9 5-9 5Zm0 0v10l9 5 9-5V7m-9 5v10"]]
]);

function draw(container, item) {
  container.dataset.id = item.id;
  const icon = icons.get(item.id);
  if (icon) {
    container.className = "art image";
    container.replaceChildren(icon.cloneNode());
    return;
  }
  const [tone, d] = marks.get(item.kind === "extension" ? "bundle" : item.kind);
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

function matches(item, kind) {
  return kind === "all" || kind === item.kind || Boolean(item.provides?.[kind + "s"]?.length);
}

function filters() {
  for (const [kind, label] of types) {
    const entries = [...packages.values()].filter(item => matches(item, kind));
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
    matches(item, category.value)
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
  $("#status").textContent = visible.length + (visible.length === 1 ? " package" : " packages");
  if (visible.length) notice();
  else notice("No matching packages", "Try another search or change the category.", "reset");
}

function packageLinks(node, ids) {
  node.hidden = ids.length === 0;
  node.querySelector("div").replaceChildren(...ids.map(id => {
    const dependency = packages.get(id);
    if (!dependency) return element("span", id);
    const link = element("a", dependency.name + " · " + types.get(dependency.kind));
    link.href = href(id);
    return link;
  }));
}

async function previewSkill(item) {
  const output = $("#instructions");
  output.textContent = "Checking SKILL.md…";
  try {
    const file = item.files.find(f => f.path === "SKILL.md");
    if (!file || !/^[0-9a-f]{64}$/.test(file.sha256) || !Number.isInteger(file.size)
      || file.size < 1 || file.size > 1048576) throw new Error();
    const bytes = await limitedFile("./stable/linux-x86_64/objects/" + file.sha256, file.size);
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    if (bytes.length !== file.size || hashHex(hash) !== file.sha256) throw new Error();
    if (item === current) output.textContent = utf8.decode(bytes);
  } catch {
    if (item === current) output.textContent = "The instructions could not be verified against the catalog.";
  }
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
  $("#target").textContent = item.target === "any" ? "Portable package" : "Linux x86_64";
  if (item.exports?.length) fact("Tool operations", item.exports.join(", "));
  const members = item.kind === "bundle" ? Object.values(item.provides).flat() : [];
  packageLinks($("#members"), members);
  packageLinks($("#requires"), [...item.dependencies, ...(item.required_agents || [])]);
  $("#skill").hidden = item.kind !== "skill";
  $("#instructions").textContent = "";
  if (item.kind === "skill") previewSkill(item);

  const permissions = item.permissions.length ? item.permissions : [item.kind === "bundle"
    ? "Review each member and its prerequisites before installation."
    : "No additional permissions declared."];
  $("#permissions").replaceChildren(...permissions.map(p => element("li", p)));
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
  $("#guide-search").textContent = item ? item.id : "the package name or ID";
  let note = "";
  if (!item || ["workflow", "extension"].includes(item.kind)) {
    note = "For workflows and extensions, installation stages a revision. Open Extensions → Manage → Server to activate and configure its members.";
  } else if (item.kind === "skill") {
    note = "Review SKILL.md, its files and the destination. Use /skills in a thread to check availability.";
  } else if (item.kind === "bundle") {
    note = "Review each member and its dependencies. Installing a bundle grants no permissions.";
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

async function localFile(path, timeout) {
  const response = await fetch(path, {
    cache: "no-cache", mode: "same-origin", credentials: "omit",
    redirect: "error", signal: AbortSignal.timeout(timeout)
  });
  if (!response.ok) throw new Error("File unavailable");
  return response;
}

// Enforce the limit on decompressed bytes even without a Content-Length header.
async function limitedFile(path, limit) {
  const response = await localFile(path, 10000);
  const reader = response.body.getReader();
  const bytes = new Uint8Array(limit);
  let used = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) return bytes.subarray(0, used);
    if (used + value.length > limit) {
      await reader.cancel();
      throw new Error("Icon asset too large");
    }
    bytes.set(value, used);
    used += value.length;
  }
}

const utf8 = new TextDecoder("utf-8", {fatal: true});

function hashHex(hash) {
  return Array.from(hash, byte => byte.toString(16).padStart(2, "0")).join("");
}

async function readIcons(catalogBytes) {
  const [keyBytes, pack, digest] = await Promise.all([
    limitedFile("./stable.pub", 128),
    limitedFile("./stable/linux-x86_64/icons.pack", 2 * 1024 * 1024),
    crypto.subtle.digest("SHA-256", catalogBytes)
  ]);
  const hex = utf8.decode(keyBytes).trim();
  if (!/^[0-9a-f]{64}$/i.test(hex) || pack.length <= 64) return;
  const raw = Uint8Array.from(hex.match(/../g), pair => parseInt(pair, 16));
  const key = await crypto.subtle.importKey("raw", raw, "Ed25519", false, ["verify"]);
  const bytes = pack.subarray(64);
  if (!await crypto.subtle.verify("Ed25519", key, pack.subarray(0, 64), bytes)) return;
  const data = JSON.parse(utf8.decode(bytes));
  const hash = hashHex(new Uint8Array(digest));
  if (data.schema !== 1 || data.catalog_sha256 !== hash || !data.icons
    || typeof data.icons !== "object" || Array.isArray(data.icons)) return;

  // A bad image affects one entry. Keep search, focus and open dialogs intact.
  await Promise.allSettled([...packages.keys()].map(async id => {
    const encoded = data.icons[id];
    if (!validPNG(encoded)) return;
    const image = new Image();
    image.alt = "";
    image.src = "data:image/png;base64," + encoded;
    await image.decode();
    icons.set(id, image);
  }));
  for (const node of document.querySelectorAll(".art[data-id]")) {
    if (icons.has(node.dataset.id)) draw(node, packages.get(node.dataset.id));
  }
}

function validPNG(encoded) {
  const limit = 64 * 1024;
  if (typeof encoded !== "string" || encoded.length > Math.ceil(limit / 3) * 4) return false;
  let png;
  try { png = atob(encoded); } catch { return false; }
  if (png.length > limit || btoa(png) !== encoded || !png.startsWith("\x89PNG\r\n\x1a\n")) return false;
  const bytes = new DataView(Uint8Array.from(png, char => char.charCodeAt(0)).buffer);
  // A single 128 × 128, 8-bit RGBA frame with no interlace or ancillary chunks.
  if (png.length < 57 || bytes.getUint32(8) !== 13 || png.slice(12, 16) !== "IHDR"
    || bytes.getUint32(16) !== 128 || bytes.getUint32(20) !== 128
    || png.slice(24, 29) !== "\x08\x06\0\0\0") return false;
  let offset = 33;
  while (png.slice(offset + 4, offset + 8) === "IDAT") offset += 12 + bytes.getUint32(offset);
  return offset > 33 && offset + 12 === png.length && bytes.getUint32(offset) === 0
    && png.slice(offset + 4, offset + 8) === "IEND" && bytes.getUint32(offset + 8) === 0xae426082;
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
    const [catalogBytes, distributions] = await Promise.all([
      limitedFile("./stable/linux-x86_64/catalog.json", 512 * 1024),
      localFile("./distributions.json", 5000).then(r => r.json()).catch(() => null)
    ]);
    const catalog = JSON.parse(utf8.decode(catalogBytes));
    if (catalog.target !== "linux-x86_64" || ![2, 3].includes(catalog.schema)
      || !Array.isArray(catalog.entries) || !catalog.entries.length) throw new Error("Unsupported catalog");

    // This is a display-only index. Desktop performs signature and package verification.
    for (const item of catalog.entries) {
      if (catalog.schema === 2 && item.kind === "role") item.kind = "agent";
      if (typeof item.id !== "string" || !item.id || !item.name || packages.has(item.id) || item.kind === "all"
        || !types.has(item.kind) || !Array.isArray(item.permissions)
        || !Array.isArray(item.dependencies) || !Array.isArray(item.files)) throw new Error("Invalid entry");
      item.size = item.files.reduce((sum, file) => sum + file.size, 0);
      item.distribution = distributionId(distributions, item.id);
      item.search = [item.name, item.id, item.distribution, item.description, item.publisher, types.get(item.kind),
        ...(item.exports || []), ...Object.values(item.provides || {}).flat()]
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
    // Missing packs or unsupported Ed25519 leave the category marks in place.
    if (window.crypto?.subtle) readIcons(catalogBytes).catch(() => {});
  } catch {
    packages.clear();
    notice("Catalog unavailable", "Check your connection and try loading the catalog again.", "retry");
  }
}

$("#retry").onclick = load;
load();
