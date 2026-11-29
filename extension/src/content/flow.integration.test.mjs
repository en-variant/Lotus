import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { after, before, test } from "node:test";
import { Window } from "happy-dom";
import { build } from "esbuild";
import { createLotusPlanServer } from "../../../server/index.mjs";

const contentScriptPath = fileURLToPath(new URL("./content-script.js", import.meta.url));
const contentBundle = await build({
  entryPoints: [contentScriptPath],
  bundle: true,
  platform: "browser",
  format: "iife",
  write: false
});
const contentScript = contentBundle.outputFiles[0].text;
const serviceWorkerSource = await readFile(
  new URL("../background/service-worker.js", import.meta.url),
  "utf8"
);
const portalHtml = await readFile(
  new URL("../../../demo-portal/index.html", import.meta.url),
  "utf8"
);

const server = createLotusPlanServer();
let baseUrl;
let workerListener;
let page;
let requestBodies;

before(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  page?.happyDOM.abort();
  server.closeAllConnections();
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

function createExtensionWorker() {
  const chrome = {
    runtime: {
      id: "lotus-e2e-extension",
      onMessage: { addListener(listener) { workerListener = listener; } }
    },
    action: { onClicked: { addListener() {} } },
    scripting: { async executeScript() {} }
  };

  const workerFetch = async (_url, options) => {
    requestBodies.push(options.body);
    return fetch(`${baseUrl}/plan`, options);
  };
  vm.runInNewContext(serviceWorkerSource, {
    chrome,
    fetch: workerFetch,
    AbortSignal,
    console
  });

  return {
    runtime: {
      sendMessage(message) {
        return new Promise(resolve => {
          workerListener(
            message,
            { id: chrome.runtime.id, tab: { id: 1 } },
            resolve
          );
        });
      }
    }
  };
}

function createDemoPage() {
  page = new Window({
    url: "http://localhost/demo-portal",
    settings: {
      disableJavaScriptEvaluation: true,
      disableJavaScriptFileLoading: true
    }
  });
  page.document.write(portalHtml);
  page.document.close();
  const originalGetComputedStyle = page.getComputedStyle.bind(page);
  page.getComputedStyle = (element, pseudoElement) => {
    const style = originalGetComputedStyle(element, pseudoElement);
    return new Proxy(style, {
      get(target, property) {
        if (property === "opacity" && target.opacity === "") return "1";
        const value = Reflect.get(target, property, target);
        return typeof value === "function" ? value.bind(target) : value;
      }
    });
  };
  page.HTMLElement.prototype.getClientRects = function () {
    let current = this;
    while (current) {
      const style = page.getComputedStyle(current);
      if (current.hidden || style.display === "none" ||
          style.visibility === "hidden" || style.visibility === "collapse" ||
          Number(style.opacity) === 0) return [];
      current = current.parentElement;
    }
    return [new page.DOMRect(0, 0, 100, 40)];
  };
  page.HTMLElement.prototype.scrollIntoView = () => {};
  page.chrome = createExtensionWorker();
  return page;
}

async function waitForPlan(window) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const field = window.document
      .getElementById("lotus-extension-host")
      ?.__lotusTestShadowRoot.querySelector("[id^='lotus-field-']");
    if (field) return field;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.fail("The plan from the local server was not rendered.");
}

test("real snapshot → service worker → plan server → confirmed fill → resnapshot flow", async () => {
  requestBodies = [];
  const window = createDemoPage();
  window.eval(contentScript);

  const input = await waitForPlan(window);
  const shadow = window.document.getElementById("lotus-extension-host").__lotusTestShadowRoot;
  assert.equal(shadow.querySelector("#lotus-title").textContent, "Find Your Electricity Bill");
  assert.equal(requestBodies.length, 1);

  const request = JSON.parse(requestBodies[0]);
  assert.equal(request.snapshot.url, "");
  assert.ok(request.snapshot.elements.every(element => !Object.hasOwn(element, "value")));
  assert.equal(
    request.snapshot.elements.find(element => element.name === "Consumer Account Number")?.id,
    input.id.slice("lotus-field-".length)
  );

  input.value = "000DEMO-42";
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  shadow.querySelector("#lotus-plan-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true })
  );
  assert.equal(shadow.querySelector("[role='alertdialog']").hidden, false);

  shadow.querySelector("#lotus-confirm-fill").click();
  await new Promise(resolve => setTimeout(resolve, 130));

  assert.equal(window.document.querySelector("#consumer-number").value, "000DEMO-42");
  assert.match(shadow.querySelector("#lotus-plan-status").textContent, /form was not submitted/i);
  assert.equal(window.document.querySelector("#bill-summary").hidden, true);
  assert.equal(requestBodies.length, 1);
  assert.doesNotMatch(requestBodies[0], /000DEMO-42/);
});
