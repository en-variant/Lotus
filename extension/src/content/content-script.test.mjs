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

function createPage(sendPlan = async () => ({
  ok: false,
  error: "The local Lotus plan service is unavailable."
}), pageUrl = "http://localhost/demo-portal") {
  const window = new Window({
    url: pageUrl,
    settings: {
      disableJavaScriptEvaluation: true,
      disableJavaScriptFileLoading: true
    }
  });

  window.document.write(portalHtml);
  window.document.close();
  const planMessages = [];
  window.chrome = {
    runtime: {
      sendMessage(message) {
        if (message.type === "LOTUS_AGENT_SESSION") return Promise.resolve({ ok: true, session: null });
        if (message.type === "LOTUS_AGENT_TURN") return sendPlan(message);
        planMessages.push(message);
        return sendPlan(message);
      }
    }
  };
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

  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.__lotusPlanMessages = planMessages;

  return window;
}

const flushPromises = async () => {
  await new Promise(resolve => setTimeout(resolve, 0));
  await Promise.resolve();
};

test("mounts an accessible bill lookup screen and isolates the page", () => {
  const window = createPage();
  window.eval(script);

  const host = window.document.getElementById("lotus-extension-host");
  const shadow = host.__lotusTestShadowRoot;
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

test("keyboard focus wraps inside the Lotus overlay in both directions", () => {
  const window = createPage();
  window.eval(script);
  const host = window.document.getElementById("lotus-extension-host");
  const shadow = host.__lotusTestShadowRoot;
  const focusable = Array.from(shadow.querySelectorAll(
    'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
  )).filter(element =>
    !element.hidden &&
    element.getClientRects().length > 0 &&
    window.getComputedStyle(element).visibility !== "hidden"
  );
  assert.ok(focusable.length > 1, "overlay should have multiple keyboard controls");
  const [first, last] = [focusable[0], focusable.at(-1)];

  last.focus();
  assert.equal(shadow.activeElement, last, "test harness should focus the selected control");
  const forwardTab = new window.KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
  last.dispatchEvent(forwardTab);
  assert.equal(forwardTab.defaultPrevented, true, `focus did not wrap from ${last.id || last.textContent}`);
  assert.equal(shadow.activeElement, first);

  first.focus();
  const backwardTab = new window.KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true });
  first.dispatchEvent(backwardTab);
  assert.equal(backwardTab.defaultPrevented, true);
  assert.equal(shadow.activeElement, last);
  window.happyDOM.abort();
});

test("rejects an empty account number with an inline accessible error", () => {
  const window = createPage();
  window.eval(script);
  const shadow = window.document.getElementById("lotus-extension-host").__lotusTestShadowRoot;
  const form = shadow.querySelector("#lookup-form");
  form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));

  const error = shadow.querySelector("#lookup-error");
  assert.equal(error.hidden, false);
  assert.equal(error.textContent, "Please enter your consumer account number to continue.");
  assert.equal(shadow.querySelector("#lookup-status").hidden, true);
  window.happyDOM.abort();
});

test("valid input stays local when the plan service is unavailable", async () => {
  const window = createPage();
  let fetchCalls = 0;
  window.fetch = async () => { fetchCalls++; throw new Error("unexpected network request"); };
  window.eval(script);
  const shadow = window.document.getElementById("lotus-extension-host").__lotusTestShadowRoot;
  const input = shadow.querySelector("#consumer-number");
  input.value = "FICT-00123";
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  shadow.querySelector("#lookup-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true })
  );

  const status = shadow.querySelector("#lookup-status");
  assert.equal(status.hidden, false);
  assert.match(status.textContent, /Your account number is ready. Bill lookup is not connected yet\./i);
  assert.doesNotMatch(status.textContent, /FICT-00123/);
  assert.equal(fetchCalls, 0);
  await flushPromises();
  assert.equal(window.__lotusPlanMessages.length, 1);
  assert.equal(window.__lotusPlanMessages[0].snapshot.url, "");
  assert.ok(window.__lotusPlanMessages[0].snapshot.elements.every(element => !("value" in element)));
  assert.doesNotMatch(JSON.stringify(window.__lotusPlanMessages), /FICT-00123/);
  window.happyDOM.abort();
});

test("renders the validated local ScreenPlan and confirms a fill before touching the portal", async () => {
  let sentSnapshot;
  const window = createPage(async message => {
    sentSnapshot = message.snapshot;
    const consumer = message.snapshot.elements.find(element =>
      element.role === "text-input" && element.name === "Consumer Account Number"
    );
    return {
      ok: true,
      plan: {
        screen_id: "lotus-electricity-bill-lookup",
        title: "Find Your Electricity Bill",
        language: "en",
        components: [
          { type: "heading", text: "Find Your Electricity Bill" },
          { type: "explainer", text: "Enter the number from your fictional bill." },
          { type: "field", bind: consumer.id, label: "Consumer Account Number", input: "text" },
          { type: "warning", text: "Fictional demo. No payment will be made." }
        ]
      }
    };
  });
  window.eval(script);
  await flushPromises();

  const host = window.document.getElementById("lotus-extension-host");
  const shadow = host.__lotusTestShadowRoot;
  assert.equal(shadow.querySelector("#lotus-plan-form") !== null, true);
  assert.equal(shadow.querySelector("#lotus-title").textContent, "Find Your Electricity Bill");
  assert.ok(sentSnapshot);
  assert.equal(sentSnapshot.url, "");
  assert.ok(sentSnapshot.elements.every(element => !("value" in element)));

  const pageInput = window.document.querySelector("#consumer-number");
  const plannedInput = shadow.querySelector("[id^='lotus-field-']");
  assert.ok(plannedInput);
  plannedInput.value = "000FICT123";
  plannedInput.dispatchEvent(new window.Event("input", { bubbles: true }));
  shadow.querySelector("#lotus-plan-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true })
  );

  const confirmation = shadow.querySelector("[role='alertdialog']");
  assert.equal(confirmation.hidden, false);
  assert.match(confirmation.textContent, /will not submit the form or make a payment/i);
  assert.doesNotMatch(confirmation.textContent, /000FICT123/);
  assert.equal(pageInput.value, "");

  shadow.querySelector("#lotus-confirm-fill").click();
  await new Promise(resolve => setTimeout(resolve, 130));
  assert.equal(pageInput.value, "000FICT123", shadow.querySelector("#lotus-plan-status").textContent);
  assert.match(shadow.querySelector("#lotus-plan-status").textContent, /form was not submitted/i);
  assert.equal(window.document.querySelector("#bill-summary").hidden, true);
  assert.equal(window.__lotusPlanMessages.length, 1);
  assert.doesNotMatch(JSON.stringify(window.__lotusPlanMessages), /000FICT123/);
  window.happyDOM.abort();
});

test("rejects a plan target absent from the snapshot and keeps the safe fallback", async () => {
  const window = createPage(async () => ({
    ok: true,
    plan: {
      screen_id: "bad-target",
      title: "Unexpected screen",
      language: "en",
      components: [{ type: "field", bind: "unknown-id", label: "Account", input: "text" }]
    }
  }));
  window.eval(script);
  await flushPromises();

  const shadow = window.document.getElementById("lotus-extension-host").__lotusTestShadowRoot;
  assert.equal(shadow.querySelector("#lookup-form") !== null, true);
  assert.match(shadow.querySelector("#lookup-status").textContent, /missing from this page/i);
  assert.equal(shadow.querySelector("#lotus-plan-form"), null);
  window.happyDOM.abort();
});

test("show original and return controls restore page state, then stop closes Lotus", () => {
  const window = createPage();
  window.eval(script);
  const host = window.document.getElementById("lotus-extension-host");
  const shadow = host.__lotusTestShadowRoot;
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

test("running the injected script a second time closes the existing overlay cleanly", () => {
  const window = createPage();
  window.eval(script);
  assert.equal(window.document.body.inert, true);
  window.eval(script);
  assert.equal(window.document.getElementById("lotus-extension-host"), null);
  assert.equal(window.document.body.inert, false);
  window.happyDOM.abort();
});

test("AI navigation proposal is shown for a same-origin link and waits for the user", async () => {
  const window = createPage(async message => {
    if (message.type !== "LOTUS_AGENT_TURN") return { ok: false };
    if (message.payload.phase === "assessment") {
      return {
        ok: true,
        kind: "tool_call",
        call: {
          call_id: "assessment-1",
          name: "report_assessment",
          arguments: {
            dimensions: { page_clarity: 24, task_fit: 23, target_reliability: 24, safe_assistability: 23 },
            evidence: ["The page has a results link"],
            concerns: []
          }
        }
      };
    }
    const link = message.payload.observation.elements.find(element => element.role === "link");
    return {
      ok: true,
      kind: "tool_call",
      call: {
        call_id: "navigation-1",
        name: "propose_navigation",
        arguments: { target: link.id, explanation: "The results page may help complete this task." }
      }
    };
  }, "https://shop.example/search");
  window.document.title = "Shop search";
  window.document.body.innerHTML = "<main><h1>Search</h1><a href='/results'>View results</a></main>";
  window.eval(script);
  const shadow = window.document.getElementById("lotus-extension-host").__lotusTestShadowRoot;
  assert.equal(shadow.querySelector("#lotus-resume-agent").hidden, true);
  assert.equal(window.getComputedStyle(shadow.querySelector("#lotus-resume-agent")).display, "none");
  shadow.querySelector("#lotus-agent-goal").value = "Find the requested item";
  shadow.querySelector("#lotus-agent-consent").click();
  shadow.querySelector("#lotus-agent-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true })
  );
  await new Promise(resolve => setTimeout(resolve, 30));
  await flushPromises();

  const proposal = shadow.querySelector("#lotus-navigation-proposal");
  assert.equal(proposal.hidden, false, shadow.querySelector("#lotus-agent-status").textContent);
  assert.match(proposal.textContent, /View results/);
  assert.match(proposal.textContent, /shop\.example/);
  assert.equal(window.location.pathname, "/search");
  assert.match(shadow.querySelector("#lotus-agent-status").textContent, /only after you choose Open this page/i);
  window.happyDOM.abort();
});

test("safe fill uses a Lotus-entered value, confirms before writing, and reassesses afterward", async () => {
  const phases = [];
  const sentObservations = [];
  let proposedFill = false;
  const window = createPage(async message => {
    if (message.type !== "LOTUS_AGENT_TURN") return { ok: false };
    phases.push(message.payload.phase);
    sentObservations.push(message.payload.observation);
    if (message.payload.phase === "assessment") {
      return {
        ok: true,
        kind: "tool_call",
        call: {
          call_id: `assessment-${phases.length}`,
          name: "report_assessment",
          arguments: {
            dimensions: { page_clarity: 24, task_fit: 23, target_reliability: 24, safe_assistability: 23 },
            evidence: ["The page has a product search field"],
            concerns: []
          }
        }
      };
    }
    if (message.payload.phase === "guided-assistance" && !proposedFill) {
      proposedFill = true;
      const target = message.payload.observation.elements.find(element => element.handling === "safe-to-fill-candidate");
      return {
        ok: true,
        kind: "tool_call",
        call: {
          call_id: `fill-${phases.length}`,
          name: "propose_fill",
          arguments: { target: target.id, explanation: "Enter the product you want to find." }
        }
      };
    }
    return {
      ok: true,
      kind: "tool_call",
      call: {
        call_id: `finish-${phases.length}`,
        name: "finish_turn",
        arguments: { message: "Review complete." }
      }
    };
  }, "https://shop.example/search");
  window.document.title = "Shop search";
  window.document.body.innerHTML = "<main><h1>Search</h1><label for='product-search'>Search products</label><input id='product-search' type='search'></main>";
  window.eval(script);
  const shadow = window.document.getElementById("lotus-extension-host").__lotusTestShadowRoot;
  shadow.querySelector("#lotus-agent-goal").value = "Find a blue backpack";
  shadow.querySelector("#lotus-agent-consent").click();
  shadow.querySelector("#lotus-agent-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true })
  );
  await new Promise(resolve => setTimeout(resolve, 30));
  await flushPromises();

  const lotusValue = shadow.querySelector("#lotus-safe-value-1");
  assert.ok(lotusValue);
  lotusValue.value = "blue backpack";
  shadow.querySelector("#lotus-safe-fields-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true })
  );
  assert.equal(window.document.querySelector("#product-search").value, "");
  shadow.querySelector("#lotus-no-personal-data-check").click();
  shadow.querySelector("#lotus-confirm-safe-fills").click();
  await new Promise(resolve => setTimeout(resolve, 1200));
  await flushPromises();

  assert.equal(window.document.querySelector("#product-search").value, "blue backpack");
  assert.equal(phases.filter(phase => phase === "assessment").length, 2);
  assert.ok(sentObservations.every(observation =>
    !JSON.stringify(observation).includes("blue backpack")
  ));
  window.happyDOM.abort();
});

test("safe fill stops when the target becomes sensitive after assessment", async () => {
  let proposedFill = false;
  const window = createPage(async message => {
    if (message.type !== "LOTUS_AGENT_TURN") return { ok: false };
    if (message.payload.phase === "assessment") {
      return {
        ok: true,
        kind: "tool_call",
        call: {
          call_id: "stale-assessment",
          name: "report_assessment",
          arguments: {
            dimensions: { page_clarity: 24, task_fit: 23, target_reliability: 24, safe_assistability: 23 },
            evidence: ["The page has a product search field"],
            concerns: []
          }
        }
      };
    }
    if (message.payload.phase === "guided-assistance" && !proposedFill) {
      proposedFill = true;
      const target = message.payload.observation.elements.find(element => element.handling === "safe-to-fill-candidate");
      return {
        ok: true,
        kind: "tool_call",
        call: {
          call_id: "stale-fill",
          name: "propose_fill",
          arguments: { target: target.id, explanation: "Search for the item." }
        }
      };
    }
    return { ok: true, kind: "message", message: "Done." };
  }, "https://shop.example/search");
  window.document.title = "Shop search";
  window.document.body.innerHTML = "<main><h1>Search</h1><label for='product-search'>Search products</label><input id='product-search' type='search'></main>";
  window.eval(script);
  const shadow = window.document.getElementById("lotus-extension-host").__lotusTestShadowRoot;
  shadow.querySelector("#lotus-agent-goal").value = "Find a blue backpack";
  shadow.querySelector("#lotus-agent-consent").click();
  shadow.querySelector("#lotus-agent-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true })
  );
  await new Promise(resolve => setTimeout(resolve, 30));
  await flushPromises();

  shadow.querySelector("#lotus-safe-value-1").value = "blue backpack";
  shadow.querySelector("#lotus-safe-fields-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true })
  );
  shadow.querySelector("#lotus-no-personal-data-check").click();
  const pageInput = window.document.querySelector("#product-search");
  pageInput.type = "password";
  shadow.querySelector("#lotus-confirm-safe-fills").click();
  await flushPromises();

  assert.equal(pageInput.value, "");
  assert.match(shadow.querySelector("#lotus-safe-fill-status").textContent, /page changed after assessment/i);
  window.happyDOM.abort();
});

test("active task observes and reassesses a same-origin SPA route change", async () => {
  const phases = [];
  const window = createPage(async message => {
    if (message.type !== "LOTUS_AGENT_TURN") return { ok: false };
    phases.push(message.payload.phase);
    if (message.payload.phase === "assessment") {
      return {
        ok: true,
        kind: "tool_call",
        call: {
          call_id: `assessment-${phases.length}`,
          name: "report_assessment",
          arguments: {
            dimensions: { page_clarity: 24, task_fit: 23, target_reliability: 24, safe_assistability: 23 },
            evidence: ["The page supports the task"],
            concerns: []
          }
        }
      };
    }
    return {
      ok: true,
      kind: "tool_call",
      call: {
        call_id: `finish-${phases.length}`,
        name: "finish_turn",
        arguments: { message: "No further action is needed on this page." }
      }
    };
  }, "https://shop.example/search");
  window.document.title = "Shop search";
  window.document.body.innerHTML = "<main><h1>Search</h1><p>Product results</p></main>";
  window.eval(script);
  const shadow = window.document.getElementById("lotus-extension-host").__lotusTestShadowRoot;
  shadow.querySelector("#lotus-agent-goal").value = "Find the requested item";
  shadow.querySelector("#lotus-agent-consent").click();
  shadow.querySelector("#lotus-agent-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true })
  );
  await new Promise(resolve => setTimeout(resolve, 30));
  await flushPromises();
  assert.equal(phases.filter(phase => phase === "assessment").length, 1);

  window.history.pushState({}, "", "/results");
  await new Promise(resolve => setTimeout(resolve, 1450));
  await flushPromises();
  assert.equal(phases.filter(phase => phase === "assessment").length, 2);
  window.happyDOM.abort();
});

test("active task reassesses when meaningful page text changes without a route change", async () => {
  const pageTitles = [];
  const disabledStates = [];
  const window = createPage(async message => {
    if (message.type !== "LOTUS_AGENT_TURN") return { ok: false };
    if (message.payload.phase === "assessment") {
      pageTitles.push(message.payload.observation.text_blocks.join(" "));
      disabledStates.push(message.payload.observation.elements.find(element => element.role === "button")?.disabled);
    }
    if (message.payload.phase === "assessment") {
      return {
        ok: true,
        kind: "tool_call",
        call: {
          call_id: `assessment-${pageTitles.length}`,
          name: "report_assessment",
          arguments: {
            dimensions: { page_clarity: 24, task_fit: 23, target_reliability: 24, safe_assistability: 23 },
            evidence: ["Page text is available"],
            concerns: []
          }
        }
      };
    }
    return {
      ok: true,
      kind: "tool_call",
      call: {
        call_id: `finish-${pageTitles.length}`,
        name: "finish_turn",
        arguments: { message: "Page review complete." }
      }
    };
  }, "https://shop.example/search");
  window.document.title = "Shop search";
  window.document.body.innerHTML = "<main><h1>Search</h1><p id='dynamic-results'>Loading results</p><button disabled>Continue</button></main>";
  window.eval(script);
  const shadow = window.document.getElementById("lotus-extension-host").__lotusTestShadowRoot;
  shadow.querySelector("#lotus-agent-goal").value = "Find the requested item";
  shadow.querySelector("#lotus-agent-consent").click();
  shadow.querySelector("#lotus-agent-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true })
  );
  await new Promise(resolve => setTimeout(resolve, 30));
  await flushPromises();
  assert.equal(pageTitles.length, 1);
  assert.match(pageTitles[0], /Loading results/);

  window.document.querySelector("#dynamic-results").textContent = "Three products are available";
  await new Promise(resolve => setTimeout(resolve, 850));
  await flushPromises();
  assert.equal(pageTitles.length, 2);
  assert.match(pageTitles[1], /Three products are available/);

  window.document.querySelector("button").disabled = false;
  await new Promise(resolve => setTimeout(resolve, 850));
  await flushPromises();
  assert.equal(pageTitles.length, 3);
  assert.deepEqual(disabledStates, [true, true, false]);

  const replacementBody = window.document.createElement("body");
  replacementBody.innerHTML = "<main><h1>Updated results</h1><p>Five products are available</p></main>";
  window.document.documentElement.replaceChild(replacementBody, window.document.body);
  await new Promise(resolve => setTimeout(resolve, 850));
  await flushPromises();
  assert.equal(pageTitles.length, 4);
  assert.match(pageTitles[3], /Five products are available/);
  assert.equal(replacementBody.inert, true);
  window.happyDOM.abort();
});
