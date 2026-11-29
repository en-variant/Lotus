import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { Window } from "happy-dom";
import { build } from "esbuild";

const bundle = await build({
  entryPoints: [
    fileURLToPath(
      new URL("./content-script.js", import.meta.url)
    )
  ],
  bundle: true,
  platform: "browser",
  format: "iife",
  write: false
});

const script = bundle.outputFiles[0].text;
const portalHtml = await readFile(
  new URL("../../../demo-portal/index.html", import.meta.url),
  "utf8"
);

function createPage() {
  const window = new Window({
    url: "http://localhost/demo-portal",
    settings: {
      disableJavaScriptEvaluation: true,
      disableJavaScriptFileLoading: true
    }
  });

  window.document.write(portalHtml);
  window.document.close();
const originalGetComputedStyle =
  window.getComputedStyle.bind(window);

window.getComputedStyle = function (element, pseudoElement) {
  const style = originalGetComputedStyle(element, pseudoElement);

  return new Proxy(style, {
    get(target, property) {
      if (property === "opacity" && target.opacity === "") {
        return "1";
      }

      const value = Reflect.get(target, property, target);

      return typeof value === "function"
        ? value.bind(target)
        : value;
    }
  });
};
  window.HTMLElement.prototype.getClientRects = function () {
    let current = this;

    while (current) {
      const style = window.getComputedStyle(current);

      if (
        current.hidden ||
        style.display === "none" ||
        style.visibility === "hidden" ||
        style.visibility === "collapse" ||
        Number(style.opacity) === 0
      ) {
        return [];
      }

      current = current.parentElement;
    }

    return [
      new window.DOMRect(0, 0, 100, 40)
    ];
  };
window.chrome = {
  runtime: {
    sendMessage: async () => ({
      ok: false,
      error: "Backend unavailable in test"
    })
  }
};
  return window;
}
async function runContentScript(window) {
  window.eval(script);

  await new Promise(resolve => setImmediate(resolve));
}

test("mounts an accessible bill lookup screen and isolates the page", async () => {
  const window = createPage();
  await runContentScript(window);

  const host = window.document.getElementById("lotus-extension-host");
  const shadow = host.shadowRoot;
  assert.equal(
  shadow.querySelector("#plan-status").textContent.trim(),
  "Backend unavailable. Using local guided view."
);
  assert.ok(host);
  assert.equal(shadow.querySelector("h1").textContent, "Find Your Electricity Bill");
 assert.equal(shadow.querySelector("label[for='consumer-number']").textContent.trim(), "Consumer Account Number");
  assert.ok(shadow.querySelector("button#continue"));
  assert.ok(shadow.querySelector("button#original"));
  assert.ok(shadow.querySelector("button#stop"));
  assert.equal(window.document.body.inert, true);
  assert.equal(window.document.body.getAttribute("aria-hidden"), "true");
  window.happyDOM.abort();
});

test("rejects an empty account number with an inline accessible error", async () => {
  const window = createPage();
  await runContentScript(window);
  const shadow = window.document.getElementById("lotus-extension-host").shadowRoot;
  const form = shadow.querySelector("#lookup-form");
  form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));

  const error = shadow.querySelector("#lookup-error");
  assert.equal(error.hidden, false);
  assert.equal(error.textContent, "Please enter your consumer account number to continue.");
  assert.equal(shadow.querySelector("#lookup-status").hidden, true);
  window.happyDOM.abort();
});

test("valid input gets an honest integration fallback without a network request", async () => {
  const window = createPage();
  let fetchCalls = 0;
  window.fetch = async () => { fetchCalls++; throw new Error("unexpected network request"); };
  await runContentScript(window);
  const shadow = window.document.getElementById("lotus-extension-host").shadowRoot;
  const input = shadow.querySelector("#consumer-number");
  input.value = "FICT-00123";
  shadow.querySelector("#lookup-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true })
  );

  const status = shadow.querySelector("#lookup-status");
  assert.equal(status.hidden, false);
  assert.match(status.textContent, /Your account number is ready. Bill lookup is not connected yet\./i);
  assert.doesNotMatch(status.textContent, /FICT-00123/);
  assert.equal(fetchCalls, 0);
  window.happyDOM.abort();
});

test("show original and return controls restore page state, then stop closes Lotus", async () => {
  const window = createPage();
  await runContentScript(window);
  const host = window.document.getElementById("lotus-extension-host");
  const shadow = host.shadowRoot;
  shadow.querySelector("#original").click();

  assert.equal(host.style.display, "none");
  assert.equal(window.document.body.inert, false);
  const returnButton = [...window.document.querySelectorAll("button")]
    .find(button => button.textContent === "Return to Lotus");
  assert.ok(returnButton);
  returnButton.click();
  assert.equal(host.style.display, "block");
  assert.equal(window.document.body.inert, true);

  shadow.querySelector("#stop").click();
  assert.equal(window.document.getElementById("lotus-extension-host"), null);
  assert.equal(window.document.body.inert, false);
  assert.equal(window.document.body.hasAttribute("aria-hidden"), false);
  window.happyDOM.abort();
});

test("running the injected script a second time closes the existing overlay cleanly", async () => {
  const window = createPage();
  await runContentScript(window);
  assert.equal(window.document.body.inert, true);
  await runContentScript(window);
  assert.equal(window.document.getElementById("lotus-extension-host"), null);
  assert.equal(window.document.body.inert, false);
  window.happyDOM.abort();
});
test("renders a valid ScreenPlan returned by the backend", async () => {
  const window = createPage();
  let requestCount = 0;

  window.chrome.runtime.sendMessage = async (message) => {
    requestCount++;

    assert.equal(message.type, "LOTUS_REQUEST_PLAN");

    const target = message.snapshot.elements.find(
      element =>
        element.name === "Consumer Account Number" &&
        element.role === "text-input"
    );

    assert.ok(target);

    return {
      ok: true,
      plan: {
        screen_id: "lotus-electricity-bill-lookup",
        title: "Find Your Electricity Bill",
        language: "en",
        components: [
          {
            type: "heading",
            text: "Find Your Electricity Bill"
          },
          {
            type: "explainer",
            text: "Enter the consumer account number from your latest electricity bill or service receipt."
          },
          {
            type: "field",
            bind: target.id,
            label: "Consumer account number",
            input: "text"
          },
          {
            type: "warning",
            text: "Fictional demo only. Lotus will not make a payment."
          }
        ]
      }
    };
  };

  await runContentScript(window);

  const host = window.document.getElementById(
    "lotus-extension-host"
  );

  assert.ok(host);

  const shadow = host.shadowRoot;
  assert.equal(
  shadow.querySelector("#plan-status").textContent.trim(),
  "Backend connected. Using verified ScreenPlan."
);

  assert.equal(requestCount, 1);

  assert.equal(
    shadow.querySelector("label[for='consumer-number']")
      .textContent.trim(),
    "Consumer account number"
  );

  assert.ok(
    shadow.querySelector("#consumer-number")
      .dataset.lotusBind
  );

  assert.match(
    shadow.querySelector("#demo-notice").textContent,
    /Lotus will not make a payment/
  );

  window.happyDOM.abort();
});
test("rejects an invalid ScreenPlan and renders local fallback", async () => {
  const window = createPage();
  let requestCount = 0;

  window.chrome.runtime.sendMessage = async () => {
    requestCount++;

    return {
      ok: true,
      plan: {
        screen_id: "lotus-electricity-bill-lookup",
        title: "Find Your Electricity Bill",
        language: "en",
        components: [
          {
            type: "heading",
            text: "Find Your Electricity Bill"
          },
          {
            type: "explainer",
            text: "Enter the consumer account number from your latest electricity bill or service receipt."
          },
          {
            type: "field",
            bind: "nonexistent-element",
            label: "Consumer account number",
            input: "text"
          },
          {
            type: "warning",
            text: "Fictional demo only. Lotus will not make a payment."
          }
        ]
      }
    };
  };

  await runContentScript(window);

  const host = window.document.getElementById(
    "lotus-extension-host"
  );

  assert.ok(host);

  const shadow = host.shadowRoot;
  assert.equal(
  shadow.querySelector("#plan-status").textContent.trim(),
  "Backend plan rejected. Using safe local guided view."
);

  assert.equal(requestCount, 1);

  assert.equal(
    shadow.querySelector("label[for='consumer-number']")
      .textContent.trim(),
    "Consumer Account Number"
  );

  assert.equal(
    shadow.querySelector("#consumer-number")
      .dataset.lotusBind,
    undefined
  );

  window.happyDOM.abort();
});
test("preserves user input while waiting for the backend", async () => {
  const window = createPage();

  let resolveBackend;

  window.chrome.runtime.sendMessage = (message) => {
    const target = message.snapshot.elements.find(
      element =>
        element.name === "Consumer Account Number" &&
        element.role === "text-input"
    );

    assert.ok(target);

    return new Promise(resolve => {
      resolveBackend = () => resolve({
        ok: true,
        plan: {
          screen_id: "lotus-electricity-bill-lookup",
          title: "Find Your Electricity Bill",
          language: "en",
          components: [
            {
              type: "heading",
              text: "Find Your Electricity Bill"
            },
            {
              type: "explainer",
              text: "Enter the consumer account number from your latest electricity bill or service receipt."
            },
            {
              type: "field",
              bind: target.id,
              label: "Consumer account number",
              input: "text"
            },
            {
              type: "warning",
              text: "Fictional demo only. Lotus will not make a payment."
            }
          ]
        }
      });
    });
  };

  await runContentScript(window);

  const host = window.document.getElementById(
    "lotus-extension-host"
  );

  assert.ok(host);

  const shadow = host.shadowRoot;

  assert.match(
    shadow.querySelector("#plan-status").textContent,
    /Connecting to backend/
  );

  const input = shadow.querySelector("#consumer-number");
  const section = shadow.querySelector("#section-code");

  input.value = "FICT-00123";
  section.value = "204";
  input.focus();

  resolveBackend();

  await new Promise(resolve => setImmediate(resolve));

  assert.equal(input.value, "FICT-00123");
  assert.equal(section.value, "204");

  assert.equal(
    shadow.querySelector("#consumer-number"),
    input
  );

  assert.equal(shadow.activeElement, input);

  assert.match(
    shadow.querySelector("#plan-status").textContent,
    /Backend connected/
  );

  window.happyDOM.abort();
});
test("ignores delayed backend responses after Lotus is stopped", async () => {
  const window = createPage();

  let resolveBackend;

  window.chrome.runtime.sendMessage = () => {
    return new Promise(resolve => {
      resolveBackend = resolve;
    });
  };

  await runContentScript(window);

  const host = window.document.getElementById(
    "lotus-extension-host"
  );

  assert.ok(host);

  const shadow = host.shadowRoot;

  assert.match(
    shadow.querySelector("#plan-status").textContent,
    /Connecting to backend/
  );

  shadow.querySelector("#stop").click();

  assert.equal(
    window.document.getElementById("lotus-extension-host"),
    null
  );

  assert.equal(window.document.body.inert, false);

  resolveBackend({
    ok: false,
    error: "Delayed backend response"
  });

  await new Promise(resolve => setImmediate(resolve));

  assert.equal(
    window.document.getElementById("lotus-extension-host"),
    null
  );

  assert.equal(window.document.body.inert, false);

  assert.equal(
    window.document.body.hasAttribute("aria-hidden"),
    false
  );

  assert.match(
    shadow.querySelector("#plan-status").textContent,
    /Connecting to backend/
  );

  window.happyDOM.abort();
});
test("old backend response cannot update a reopened overlay", async () => {
  const window = createPage();
  const pendingRequests = [];

  window.chrome.runtime.sendMessage = () => {
    return new Promise(resolve => {
      pendingRequests.push(resolve);
    });
  };

  await runContentScript(window);

  const firstHost = window.document.getElementById(
    "lotus-extension-host"
  );

  firstHost.shadowRoot.querySelector("#stop").click();

  await runContentScript(window);

  const secondHost = window.document.getElementById(
    "lotus-extension-host"
  );

  assert.ok(secondHost);
  assert.notEqual(firstHost, secondHost);
  assert.equal(pendingRequests.length, 2);

  pendingRequests[0]({
    ok: false,
    error: "Old request"
  });

  await new Promise(resolve => setImmediate(resolve));

  assert.match(
    secondHost.shadowRoot.querySelector("#plan-status").textContent,
    /Connecting to backend/
  );

  pendingRequests[1]({
    ok: false,
    error: "Current request"
  });

  await new Promise(resolve => setImmediate(resolve));

  assert.match(
    secondHost.shadowRoot.querySelector("#plan-status").textContent,
    /Backend unavailable/
  );

  assert.equal(window.document.body.inert, true);

  secondHost.shadowRoot.querySelector("#stop").click();

  window.happyDOM.abort();
});