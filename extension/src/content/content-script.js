import { sanitizeSnapshot } from "../shared/sanitizer.ts";
import { OVERLAY_STYLES, RESTORE_BUTTON_STYLES } from "./overlay-styles.js";
import {
  renderElectricityLookupScreen,
  renderUnsupportedPageScreen,
  createRestoreButton
} from "./overlay-components.js";
(() => {
  function isVisible(element) {
  if (!element || !element.isConnected) {
    return false;
  }

  if (element.getClientRects().length === 0) {
    return false;
  }

  const style = window.getComputedStyle(element);

  if (
    style.visibility === "hidden" ||
    style.visibility === "collapse"
  ) {
    return false;
  }

  let current = element;

  while (current) {
    const currentStyle = window.getComputedStyle(current);

    if (
      current.hidden ||
      currentStyle.display === "none" ||
      Number(currentStyle.opacity) === 0 ||
      current.getAttribute("aria-hidden") === "true"
    ) {
      return false;
    }

    current = current.parentElement;
  }

  return true;
}
function getElementRole(element) {
  const tag = element.tagName.toLowerCase();

  if (/^h[1-6]$/.test(tag)) {
    return "heading";
  }

  if (tag === "button") {
    return "button";
  }

  if (tag === "a" && element.hasAttribute("href")) {
    return "link";
  }

  if (tag === "select") {
    return "select";
  }

  if (tag === "table") {
    return "table";
  }

  if (tag === "textarea") {
    return "text-input";
  }

  if (tag === "input") {
    const type = element.type;

    if (type === "hidden") {
      return null;
    }

    if (type === "checkbox") {
      return "checkbox";
    }

    if (type === "radio") {
      return "radio";
    }

    if (["submit", "button", "reset"].includes(type)) {
      return "button";
    }

    if (["text", "number", "email", "tel",
         "search", "url", "password"].includes(type)) {
      return "text-input";
    }
  }

  return null;
}
function getAccessibleName(element) {
  const normalize = text =>
    (text || "").replace(/\s+/g, " ").trim();

  const labelledBy = element.getAttribute("aria-labelledby");

  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map(id => document.getElementById(id)?.textContent || "")
      .join(" ");

    if (normalize(text)) {
      return normalize(text);
    }
  }

  const ariaLabel = element.getAttribute("aria-label");

  if (normalize(ariaLabel)) {
    return normalize(ariaLabel);
  }

  if (element.labels?.length) {
    return normalize(
      Array.from(element.labels)
        .map(label => label.textContent)
        .join(" ")
    );
  }

  const tag = element.tagName.toLowerCase();

  if (["input", "textarea", "select"].includes(tag)) {
    return normalize(
      element.getAttribute("placeholder") ||
      element.getAttribute("title") ||
      element.getAttribute("name")
    );
  }

  return normalize(
    element.textContent ||
    element.getAttribute("title")
  );
 }
let nextElementId = 1;
const elementIds = new WeakMap();

function getElementId(element) {
  if (elementIds.has(element)) {
    return elementIds.get(element);
  }

  const id = `e${nextElementId++}`;

  elementIds.set(element, id);
  element.setAttribute("data-lotus-id", id);

  return id;
}
function getContext(element) {
  let container = element.closest(
    "section, form, article, main, fieldset"
  );

  while (container) {
    const headings = container.querySelectorAll(
      "h1, h2, h3, h4, h5, h6, legend"
    );

    const heading = Array.from(headings)
      .filter(item =>
        item !== element &&
        isVisible(item) &&
        (item.compareDocumentPosition(element) &
          Node.DOCUMENT_POSITION_FOLLOWING)
      )
      .pop();

    if (heading) {
      return heading.textContent
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 150);
    }

    container = container.parentElement?.closest(
      "section, form, article, main, fieldset"
    );
  }

  return "";
}
function collectSnapshot() {
  const selector = [
    "h1", "h2", "h3", "h4", "h5", "h6",
    "button",
    "a[href]",
    "input",
    "textarea",
    "select",
    "table"
  ].join(",");

  const elements = [];

  document.querySelectorAll(selector).forEach(element => {
    if (element.closest("#lotus-extension-host")) {
      return;
    }

    if (!isVisible(element)) {
      return;
    }

    const role = getElementRole(element);

    if (!role) {
      return;
    }

    const item = {
      id: getElementId(element),
      role: role,
      name: getAccessibleName(element),
      visible: true,
      context: getContext(element)
    };

    if (element.tagName === "INPUT") {
      item.type = element.type;
    }

    if (role === "select") {
      item.options = Array.from(element.options)
        .map(option => option.textContent.trim());
    }

    elements.push(item);
  });

  const textBlocks = Array.from(
    document.querySelectorAll("p, h1, h2, h3, h4, h5, h6")
  )
    .filter(element => isVisible(element))
    .map(element =>
      element.textContent.replace(/\s+/g, " ").trim()
    )
    .filter(Boolean);

  return {
    url: "",
    title: document.title,
    elements: elements,
    text_blocks: textBlocks
 };
}
  const hostId = "lotus-extension-host";
  const restoreButtonId = "lotus-restore-button";
  const restoreStyleId = "lotus-restore-style";
  const existing = document.getElementById(hostId);

  if (existing) {
    existing.__lotusClose?.();
    return;
  }
  const approvedText = new Set([
  "City Electricity Services — Demo Portal",

  "Monthly Energy Consumption and Dues",
  "Enter Service Connection Particulars",
  "Illustrative Current Charges",

  "Section / Subdivision Code",
  "Consumer Account Number",
  "Registered Mobile Number",
  "Fetch Bill Details",

  "text",

  "Consumer Services Portal > Online Bill Enquiry and Payment",

  "Please ensure that the consumer account particulars entered below correspond to the registered service connection. Payments are subject to applicable transaction levies.",

  "Demo portal only. The amounts and account fields are fictional. This page does not process payments."
]);
const rawSnapshot = collectSnapshot();
const snapshot = sanitizeSnapshot(rawSnapshot, approvedText);

  function isTrustedDemoPortal(sanitizedSnapshot) {
    const protocol = window.location.protocol;
    let pathname = "";
    try {
      pathname = decodeURIComponent(window.location.pathname);
    } catch {
      return false;
    }

    const isLocalFileDemo =
      protocol === "file:" && pathname.endsWith("/demo-portal/index.html");

    const isLocalServerDemo =
      (protocol === "http:" || protocol === "https:") &&
      ["127.0.0.1", "localhost", "[::1]"].includes(window.location.hostname) &&
      (pathname === "/" ||
        pathname.endsWith("/index.html") ||
        pathname.endsWith("/demo-portal/") ||
        pathname.endsWith("/demo-portal/index.html"));

    if (!isLocalFileDemo && !isLocalServerDemo) {
      return false;
    }

    return (
      sanitizedSnapshot.title === "City Electricity Services — Demo Portal" &&
      sanitizedSnapshot.text_blocks.includes(
        "Demo portal only. The amounts and account fields are fictional. This page does not process payments."
      ) &&
      sanitizedSnapshot.elements.some(
        el => el.role === "text-input" && el.name === "Consumer Account Number"
      )
    );
  }

  function createPageInertManager(hostEl, excludedIds) {
    const savedStates = [];

    const apply = () => {
      if (savedStates.length > 0) {
        return;
      }
      for (const child of Array.from(document.documentElement.children)) {
        if (
          child === hostEl ||
          child.tagName === "HEAD" ||
          excludedIds.has(child.id)
        ) {
          continue;
        }
        savedStates.push({
          el: child,
          hadInert: Boolean(child.inert),
          prevAriaHidden: child.getAttribute("aria-hidden")
        });
        child.inert = true;
        child.setAttribute("aria-hidden", "true");
      }
    };

    const restore = () => {
      while (savedStates.length > 0) {
        const { el, hadInert, prevAriaHidden } = savedStates.pop();
        if (!el.isConnected) {
          continue;
        }
        el.inert = hadInert;
        if (!hadInert) {
          el.removeAttribute("inert");
        }
        if (prevAriaHidden === null) {
          el.removeAttribute("aria-hidden");
        } else {
          el.setAttribute("aria-hidden", prevAriaHidden);
        }
      }
    };

    return { apply, restore };
  }

  const previousActiveElement =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;

  const body = document.body;
  const previousBodyInert = body?.inert ?? false;
  const previousAriaHidden = body?.getAttribute("aria-hidden");
  const previousOverflow = document.documentElement.style.overflow;
  let restoreButton;

  const host = document.createElement("div");
  host.id = hostId;
  host.style.cssText =
    "position:fixed;inset:0;z-index:2147483647;";

  const shadow = host.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = `
    :host { all: initial; }

    * { box-sizing: border-box; }

    .screen {
      min-height: 100vh;
      overflow-y: auto;
      padding: 32px 18px;
      background: #101d2b;
      color: #172b3a;
      font: 15px/1.5 system-ui, sans-serif;
    }

    .topbar {
      max-width: 900px;
      margin: 0 auto 35px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      color: white;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 23px;
      font-weight: 800;
      letter-spacing: 1px;
    }

    .logo {
      width: 42px;
      height: 42px;
      display: grid;
      place-items: center;
      border-radius: 14px;
      background: #21c6ad;
      color: #102b35;
      font-size: 23px;
    }

    .status {
      color: #8ee7d7;
      font-size: 12px;
      border: 1px solid #315b60;
      border-radius: 30px;
      padding: 7px 13px;
    }

    .card {
      max-width: 560px;
      margin: 0 auto;
      padding: 35px;
      background: white;
      border-radius: 22px;
      box-shadow: 0 24px 80px #0005;
    }

    .eyebrow {
      color: #159c8d;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 2px;
      text-transform: uppercase;
    }

    h1 {
      margin: 10px 0;
      font-size: 30px;
      line-height: 1.2;
      color: #142b3c;
    }

    .intro {
      color: #657786;
      margin-bottom: 27px;
    }

    .step {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 25px;
      color: #71818e;
      font-size: 12px;
    }

    .step span {
      width: 25px;
      height: 25px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      background: #d9f6f0;
      color: #087f70;
      font-weight: 800;
    }

    label {
      display: block;
      margin: 18px 0 7px;
      font-weight: 700;
      color: #233b4b;
    }

    input {
      width: 100%;
      padding: 14px;
      border: 1px solid #d8e1e8;
      border-radius: 10px;
      background: #f9fbfc;
      color: #172b3a;
      font: inherit;
      outline: none;
    }

    input:focus {
      border-color: #16ad9b;
      box-shadow: 0 0 0 3px #16ad9b20;
    }

    .hint {
      margin-top: 6px;
      color: #83919b;
      font-size: 12px;
    }

    .primary {
      width: 100%;
      margin-top: 25px;
      padding: 15px;
      border: 0;
      border-radius: 11px;
      background: #13aa98;
      color: white;
      font: inherit;
      font-weight: 800;
      cursor: pointer;
    }

    .primary:hover { background: #078d7e; }
    .primary:disabled { opacity: .6; cursor: wait; }

    .message {
      min-height: 24px;
      margin-top: 14px;
      font-size: 13px;
      color: #087f70;
    }

    .footer {
      max-width: 560px;
      margin: 22px auto;
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }

    .footer button {
      border: 0;
      background: transparent;
      color: white;
      padding: 10px;
      cursor: pointer;
      font: inherit;
      font-size: 13px;
    }

    #stop { color: #ffaaa8; }

    button:focus-visible {
      outline: 3px solid #f3bd55;
      outline-offset: 3px;
    }

    @media(max-width: 520px) {
      .card { padding: 23px; }
      h1 { font-size: 25px; }
      .screen { padding: 20px 12px; }
    }
  `;

  const screen = document.createElement("main");
  screen.className = "screen";
  screen.setAttribute("aria-label", "Lotus electricity bill assistant");

  screen.innerHTML = `
    <header class="topbar">
      <div class="brand">
        <div class="logo" aria-hidden="true">✿</div>
        LOTUS
      </div>
      <div class="status">● ASSISTANT ACTIVE</div>
    </header>

    <section class="card">
      <div class="eyebrow">Simple. Clear. Accessible.</div>

      <h1>Let's find your electricity bill.</h1>

      <p class="intro">
        Enter your account details below.
        Lotus will help you through the next step.
      </p>

      <div class="step">
        <span>1</span> ACCOUNT DETAILS
        <span>2</span> BILL PROCESS
      </div>

      <form id="lookup-form" novalidate>
        <label for="consumer-account">Consumer Account Number</label>
        <input
          id="consumer-account"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          placeholder="Enter account number"
          aria-describedby="consumer-hint"
        />
        <div class="hint" id="consumer-hint">
          Enter the number shown on your electricity bill.
        </div>

        <label for="section">Section / Subdivision Code</label>
        <input
          id="section"
          type="text"
          autocomplete="off"
          placeholder="Enter section code"
        />

        <button class="primary" id="continue" type="submit">
          Continue →
        </button>

        <div
          class="message"
          <div
  class="message"
  id="account-error"
  role="alert"
  aria-live="assertive"
  hidden
></div>

<div
  class="message"
  id="lookup-status"
  role="status"
  aria-live="polite"
  hidden
></div>
      </form>
    </section>

    <footer class="footer">
      <button id="original">↗ Show Original Page</button>
      <button id="stop">Stop Lotus ×</button>
    </footer>
  `;

  shadow.append(style, screen);
  document.documentElement.append(host);

  const input = shadow.getElementById("consumer-account");
  const form = shadow.getElementById("lookup-form");
  const error = shadow.getElementById("account-error");
  const status = shadow.getElementById("lookup-status");
  const continueButton = shadow.getElementById("continue");

  const restoreBodyState = () => {
    if (!body) return;
    body.inert = previousBodyInert;
    if (previousAriaHidden === null) body.removeAttribute("aria-hidden");
    else body.setAttribute("aria-hidden", previousAriaHidden);
    document.documentElement.style.overflow = previousOverflow;
  };

  const close = () => {
    restoreBodyState();
    restoreButton?.remove();
    host.remove();
  };
  host.__lotusClose = close;

  if (body) {
    body.inert = true;
    body.setAttribute("aria-hidden", "true");
  }
  document.documentElement.style.overflow = "hidden";
  input.focus();

  form.addEventListener("submit", event => {
    event.preventDefault();
    error.hidden = true;
    error.textContent = "";
    status.hidden = true;

    if (!input.value.trim()) {
      error.textContent = "Please enter your consumer account number to continue.";
      error.hidden = false;
      input.focus();
      return;
    }

    // The lookup/action pipeline belongs to the extension integration. Do not
    // transmit this value or pretend a page action has happened before it exists.
    status.textContent = "The Lotus page-action connection is not available yet. Show the original page to use the fictional portal lookup.";
    status.hidden = false;
  });

  shadow.getElementById("original").addEventListener("click", () => {
    restoreBodyState();
    host.style.display = "none";
    restoreButton = document.createElement("button");
    restoreButton.type = "button";
    restoreButton.textContent = "Return to Lotus";
    restoreButton.setAttribute("aria-label", "Return to Lotus simplified screen");
    restoreButton.style.cssText = "position:fixed;right:16px;top:16px;z-index:2147483647;min-height:48px;padding:12px 16px;font:700 16px system-ui;border:0;border-radius:8px;background:#155eef;color:white;cursor:pointer";
    restoreButton.addEventListener("click", () => {
      restoreButton.remove();
      restoreButton = undefined;
      host.style.display = "block";
      if (body) {
        body.inert = true;
        body.setAttribute("aria-hidden", "true");
      }
      document.documentElement.style.overflow = "hidden";
      input.focus();
    }, { once: true });
    document.documentElement.append(restoreButton);
    restoreButton.focus();
  });

  shadow.getElementById("stop").addEventListener("click", close);
  screen.addEventListener("keydown", event => {
    if (event.key === "Escape") close();
  });
})();
