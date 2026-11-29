import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import test from "node:test";
import { isDemoSnapshot } from "../shared/snapshot-validator.js";

const source = await readFile(new URL("./service-worker.js", import.meta.url), "utf8");

function bootWorker(fetchImpl) {
  let onMessage;
  let onClicked;
  let onUpdated;
  let injected;
  let requestedOrigins;
  const sessionStore = {};
  const chrome = {
    runtime: {
      id: "lotus-test-extension",
      onMessage: { addListener(listener) { onMessage = listener; } }
    },
    action: { onClicked: { addListener(listener) { onClicked = listener; } } },
    permissions: { async request({ origins }) { requestedOrigins = origins; return true; } },
    tabs: { onUpdated: { addListener(listener) { onUpdated = listener; } } },
    storage: { session: {
      async set(values) { Object.assign(sessionStore, values); },
      async get(key) { return { [key]: sessionStore[key] }; },
      async remove(key) { delete sessionStore[key]; }
    } },
    scripting: { async executeScript(options) { injected = options; } }
  };
  vm.runInNewContext(source.replace(/^import \{ isDemoSnapshot \} from ".*";\n/, ""), { chrome, fetch: fetchImpl, AbortSignal, URL, console, isDemoSnapshot });
  return {
    chrome,
    get onMessage() { return onMessage; },
    get onClicked() { return onClicked; },
    get injected() { return injected; },
    get requestedOrigins() { return requestedOrigins; },
    get onUpdated() { return onUpdated; },
    sessionStore
  };
}

test("toolbar click injects the bundled content script into the active tab", async () => {
  const worker = bootWorker(async () => { throw new Error("unexpected plan request"); });
  await worker.onClicked({ id: 12, url: "https://example.com/path" });
  assert.equal(worker.injected.target.tabId, 12);
  assert.equal(worker.injected.files[0], "dist/content-script.js");
  assert.equal(worker.requestedOrigins?.[0], "https://example.com/*");
});

test("worker forwards only the sanitized snapshot to the local plan endpoint", async () => {
  let call;
  const worker = bootWorker(async (url, options) => {
    call = { url, options };
    return new Response(JSON.stringify({ screen_id: "demo", components: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  });
  const snapshot = {
    url: "",
    title: "City Electricity Services — Demo Portal",
    elements: [{
      id: "e2",
      role: "text-input",
      name: "Consumer Account Number",
      type: "text",
      visible: true,
      context: ""
    }],
    text_blocks: ["This portal is for the Lotus demo only. Do not enter real account or personal information. It does not connect to an electricity provider or process payments."]
  };

  const response = await new Promise(resolve => {
    const keepAlive = worker.onMessage(
      { type: "LOTUS_REQUEST_LOCAL_PLAN", snapshot },
      { id: worker.chrome.runtime.id, tab: { id: 12 } },
      resolve
    );
    assert.equal(keepAlive, true);
  });

  assert.equal(call.url, "http://127.0.0.1:8787/plan");
  assert.deepEqual(JSON.parse(call.options.body), { snapshot });
  assert.equal(response.ok, true);
  assert.equal(response.plan.screen_id, "demo");
});

test("worker rejects requests from outside an active extension tab", async () => {
  let fetchCalled = false;
  const worker = bootWorker(async () => { fetchCalled = true; });
  let response;
  const keepAlive = worker.onMessage(
    { type: "LOTUS_REQUEST_LOCAL_PLAN", snapshot: { elements: [] } },
    { id: "other-extension" },
    result => { response = result; }
  );

  assert.equal(keepAlive, false);
  assert.equal(fetchCalled, false);
  assert.equal(response.ok, false);
});

test("worker returns a safe fallback when the local plan service fails", async () => {
  const worker = bootWorker(async () => { throw new Error("connection refused"); });
  const response = await new Promise(resolve => {
    worker.onMessage(
      { type: "LOTUS_REQUEST_LOCAL_PLAN", snapshot: { elements: [] } },
      { id: worker.chrome.runtime.id, tab: { id: 12 } },
      resolve
    );
  });

  assert.equal(response.ok, false);
  assert.match(response.error, /local Lotus plan service is unavailable/i);
});

test("task session is bound to the active site origin and resumes after same-origin navigation", async () => {
  const worker = bootWorker(async () => { throw new Error("unexpected fetch"); });
  const sender = { id: worker.chrome.runtime.id, tab: { id: 12, url: "https://shop.example/search" } };
  const startResponse = await new Promise(resolve => {
    const keepAlive = worker.onMessage({ type: "LOTUS_AGENT_SESSION", action: "start", goal: "Find a red backpack" }, sender, resolve);
    assert.equal(keepAlive, true);
  });
  assert.equal(startResponse.ok, true);

  await worker.onUpdated(12, { status: "complete", url: "https://shop.example/products" }, { id: 12, url: "https://shop.example/products" });
  assert.equal(worker.injected.target.tabId, 12);
  assert.deepEqual(Array.from(worker.injected.files), ["dist/content-script.js"]);

  const resumeResponse = await new Promise(resolve => {
    worker.onMessage({ type: "LOTUS_AGENT_SESSION", action: "get" }, {
      id: worker.chrome.runtime.id,
      tab: { id: 12, url: "https://shop.example/products" }
    }, resolve);
  });
  assert.deepEqual({ ...resumeResponse.session }, { goal: "Find a red backpack" });
});

test("task session is cleared when navigation leaves the approved origin", async () => {
  const worker = bootWorker(async () => { throw new Error("unexpected fetch"); });
  await new Promise(resolve => worker.onMessage(
    { type: "LOTUS_AGENT_SESSION", action: "start", goal: "Find a red backpack" },
    { id: worker.chrome.runtime.id, tab: { id: 12, url: "https://shop.example/" } },
    resolve
  ));

  await worker.onUpdated(12, { status: "complete", url: "https://other.example/" }, { id: 12, url: "https://other.example/" });
  assert.equal(worker.sessionStore["lotus-agent-session:12"], undefined);
  assert.equal(worker.injected, undefined);
});
