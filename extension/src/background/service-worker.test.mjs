import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import test from "node:test";
import { isDemoSnapshot } from "../shared/snapshot-validator.js";

const source = await readFile(new URL("./service-worker.js", import.meta.url), "utf8");


function bootWorker(fetchImpl, options = {}) {
  let onMessage;
  let onClicked;
  let onUpdated;
  let onRemoved;
  let onTabRemoved;
  let injected;
  let requestedOrigins;
  let injectionCount = 0;
  let permissionRequestCount = 0;

  const sessionStore = {};
  const grantedOrigins = new Set(options.grantedOrigins ?? []);

  const chrome = {
    runtime: {
      id: "lotus-test-extension",
      onMessage: {
        addListener(listener) {
          onMessage = listener;
        }
      }
    },

    action: {
      onClicked: {
        addListener(listener) {
          onClicked = listener;
        }
      }
    },

    permissions: {
      async request({ origins }) {
        requestedOrigins = origins;
        permissionRequestCount++;

        const granted = options.permissionGranted ?? true;

        if (granted) {
          origins.forEach(origin => grantedOrigins.add(origin));
        }

        return granted;
      },

      async contains({ origins }) {
        if (options.permissionCheckFails) {
          throw new Error("Permission verification unavailable");
        }

        return origins.every(origin => grantedOrigins.has(origin));
      },

      onRemoved: {
        addListener(listener) {
          onRemoved = listener;
        }
      }
    },

    tabs: {
      onUpdated: {
        addListener(listener) {
          onUpdated = listener;
        }
      },

      onRemoved: {
        addListener(listener) {
          onTabRemoved = listener;
        }
      }
    },

    storage: {
      session: {
        async set(values) {
          Object.assign(sessionStore, values);
        },

        async get(key) {
          if (key == null) return { ...sessionStore };

          const keys = Array.isArray(key) ? key : [key];

          return Object.fromEntries(
            keys
              .filter(k => Object.hasOwn(sessionStore, k))
              .map(k => [k, sessionStore[k]])
          );
        },

        async remove(key) {
          const keys = Array.isArray(key) ? key : [key];
          keys.forEach(k => delete sessionStore[k]);
        }
      }
    },

    scripting: {
      async executeScript(optionsForInjection) {
        injectionCount++;

        if (options.injectionFails) {
          throw new Error("Script injection rejected");
        }

        injected = optionsForInjection;
      }
    }
  };

  vm.runInNewContext(
    source.replace(/^import \{ isDemoSnapshot \} from ".*";\n/, ""),
    {
      chrome,
      fetch: fetchImpl,
      AbortSignal,
      URL,
      console,
      isDemoSnapshot
    }
  );

  return {
    chrome,
    get onMessage() { return onMessage; },
    get onClicked() { return onClicked; },
    get onUpdated() { return onUpdated; },
    get onTabRemoved() { return onTabRemoved; },
    get injected() { return injected; },
    get requestedOrigins() { return requestedOrigins; },
    get injectionCount() { return injectionCount; },
    get permissionRequestCount() { return permissionRequestCount; },

    async revokePermission(origin) {
      grantedOrigins.delete(origin);

      if (onRemoved) {
        await onRemoved({ origins: [origin] });
      }
    },

    grantedOrigins,
    sessionStore
  };
}

function sendWorkerMessage(worker, message, sender) {
  return new Promise(resolve => {
    worker.onMessage(message, sender, resolve);
  });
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
  let fetchCalled = false;

  const worker = bootWorker(async () => {
    fetchCalled = true;
    throw new Error("connection refused");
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
    text_blocks: [
      "This portal is for the Lotus demo only. Do not enter real account or personal information. It does not connect to an electricity provider or process payments."
    ]
  };

  const response = await new Promise(resolve => {
    worker.onMessage(
      { type: "LOTUS_REQUEST_LOCAL_PLAN", snapshot },
      { id: worker.chrome.runtime.id, tab: { id: 12 } },
      resolve
    );
  });

  assert.equal(fetchCalled, true);
  assert.equal(response.ok, false);
  assert.match(response.error, /local Lotus plan service is unavailable/i);
});




test("task session is bound to the active site origin and resumes after same-origin navigation", async () => {
 const worker = bootWorker(async () => {
  throw new Error("Unexpected backend request");
}, {
  grantedOrigins: ["https://shop.example/*"]
});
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
  const worker = bootWorker(async () => { throw new Error("unexpected fetch"); }, {
    grantedOrigins: ["https://shop.example/*"]
  });
  await new Promise(resolve => worker.onMessage(
    { type: "LOTUS_AGENT_SESSION", action: "start", goal: "Find a red backpack" },
    { id: worker.chrome.runtime.id, tab: { id: 12, url: "https://shop.example/" } },
    resolve
  ));

  await worker.onUpdated(12, { status: "complete", url: "https://other.example/" }, { id: 12, url: "https://other.example/" });
  assert.equal(worker.sessionStore["lotus-agent-session:12"], undefined);
  assert.equal(worker.injected, undefined);
});

test("permission denial prevents content script injection", async () => {
  let fetchCalled = false;

  const worker = bootWorker(async () => {
    fetchCalled = true;
    throw new Error("Unexpected backend request");
  }, {
    permissionGranted: false
  });

  await worker.onClicked({
    id: 12,
    url: "https://example.org/"
  });

  assert.equal(worker.permissionRequestCount, 1);
  assert.equal(worker.injectionCount, 0);
  assert.equal(worker.injected, undefined);
  assert.equal(fetchCalled, false);
});

test("restricted Chrome pages prevent script injection", async () => {
  const worker = bootWorker(async () => {
    throw new Error("Unexpected backend request");
  });

  await worker.onClicked({
    id: 12,
    url: "chrome://settings/"
  });

  assert.equal(worker.permissionRequestCount, 0);
  assert.equal(worker.injectionCount, 0);
});

test("tabs without a URL prevent script injection", async () => {
  const worker = bootWorker(async () => {
    throw new Error("Unexpected backend request");
  });

  await worker.onClicked({
    id: 12
  });

  assert.equal(worker.permissionRequestCount, 0);
  assert.equal(worker.injectionCount, 0);
});

test("script injection failure is handled safely", async () => {
  let fetchCalled = false;

  const worker = bootWorker(async () => {
    fetchCalled = true;
    throw new Error("Unexpected backend request");
  }, {
    injectionFails: true
  });

  await assert.doesNotReject(async () => {
    await worker.onClicked({
      id: 12,
      url: "https://example.com/"
    });
  });

  assert.equal(worker.permissionRequestCount, 1);
  assert.equal(worker.injectionCount, 1);
  assert.equal(worker.injected, undefined);
  assert.equal(fetchCalled, false);
});

test("permission revocation clears affected task sessions", async () => {
  const worker = bootWorker(async () => {
    throw new Error("Unexpected backend request");
  }, {
    grantedOrigins: [
      "https://example.com/*",
      "https://example.org/*"
    ]
  });

  await worker.chrome.storage.session.set({
    "lotus-agent-session:12": {
      goal: "Explain this website",
      origin: "https://example.com"
    },
    "lotus-agent-session:13": {
      goal: "Help with another website",
      origin: "https://example.org"
    }
  });

  await worker.revokePermission("https://example.com/*");

  assert.equal(
    await worker.chrome.permissions.contains({
      origins: ["https://example.com/*"]
    }),
    false
  );

  assert.equal(
    worker.sessionStore["lotus-agent-session:12"],
    undefined
  );

  assert.equal(
    worker.sessionStore["lotus-agent-session:13"].goal,
    "Help with another website"
  );
});

test("same-origin navigation cannot resume without site permission", async () => {
  let fetchCalled = false;

  const worker = bootWorker(async () => {
    fetchCalled = true;
    throw new Error("Unexpected backend request");
  });

  await worker.chrome.storage.session.set({
    "lotus-agent-session:12": {
      goal: "Explain this website",
      origin: "https://example.com"
    }
  });

  assert.equal(
    await worker.chrome.permissions.contains({
      origins: ["https://example.com/*"]
    }),
    false
  );

  await worker.onUpdated(
    12,
    { status: "complete" },
    { url: "https://example.com/products" }
  );

  assert.equal(worker.injectionCount, 0);
  assert.equal(worker.permissionRequestCount, 0);
  assert.equal(
    worker.sessionStore["lotus-agent-session:12"],
    undefined
  );
  assert.equal(fetchCalled, false);
});

test("toolbar click requests fresh permission after revocation", async () => {
  const worker = bootWorker(async () => {
    throw new Error("Unexpected backend request");
  });

  const tab = {
    id: 12,
    url: "https://example.com/"
  };

  await worker.onClicked(tab);

  assert.equal(worker.permissionRequestCount, 1);
  assert.equal(worker.injectionCount, 1);

  await worker.chrome.storage.session.set({
    "lotus-agent-session:12": {
      goal: "Previous website task",
      origin: "https://example.com"
    }
  });

  await worker.revokePermission("https://example.com/*");

  assert.equal(
    await worker.chrome.permissions.contains({
      origins: ["https://example.com/*"]
    }),
    false
  );

  await worker.onClicked(tab);

  assert.equal(worker.permissionRequestCount, 2);
  assert.equal(worker.injectionCount, 2);

  assert.equal(
    await worker.chrome.permissions.contains({
      origins: ["https://example.com/*"]
    }),
    true
  );

  assert.equal(
    worker.sessionStore["lotus-agent-session:12"],
    undefined
  );
});

test("AI requests without explicit consent never reach the backend", async () => {
  let fetchCalled = false;

  const worker = bootWorker(async () => {
    fetchCalled = true;
    throw new Error("Unexpected backend request");
  });

  let response;

  worker.onMessage(
    {
      type: "LOTUS_AGENT_TURN",
      payload: {
        consent: false
      }
    },
    {
      id: worker.chrome.runtime.id,
      tab: {
        id: 12,
        url: "https://example.com/"
      }
    },
    value => {
      response = value;
    }
  );

  assert.equal(response.ok, false);
  assert.match(response.error, /consent/i);
  assert.equal(fetchCalled, false);
});

test("local file demo remains supported", async () => {
  const worker = bootWorker(async () => {
    throw new Error("Unexpected backend request");
  });

  await worker.onClicked({
    id: 12,
    url: "file:///demo/electricity-bill.html"
  });

  assert.equal(worker.permissionRequestCount, 0);
  assert.equal(worker.injectionCount, 1);
  assert.equal(worker.injected.target.tabId, 12);
});

test("session start after permission revocation is rejected", async () => {
  const worker = bootWorker(async () => {
    throw new Error("Unexpected backend request");
  }, {
    grantedOrigins: ["https://example.com/*"]
  });
  const sender = {
    id: worker.chrome.runtime.id,
    tab: { id: 12, url: "https://example.com/" }
  };

  await worker.revokePermission("https://example.com/*");

  const response = await sendWorkerMessage(worker, {
    type: "LOTUS_AGENT_SESSION",
    action: "start",
    goal: "Explain this website"
  }, sender);

  assert.equal(response.ok, false);
  assert.match(response.error, /site access/i);
  assert.equal(worker.sessionStore["lotus-agent-session:12"], undefined);
});

test("session get after permission revocation clears a stale session", async () => {
  const worker = bootWorker(async () => {
    throw new Error("Unexpected backend request");
  }, {
    grantedOrigins: ["https://example.com/*"]
  });
  const sender = {
    id: worker.chrome.runtime.id,
    tab: { id: 12, url: "https://example.com/" }
  };

  await worker.chrome.storage.session.set({
    "lotus-agent-session:12": {
      goal: "Explain this website",
      origin: "https://example.com"
    }
  });
  await worker.revokePermission("https://example.com/*");
  await worker.chrome.storage.session.set({
    "lotus-agent-session:12": {
      goal: "Stale task",
      origin: "https://example.com"
    }
  });

  const response = await sendWorkerMessage(worker, {
    type: "LOTUS_AGENT_SESSION",
    action: "get"
  }, sender);

  assert.equal(response.ok, true);
  assert.equal(response.session, null);
  assert.equal(worker.sessionStore["lotus-agent-session:12"], undefined);
});

test("AI request with consent but without site permission never reaches the backend", async () => {
  let fetchCalled = false;
  const worker = bootWorker(async () => {
    fetchCalled = true;
    throw new Error("Unexpected backend request");
  });

  const response = await sendWorkerMessage(worker, {
    type: "LOTUS_AGENT_TURN",
    payload: { consent: true }
  }, {
    id: worker.chrome.runtime.id,
    tab: { id: 12, url: "https://example.com/" }
  });

  assert.equal(response.ok, false);
  assert.match(response.error, /site access/i);
  assert.equal(fetchCalled, false);
});

test("AI request without consent is rejected despite site permission", async () => {
  let fetchCalled = false;
  const worker = bootWorker(async () => {
    fetchCalled = true;
    throw new Error("Unexpected backend request");
  }, {
    grantedOrigins: ["https://example.com/*"]
  });

  const response = await sendWorkerMessage(worker, {
    type: "LOTUS_AGENT_TURN",
    payload: { consent: false }
  }, {
    id: worker.chrome.runtime.id,
    tab: { id: 12, url: "https://example.com/" }
  });

  assert.equal(response.ok, false);
  assert.match(response.error, /consent/i);
  assert.equal(fetchCalled, false);
});

test("AI request succeeds with site permission and explicit consent", async () => {
  let call;
  const worker = bootWorker(async (url, options) => {
    call = { url, options };
    return new Response(JSON.stringify({ kind: "message", message: "Assessment complete." }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }, {
    grantedOrigins: ["https://example.com/*"]
  });

  const response = await sendWorkerMessage(worker, {
    type: "LOTUS_AGENT_TURN",
    payload: { consent: true, goal: "Explain this page" }
  }, {
    id: worker.chrome.runtime.id,
    tab: { id: 12, url: "https://example.com/" }
  });

  assert.equal(call.url, "http://127.0.0.1:8787/agent/turn");
  assert.deepEqual(JSON.parse(call.options.body), {
    consent: true,
    goal: "Explain this page"
  });
  assert.equal(response.ok, true);
  assert.equal(response.kind, "message");
});

test("permission verification failure rejects session start and AI requests", async () => {
  let fetchCalled = false;
  const worker = bootWorker(async () => {
    fetchCalled = true;
    throw new Error("Unexpected backend request");
  }, {
    grantedOrigins: ["https://example.com/*"],
    permissionCheckFails: true
  });
  const sender = {
    id: worker.chrome.runtime.id,
    tab: { id: 12, url: "https://example.com/" }
  };

  const sessionResponse = await sendWorkerMessage(worker, {
    type: "LOTUS_AGENT_SESSION",
    action: "start",
    goal: "Explain this website"
  }, sender);
  const aiResponse = await sendWorkerMessage(worker, {
    type: "LOTUS_AGENT_TURN",
    payload: { consent: true }
  }, sender);

  assert.equal(sessionResponse.ok, false);
  assert.equal(worker.sessionStore["lotus-agent-session:12"], undefined);
  assert.equal(aiResponse.ok, false);
  assert.equal(fetchCalled, false);
});

test("changed-origin URL update clears the session before navigation completes", async () => {
  const worker = bootWorker(async () => {
    throw new Error("Unexpected backend request");
  }, {
    grantedOrigins: ["https://shop.example/*"]
  });
  const sender = {
    id: worker.chrome.runtime.id,
    tab: { id: 12, url: "https://shop.example/" }
  };

  await sendWorkerMessage(worker, {
    type: "LOTUS_AGENT_SESSION",
    action: "start",
    goal: "Find a red backpack"
  }, sender);

  await worker.onUpdated(
    12,
    { status: "loading", url: "https://other.example/" },
    { id: 12, url: "https://other.example/" }
  );

  assert.equal(worker.sessionStore["lotus-agent-session:12"], undefined);
  assert.equal(worker.injectionCount, 0);
});

test("navigation away and back does not restore the previous session", async () => {
  const worker = bootWorker(async () => {
    throw new Error("Unexpected backend request");
  }, {
    grantedOrigins: ["https://shop.example/*"]
  });
  const sender = {
    id: worker.chrome.runtime.id,
    tab: { id: 12, url: "https://shop.example/" }
  };

  await sendWorkerMessage(worker, {
    type: "LOTUS_AGENT_SESSION",
    action: "start",
    goal: "Find a red backpack"
  }, sender);

  await worker.onUpdated(
    12,
    { status: "loading", url: "https://other.example/" },
    { id: 12, url: "https://other.example/" }
  );
  await worker.onUpdated(
    12,
    { status: "complete", url: "https://shop.example/return" },
    { id: 12, url: "https://shop.example/return" }
  );

  const response = await sendWorkerMessage(worker, {
    type: "LOTUS_AGENT_SESSION",
    action: "get"
  }, {
    id: worker.chrome.runtime.id,
    tab: { id: 12, url: "https://shop.example/return" }
  });

  assert.equal(response.ok, true);
  assert.equal(response.session, null);
  assert.equal(worker.sessionStore["lotus-agent-session:12"], undefined);
  assert.equal(worker.injectionCount, 0);
});

test("session stop remains available without site permission", async () => {
  const worker = bootWorker(async () => {
    throw new Error("Unexpected backend request");
  });

  await worker.chrome.storage.session.set({
    "lotus-agent-session:12": {
      goal: "Stale task",
      origin: "https://example.com"
    }
  });

  const response = await sendWorkerMessage(worker, {
    type: "LOTUS_AGENT_SESSION",
    action: "stop"
  }, {
    id: worker.chrome.runtime.id,
    tab: { id: 12, url: "https://example.com/" }
  });

  assert.equal(response.ok, true);
  assert.equal(worker.sessionStore["lotus-agent-session:12"], undefined);
});

test("completed navigation without a visible destination URL clears the session", async () => {
  const worker = bootWorker(async () => {
    throw new Error("Unexpected backend request");
  }, {
    grantedOrigins: ["https://example.com/*"]
  });

  await worker.chrome.storage.session.set({
    "lotus-agent-session:12": {
      goal: "Fictional test task",
      origin: "https://example.com"
    }
  });

  await worker.onUpdated(
    12,
    { status: "complete" },
    { id: 12, status: "complete" }
  );

  assert.equal(worker.sessionStore["lotus-agent-session:12"], undefined);
  assert.equal(worker.injectionCount, 0);
});