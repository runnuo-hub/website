"use strict";

// Optional browser integration test. Use a temporary channel and an ephemeral key.
const assert = require("node:assert/strict");
const {spawn} = require("node:child_process");
const {once} = require("node:events");
const {createHash, generateKeyPairSync, sign} = require("node:crypto");
const {mkdirSync, mkdtempSync, rmSync, writeFileSync} = require("node:fs");
const {tmpdir} = require("node:os");
const {join} = require("node:path");
const {createInterface} = require("node:readline");
const test = require("node:test");
const {crc32, deflateSync} = require("node:zlib");
const {chromium} = require("playwright");

function uint32(value) {
  const data = Buffer.alloc(4);
  data.writeUInt32BE(value);
  return data;
}

function chunk(kind, bytes) {
  const content = Buffer.concat([Buffer.from(kind), bytes]);
  return Buffer.concat([uint32(bytes.length), content, uint32(crc32(content))]);
}

function tile(extra = Buffer.alloc(0), level = 6) {
  const row = Buffer.concat([Buffer.of(0), Buffer.alloc(128 * 4, 255)]);
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", Buffer.concat([uint32(128), uint32(128), Buffer.of(8, 6, 0, 0, 0)])),
    extra, chunk("IDAT", deflateSync(Buffer.concat(Array(128).fill(row)), {level})),
    chunk("IEND", Buffer.alloc(0))
  ]).toString("base64");
}

test("signed icons enhance a working directory without external requests", {timeout: 30000}, async t => {
  const root = mkdtempSync(join(tmpdir(), "nuo-preview-"));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const channel = join(root, "stable", "linux-x86_64");
  mkdirSync(channel, {recursive: true});
  const entries = ["sample", "animated", "oversize", "invalid", "missing"].map(id => ({
    id, name: id, kind: "tool", version: "1", permissions: [], files: [], dependencies: []
  }));
  const catalog = JSON.stringify({target: "linux-x86_64", schema: 2, entries}) + "\n";
  const {privateKey, publicKey} = generateKeyPairSync("ed25519");
  const key = Buffer.from(publicKey.export({format: "jwk"}).x, "base64url").toString("hex");
  const payload = Buffer.from(JSON.stringify({
    schema: 1, catalog_sha256: createHash("sha256").update(catalog).digest("hex"),
    icons: {
      sample: tile(), animated: tile(chunk("acTL", Buffer.alloc(8))),
      oversize: tile(undefined, 0), invalid: "https://example.invalid/logo.png"
    }
  }));
  const signed = bytes => Buffer.concat([sign(null, bytes, privateKey), bytes]);
  const pack = signed(payload);
  writeFileSync(join(root, "stable.pub"), key + "\n");
  writeFileSync(join(channel, "catalog.json"), catalog);
  writeFileSync(join(channel, "icons.pack"), pack);
  const server = spawn("python3", [join(__dirname, "preview.py"), root, "--port", "0"]);
  t.after(() => server.kill());
  const [url] = await once(createInterface({input: server.stdout}), "line");
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const external = [];
  await page.route("**/*", route => {
    if (route.request().url().startsWith(url)) return route.continue();
    external.push(route.request().url());
    return route.abort();
  });
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route("**/icons.pack", async route => {
    await gate;
    await route.continue();
  });
  await page.goto(url);
  await page.fill("#query", "sample");
  await page.click(".card");
  await page.waitForSelector("#package .art svg");
  release();
  await page.waitForSelector("#package .art img");
  await page.click("#package .close");
  await page.fill("#query", "");
  assert.equal(await page.locator(".card .art img").count(), 1);
  assert.equal(await page.locator(".card .art svg").count(), 4);

  // Check the same loader with a byte-different catalog, a bad signature and a missing pack.
  const reload = text => page.evaluate(async text => {
    icons.clear();
    await readIcons(new TextEncoder().encode(text)).catch(() => {});
    return [...icons.keys()];
  }, text);
  assert.deepEqual(await reload(catalog.trim()), []);
  assert.deepEqual(await reload(catalog), ["sample"]);
  pack[0] ^= 1;
  await page.route("**/icons.pack", route => route.fulfill({body: pack}));
  assert.deepEqual(await reload(catalog), []);
  // A valid signature over valid JSON, one byte over the limit including the signature.
  const large = signed(Buffer.concat([payload, Buffer.alloc(2 * 1024 * 1024 + 1 - pack.length, 32)]));
  await page.route("**/icons.pack", route => route.fulfill({body: large}));
  assert.deepEqual(await reload(catalog), []);
  await page.route("**/icons.pack", route => route.fulfill({status: 404}));
  assert.deepEqual(await reload(catalog), []);
  assert.deepEqual(external, []);
});

test("a signed-catalog shape distinguishes members, dependencies, exports and skill files",
  {timeout: 30000}, async t => {
    const root = mkdtempSync(join(tmpdir(), "nuo-packages-"));
    t.after(() => rmSync(root, {recursive: true, force: true}));
    const channel = join(root, "stable", "linux-x86_64");
    mkdirSync(join(channel, "objects"), {recursive: true});
    const document = Buffer.from("Review the change.\n<script>alert(1)</script>");
    const sha256 = createHash("sha256").update(document).digest("hex");
    const entries = [
      {id: "docs", kind: "skill", provides: {skills: ["docs"]},
        files: [{path: "SKILL.md", size: document.length, sha256}]},
      {id: "fs", kind: "tool", provides: {tools: ["fs"]}, exports: ["read_file"]},
      {id: "suite", kind: "bundle", provides: {skills: ["docs"]}},
      {id: "writer", kind: "agent", provides: {agents: ["writer"]}, dependencies: ["fs"]}
    ].map(item => ({name: item.id, version: "1.0.0", target: "any",
      permissions: [], files: [], dependencies: [], ...item}));
    writeFileSync(join(channel, "objects", sha256), document);
    writeFileSync(join(channel, "catalog.json"), JSON.stringify({target: "linux-x86_64", schema: 3, entries}));
    const server = spawn("python3", [join(__dirname, "preview.py"), root, "--port", "0"]);
    t.after(() => server.kill());
    const [url] = await once(createInterface({input: server.stdout}), "line");
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({viewport: {width: 1320, height: 800}});
    await page.goto(url);
    await page.click('#tabs [value="skill"]');
    assert.equal(await page.locator(".card").count(), 2);
    await page.click('.card[href="#plugin/suite"]');
    await page.click("#members a");
    await page.waitForFunction(() => document.querySelector("#instructions").textContent.startsWith("Review"));
    assert.equal(await page.textContent("#instructions"), document.toString());
    assert.equal(await page.locator("#instructions script").count(), 0);
    await page.click("#package .close");
    await page.click('#tabs [value="tool"]');
    assert.equal(await page.locator(".card").count(), 1);
    await page.fill("#query", "read_file");
    await page.click(".card");
    await page.waitForFunction(() => document.getElementById("facts").textContent.includes("read_file"));
    assert.match(await page.textContent("#facts"), /read_file/);
    await page.click("#package .close");
    await page.route("**/objects/*", route => route.fulfill({body: "changed"}));
    await page.fill("#query", "");
    await page.click('#tabs [value="skill"]');
    await page.click('.card[href="#plugin/docs"]');
    await page.waitForFunction(() => document.querySelector("#instructions").textContent.includes("could not be verified"));
  });
