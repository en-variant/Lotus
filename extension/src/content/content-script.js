import { sanitizeSnapshot } from "../shared/sanitizer.ts";
import { validateAction } from "../shared/safety.ts";
import {
  assessFields,
  assessField,
  detectPageHardStops,
  containsObviousPersonalValue
} from "../shared/field-policy.ts";
import { evaluateSuitability } from "../shared/agent-policy.ts";
import { createBrowserObservation } from "../shared/agent-observation.js";
import { OVERLAY_STYLES, RESTORE_BUTTON_STYLES } from "./overlay-styles.js";
import {
  createButton,
  createBanner,
  createHeading,
  renderScreenPlanComponents,
  renderElectricityLookupScreen,
  renderReadOnlyPagePreview,
  createRestoreButton,
  setBannerState,
  setButtonLoading,
  validateConsumerAccountNumber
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
function isVisibleForAction(element) {
  if (!element || !element.isConnected || element.getClientRects().length === 0) {
    return false;
  }

  let current = element;
  while (current) {
    const style = window.getComputedStyle(current);
    const lotusTemporarilyHidBody = current === document.body && current.inert;
    if (
      current.hidden ||
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.visibility === "collapse" ||
      Number(style.opacity) === 0 ||
      (current.getAttribute("aria-hidden") === "true" && !lotusTemporarilyHidBody)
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
  const uniqueLabels = [...new Set(
    Array.from(element.labels)
  )];

  return normalize(
    uniqueLabels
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

    if ("disabled" in element) {
      item.disabled = Boolean(element.disabled || element.getAttribute("aria-disabled") === "true");
    }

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
    document.querySelectorAll("p, h1, h2, h3, h4, h5, h6, li, dt, dd, th, td, blockquote, [role='alert'], [role='status']")
  )
    .slice(0, 100)
    .filter(element => isVisible(element))
    .map(element =>
      element.textContent.replace(/\s+/g, " ").trim().slice(0, 500)
    )
    .filter(Boolean);

  return {
    url: "",
    title: document.title,
    elements: elements,
    text_blocks: textBlocks
 };
}

function collectSnapshotWithPageRestored(inertManager) {
  inertManager.restore();
  try {
    return collectSnapshot();
  } finally {
    inertManager.apply();
  }
}

function pageStructureSignature(snapshot) {
  return JSON.stringify({
    title: snapshot.title,
    elements: snapshot.elements.map(element => [
      element.id, element.role, element.name, element.type || "", element.visible,
      element.disabled ?? false, element.context || ""
    ]),
    text_blocks: snapshot.text_blocks
  });
}
  const hostId = "lotus-extension-host";
  const restoreButtonId = "lotus-restore-button";
  const restoreStyleId = "lotus-restore-style";
  const existing = document.getElementById(hostId);
  if (existing) {
    if (typeof existing._lotusCleanup === "function") {
      existing._lotusCleanup();
    } else {
      existing.remove();
      document.getElementById(restoreButtonId)?.remove();
      document.getElementById(restoreStyleId)?.remove();
    }
    return;
  }
  const approvedText = new Set([
  "City Electricity Services — Demo Portal",

  "Monthly Energy Consumption and Dues",
  "Enter Service Connection Particulars",
  "Illustrative Current Charges",

  "Section / Subdivision Code",
  "Consumer Account Number",
  "Registered Mobile Number (optional)",
  "Fetch Bill Details",
  "Start another lookup",

  "text",

  "Consumer Services Portal > Online Bill Enquiry and Payment",

  "Please ensure the consumer account particulars match the registered service connection. This is a fictional demo portal. No payment is collected or submitted.",

  "This portal is for the Lotus demo only. Do not enter real account or personal information. It does not connect to an electricity provider or process payments.",

  "Demo only: these values are fictional. Lotus does not submit a payment."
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
    protocol === "file:" &&
    pathname.endsWith("/demo-portal/index.html");

  const isLocalServerDemo =
    (protocol === "http:" || protocol === "https:") &&
    ["127.0.0.1", "localhost", "[::1]"].includes(
      window.location.hostname
    ) &&
    (
      pathname === "/" ||
      pathname === "/demo-portal" ||
      pathname.endsWith("/index.html") ||
      pathname.endsWith("/demo-portal/") ||
      pathname.endsWith("/demo-portal/index.html")
    );

  if (!isLocalFileDemo && !isLocalServerDemo) {
    return false;
  }

  return (
    sanitizedSnapshot.title ===
      "City Electricity Services — Demo Portal" &&

    sanitizedSnapshot.text_blocks.includes(
      "This portal is for the Lotus demo only. Do not enter real account or personal information. It does not connect to an electricity provider or process payments."
    ) &&

    sanitizedSnapshot.elements.some(
      el =>
        el.role === "text-input" &&
        el.name === "Consumer Account Number" &&
        el.visible === true
    )
  );
}

const PLAN_MESSAGE = "LOTUS_REQUEST_LOCAL_PLAN";

function requestPlanFromWorker(pageSnapshot) {
  if (!globalThis.chrome?.runtime?.sendMessage) {
    return Promise.resolve({
      ok: false,
      error: "The Lotus extension service worker is unavailable."
    });
  }

  return chrome.runtime.sendMessage({
    type: PLAN_MESSAGE,
    snapshot: pageSnapshot
  }).catch(() => ({
    ok: false,
    error: "The local Lotus plan service is unavailable."
  }));
}

function requestAgentTurnFromWorker(payload) {
  if (!globalThis.chrome?.runtime?.sendMessage) {
    return Promise.resolve({ ok: false, error: "The Lotus extension service worker is unavailable." });
  }
  return chrome.runtime.sendMessage({
    type: "LOTUS_AGENT_TURN",
    payload
  }).catch(() => ({ ok: false, error: "The Lotus AI service is unavailable." }));
}

function requestAgentSessionFromWorker(action, goal) {
  if (!globalThis.chrome?.runtime?.sendMessage) return Promise.resolve({ ok: false });
  return chrome.runtime.sendMessage({
    type: "LOTUS_AGENT_SESSION",
    action,
    ...(typeof goal === "string" ? { goal } : {})
  }).catch(() => ({ ok: false }));
}

const isPlainObject = value =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function validateServerPlan(plan, pageSnapshot) {
  if (
    !isPlainObject(plan) ||
    typeof plan.screen_id !== "string" ||
    typeof plan.title !== "string" ||
    !plan.title.trim() ||
    plan.title.length > 120 ||
    typeof plan.language !== "string" ||
    !Array.isArray(plan.components) ||
    plan.components.length === 0 ||
    plan.components.length > 30
  ) {
    return { ok: false, error: "The plan response has an invalid screen shape." };
  }

  const fields = [];
  const validText = value => typeof value === "string" && value.length <= 1000;
  for (const component of plan.components) {
    if (!isPlainObject(component) || typeof component.type !== "string") {
      return { ok: false, error: "The plan contains an invalid component." };
    }

    if (["heading", "explainer", "warning"].includes(component.type)) {
      if (!validText(component.text)) {
        return { ok: false, error: "The plan contains invalid screen text." };
      }
      continue;
    }

    if (component.type === "field") {
      if (
        typeof component.bind !== "string" ||
        !/^[A-Za-z0-9_-]{1,64}$/.test(component.bind) ||
        !validText(component.label) ||
        component.input !== "text"
      ) {
        return { ok: false, error: "The plan contains an invalid field." };
      }
      const matches = pageSnapshot.elements.filter(element =>
        element.id === component.bind &&
        element.visible &&
        element.role === "text-input" &&
        element.name === "Consumer Account Number"
      );
      if (matches.length !== 1) {
        return {
          ok: false,
          error: "The plan refers to a field that is missing from this page. Show the original page instead."
        };
      }
      fields.push({ component, target: matches[0] });
      continue;
    }

    if (component.type === "summary") {
      if (!validText(component.label) || !validText(component.value)) {
        return { ok: false, error: "The plan contains an invalid summary." };
      }
      continue;
    }

    if (component.type === "fee_table") {
      if (!Array.isArray(component.rows) || component.rows.length > 30 ||
          component.rows.some(row => !isPlainObject(row) ||
            !validText(row.label) || !validText(row.amount) || !validText(row.explain))) {
        return { ok: false, error: "The plan contains an invalid fee table." };
      }
      continue;
    }

    if (component.type === "button") {
      const action = component.action;
      if (!isPlainObject(action) || typeof action.target !== "string" ||
          !pageSnapshot.elements.some(element =>
            element.id === action.target && element.visible)) {
        return { ok: false, error: "The plan button refers to an unknown page element." };
      }
      if (!validText(component.label)) {
        return { ok: false, error: "The plan contains an invalid button label." };
      }
      continue;
    }

    // Day 1 only executes one consumer-number fill. Other writable controls
    // remain unsupported until their action validation and executor are added.
    return { ok: false, error: "The plan contains an unsupported component." };
  }

  if (fields.length !== 1) {
    return { ok: false, error: "The Day 1 plan must bind exactly one consumer-number field." };
  }
  return { ok: true, target: fields[0].target, field: fields[0].component };
}

function waitForDomQuiet(root, quietMs = 100, maxMs = 1200) {
  return new Promise(resolve => {
    let quietTimer;
    const finish = () => {
      observer.disconnect();
      clearTimeout(quietTimer);
      clearTimeout(maxTimer);
      resolve();
    };
    const observer = new MutationObserver(() => {
      clearTimeout(quietTimer);
      quietTimer = setTimeout(finish, quietMs);
    });
    observer.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
    quietTimer = setTimeout(finish, quietMs);
    const maxTimer = setTimeout(finish, maxMs);
  });
}

function executeConsumerNumberFill(targetId, expectedName, value, pageSnapshot, inertManager) {
  const denied = message => ({ ok: false, message });
  const target = pageSnapshot.elements.find(element => element.id === targetId);
  const liveMatches = Array.from(document.querySelectorAll("[data-lotus-id]"))
    .filter(element => element.getAttribute("data-lotus-id") === targetId);

  if (!target || liveMatches.length !== 1) {
    return denied("The consumer-number field changed. Show the original page and try again.");
  }

  const input = liveMatches[0];
  const fieldIsVisible = isVisibleForAction(input);
  const fieldRole = getElementRole(input);
  const fieldNameMatches = getAccessibleName(input) === expectedName;
  const fieldIsPlainTextInput = input.tagName === "INPUT" && input.type === "text";
  if (!fieldIsVisible || fieldRole !== "text-input" || !fieldNameMatches || !fieldIsPlainTextInput) {
    return denied("The consumer-number field is no longer safe to fill.");
  }

  const approved = new Map([[`fill:${targetId}`, "fill"]]);
  const decision = validateAction(
    { op: "fill", target: targetId, value },
    pageSnapshot.elements,
    approved
  );
  if (!decision.allowed || !decision.requiresConfirmation) {
    return denied(decision.reason || "This action is not approved.");
  }

  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (!setter) return denied("The browser input setter is unavailable.");

  input.scrollIntoView({ behavior: "smooth", block: "center" });
  const oldOutline = input.style.outline;
  const oldOutlineOffset = input.style.outlineOffset;
  input.style.outline = "3px solid #f5a623";
  input.style.outlineOffset = "3px";
  setter.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));

  return waitForDomQuiet(document.body).then(() => {
    input.style.outline = oldOutline;
    input.style.outlineOffset = oldOutlineOffset;
    inertManager.restore();
    let freshSnapshot;
    try {
      const freshRawSnapshot = collectSnapshot();
      freshSnapshot = sanitizeSnapshot(freshRawSnapshot, approvedText);
    } finally {
      inertManager.apply();
    }
    const stillKnown = freshSnapshot.elements.some(element =>
      element.id === targetId && element.visible && element.name === expectedName
    );
    const currentMatches = Array.from(document.querySelectorAll("[data-lotus-id]"))
      .filter(element => element.getAttribute("data-lotus-id") === targetId);
    if (!stillKnown || currentMatches.length !== 1 || currentMatches[0].value !== value) {
      return denied("Lotus could not verify the field update. No form was submitted.");
    }

    return {
      ok: true,
      message: "The consumer number was entered in the demo portal. The form was not submitted."
    };
  });
}

async function executeSafeCandidateFills(entries, pageSnapshot, inertManager, expectedPageSignature) {
  const denied = message => ({ ok: false, message });
  if (pageStructureSignature(pageSnapshot) !== expectedPageSignature) {
    return denied("The page changed after assessment. Lotus stopped; review the page again before filling.");
  }
  if (detectPageHardStops(pageSnapshot.elements).length) {
    return denied("This page includes an authentication, verification, payment, or irreversible-action boundary. Use the original site directly.");
  }
  if (!Array.isArray(entries) || entries.length === 0 || entries.length > 8) {
    return denied("Choose one or more task fields to fill.");
  }

  const targets = new Set();
  for (const entry of entries) {
    if (
      !entry ||
      typeof entry.targetId !== "string" ||
      typeof entry.expectedName !== "string" ||
      typeof entry.value !== "string" ||
      !entry.value.trim() ||
      entry.value.length > 2000 ||
      containsObviousPersonalValue(entry.value) ||
      targets.has(entry.targetId)
    ) {
      return denied("A value looks personal, is empty, or has an invalid target. No website fields were changed.");
    }
    targets.add(entry.targetId);

    const known = pageSnapshot.elements.filter(element => element.id === entry.targetId);
    if (known.length !== 1 || known[0].name !== entry.expectedName) {
      return denied("A task field is missing or ambiguous. No website fields were changed.");
    }
    const fieldAssessment = assessField(known[0]);
    if (fieldAssessment?.handling !== "safe-to-fill-candidate") {
      return denied("A field is personal or uncertain. Lotus will leave it for you to fill.");
    }
    const approved = new Map([[`fill:${entry.targetId}`, "fill"]]);
    const decision = validateAction(
      { op: "fill", target: entry.targetId, value: entry.value },
      pageSnapshot.elements,
      approved
    );
    if (!decision.allowed || !decision.requiresConfirmation) {
      return denied(decision.reason || "This field is not approved for filling.");
    }
  }

  for (const entry of entries) {
    const matches = Array.from(document.querySelectorAll("[data-lotus-id]"))
      .filter(element => element.getAttribute("data-lotus-id") === entry.targetId);
    const input = matches.length === 1 ? matches[0] : null;
    if (
      !input ||
      !isVisibleForAction(input) ||
      !(input instanceof HTMLInputElement) ||
      !["text", "search", "number"].includes(input.type) ||
      getElementRole(input) !== "text-input" ||
      getAccessibleName(input) !== entry.expectedName ||
      assessField({
        id: entry.targetId,
        role: "text-input",
        name: getAccessibleName(input),
        type: input.type,
        visible: true,
        context: getContext(input)
      })?.handling !== "safe-to-fill-candidate"
    ) {
      return denied("A task field is missing, changed, or no longer safe. No website fields were changed.");
    }
  }

  let submitIntercepted = false;
  const preventSubmitDuringFill = event => {
    submitIntercepted = true;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  document.addEventListener("submit", preventSubmitDuringFill, true);
  try {
  for (const entry of entries) {
    const liveMatches = Array.from(document.querySelectorAll("[data-lotus-id]"))
      .filter(element => element.getAttribute("data-lotus-id") === entry.targetId);
    if (liveMatches.length !== 1) {
      return denied("A target changed or disappeared. Lotus stopped before filling the remaining fields.");
    }

    const input = liveMatches[0];
    if (
      !isVisibleForAction(input) ||
      !(input instanceof HTMLInputElement) ||
      !["text", "search", "number"].includes(input.type) ||
      getElementRole(input) !== "text-input" ||
      getAccessibleName(input) !== entry.expectedName ||
      assessField({
        id: entry.targetId,
        role: "text-input",
        name: getAccessibleName(input),
        type: input.type,
        visible: true,
        context: getContext(input)
      })?.handling !== "safe-to-fill-candidate"
    ) {
      return denied("A target changed or is no longer classified as a safe task field. Lotus stopped.");
    }

    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (!setter) return denied("The browser input setter is unavailable.");

    const oldOutline = input.style.getPropertyValue("outline");
    const oldOutlinePriority = input.style.getPropertyPriority("outline");
    const oldOutlineOffset = input.style.getPropertyValue("outline-offset");
    const oldOutlineOffsetPriority = input.style.getPropertyPriority("outline-offset");
    input.style.outline = "3px solid #6d28d9";
    input.style.outlineOffset = "3px";
    input.scrollIntoView({ behavior: "smooth", block: "center" });
    setter.call(input, entry.value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await waitForDomQuiet(document.body);

    inertManager.restore();
    let currentTarget;
    try {
      const matches = Array.from(document.querySelectorAll("[data-lotus-id]"))
        .filter(element => element.getAttribute("data-lotus-id") === entry.targetId);
      currentTarget = matches.length === 1 ? matches[0] : null;
      if (!currentTarget || currentTarget.value !== entry.value) {
        const partial = entries.indexOf(entry) > 0 ? " Some earlier fields may already be filled." : "";
        return denied(`Lotus could not verify a field update. No form was submitted.${partial}`);
      }
    } finally {
      inertManager.apply();
      if (input.isConnected) {
        if (input.style.getPropertyValue("outline") === "3px solid rgb(109, 40, 217)") {
          input.style.setProperty("outline", oldOutline, oldOutlinePriority);
        }
        if (input.style.getPropertyValue("outline-offset") === "3px") {
          input.style.setProperty("outline-offset", oldOutlineOffset, oldOutlineOffsetPriority);
        }
      }
    }
  }
  } finally {
    document.removeEventListener("submit", preventSubmitDuringFill, true);
  }

  if (submitIntercepted) {
    return denied("The website tried to submit while Lotus filled a field. Lotus blocked the standard submit event; review the original page before continuing.");
  }

  return {
    ok: true,
    message: "Lotus filled the confirmed task fields. Personal and uncertain fields were left for you; the page was not submitted."
  };
}

function renderServerPlan(ui, plan, pageSnapshot, inertManager) {
  const validation = validateServerPlan(plan, pageSnapshot);
  if (!validation.ok) throw new Error(validation.error);

  const components = plan.components[0]?.type === "heading" &&
    plan.components[0].text === plan.title
    ? plan.components.slice(1)
    : plan.components;
  const rendered = renderScreenPlanComponents(components);
  if (rendered.rejected.length > 0) {
    throw new Error("Lotus could not safely render every part of the plan.");
  }

  const title = createHeading(plan.title, { id: "lotus-title", level: 1 });
  ui.card.setAttribute("aria-labelledby", "lotus-title");

  const form = document.createElement("form");
  form.id = "lotus-plan-form";
  form.noValidate = true;
  form.append(rendered.fragment);

  const errorBanner = createBanner({ id: "lotus-plan-error", variant: "error", role: "alert", hidden: true });
  const statusBanner = createBanner({ id: "lotus-plan-status", variant: "status", role: "status", ariaLive: "polite", hidden: true });
  const continueButton = createButton({ id: "lotus-plan-continue", label: "Continue", variant: "primary", type: "submit" });
  form.append(errorBanner, continueButton);

  const targetId = validation.field.bind;
  const targetName = validation.target.name;
  const fieldInput = form.querySelector(`#lotus-field-${targetId}`);
  if (!fieldInput) throw new Error("The screen plan did not render its bound field.");

  const confirmation = document.createElement("section");
  confirmation.className = "lotus-confirmation-card";
  confirmation.setAttribute("role", "alertdialog");
  confirmation.setAttribute("aria-labelledby", "lotus-confirm-title");
  confirmation.setAttribute("aria-describedby", "lotus-confirm-description");
  confirmation.hidden = true;
  const confirmationHeading = createHeading("Confirm this step", { id: "lotus-confirm-title", level: 2 });
  const confirmationText = document.createElement("p");
  confirmationText.id = "lotus-confirm-description";
  confirmationText.textContent = `Lotus will fill the ${targetName} field on the original demo page. It will not submit the form or make a payment.`;
  const confirmActions = document.createElement("div");
  confirmActions.className = "actions";
  const confirmButton = createButton({ id: "lotus-confirm-fill", label: "Confirm and fill number", variant: "primary" });
  const cancelButton = createButton({ id: "lotus-cancel-fill", label: "Go back", variant: "secondary" });
  confirmActions.append(confirmButton, cancelButton);
  confirmation.append(confirmationHeading, confirmationText, confirmActions);

  cancelButton.addEventListener("click", () => {
    confirmation.hidden = true;
    form.hidden = false;
    fieldInput.focus();
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    setBannerState(errorBanner, { visible: false });
    const account = validateConsumerAccountNumber(fieldInput.value);
    if (!account.valid) {
      setBannerState(errorBanner, { visible: true, text: account.error, iconKind: "error" });
      fieldInput.setAttribute("aria-invalid", "true");
      fieldInput.focus();
      return;
    }

    fieldInput.removeAttribute("aria-invalid");
    form.hidden = true;
    confirmation.hidden = false;
    confirmButton.focus();
  });

  confirmButton.addEventListener("click", async event => {
    if (globalThis.chrome?.runtime?.id && !event.isTrusted) return;
    setButtonLoading(confirmButton, true, "Filling number...");
    confirmButton.disabled = true;
    const result = await executeConsumerNumberFill(
      targetId,
      targetName,
      fieldInput.value.trim(),
      pageSnapshot,
      inertManager
    );
    confirmation.hidden = true;
    form.hidden = false;
    setButtonLoading(confirmButton, false);
    confirmButton.disabled = false;
    setBannerState(statusBanner, {
      visible: true,
      text: result.message,
      iconKind: result.ok ? "info" : "error"
    });
    statusBanner.setAttribute("tabindex", "-1");
    statusBanner.focus();
  });

  ui.body.replaceChildren(title, form, confirmation, statusBanner);
  fieldInput.focus();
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

  const host = document.createElement("div");
  host.id = hostId;
  host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
  const shadow = host.attachShadow({ mode: "closed" });
  // Happy DOM exercises the content bundle outside an extension runtime.
  // Keep a test-only reference there; never expose the overlay root to a page.
  if (!globalThis.chrome?.runtime?.id) {
    Object.defineProperty(host, "__lotusTestShadowRoot", { value: shadow });
  }
  const style = document.createElement("style");
  style.textContent = OVERLAY_STYLES;

  const inertManager = createPageInertManager(
    host,
    new Set([restoreButtonId, restoreStyleId])
  );

  let focusTrapActive = true;

  const getFocusableElements = () =>
    Array.from(
      shadow.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
      )
    ).filter(
      el =>
        !el.hidden &&
        el.getClientRects().length > 0 &&
        window.getComputedStyle(el).visibility !== "hidden"
    );

  const onShadowKeyDown = (event) => {
    if (!focusTrapActive || event.key !== "Tab") {
      return;
    }

    const focusables = getFocusableElements();
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = shadow.activeElement;

    if (event.shiftKey) {
      if (!active || active === first || active === ui.card || !ui.card.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (!active || active === last || !ui.card.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  };

  const onDocumentFocusIn = (event) => {
    if (!focusTrapActive || !host.isConnected || host.style.display === "none") {
      return;
    }
    if (event.target !== host) {
      const focusables = getFocusableElements();
      const fallback = focusables[0] || ui.card;
      fallback?.focus({ preventScroll: true });
    }
  };

  const removeRestoreUi = () => {
    document.getElementById(restoreButtonId)?.remove();
    document.getElementById(restoreStyleId)?.remove();
  };

  let activeAgentTask = null;
  let agentRunGeneration = 0;
  let autoReassessmentTimestamps = [];
  let routeWatch = null;
  let pageMutationObserver = null;
  let reassessmentTimer = null;
  const cleanup = () => {
    agentRunGeneration += 1;
    activeAgentTask = null;
    if (routeWatch) window.clearInterval(routeWatch);
    pageMutationObserver?.disconnect();
    if (reassessmentTimer) window.clearTimeout(reassessmentTimer);
    requestAgentSessionFromWorker("stop");
    focusTrapActive = false;
    shadow.removeEventListener("keydown", onShadowKeyDown);
    document.removeEventListener("focusin", onDocumentFocusIn, true);
    inertManager.restore();
    removeRestoreUi();
    for (const [element, saved] of highlightedFields) {
      if (!element.isConnected) continue;
      if (element.style.getPropertyValue("outline") === saved.appliedOutline) {
        element.style.setProperty("outline", saved.outline, saved.outlinePriority);
      }
      if (element.style.getPropertyValue("outline-offset") === saved.appliedOffset) {
        element.style.setProperty("outline-offset", saved.offset, saved.offsetPriority);
      }
    }
    highlightedFields.clear();
    host.remove();
    if (
      previousActiveElement &&
      previousActiveElement.isConnected &&
      typeof previousActiveElement.focus === "function"
    ) {
      previousActiveElement.focus({ preventScroll: true });
    }
  };

  const showOriginalPage = () => {
    focusTrapActive = false;
    inertManager.restore();
    host.style.display = "none";
    removeRestoreUi();

    const restoreStyle = document.createElement("style");
    restoreStyle.id = restoreStyleId;
    restoreStyle.textContent = RESTORE_BUTTON_STYLES;

    const restore = createRestoreButton(() => {
      removeRestoreUi();
      host.style.display = "block";
      inertManager.apply();
      focusTrapActive = true;
      ui.card.focus({ preventScroll: true });
    });

    document.documentElement.append(restoreStyle, restore);
    restore.focus({ preventScroll: true });
  };

  const highlightedFields = new Map();
  const applyPageHighlight = (element) => {
    if (!highlightedFields.has(element)) {
      highlightedFields.set(element, {
        outline: element.style.getPropertyValue("outline"),
        outlinePriority: element.style.getPropertyPriority("outline"),
        offset: element.style.getPropertyValue("outline-offset"),
        offsetPriority: element.style.getPropertyPriority("outline-offset"),
        appliedOutline: "3px solid rgb(185, 28, 28)",
        appliedOffset: "3px"
      });
    }
    element.style.setProperty("outline", "3px solid #b91c1c", "important");
    element.style.setProperty("outline-offset", "3px", "important");
  };

  const showAndHighlightHumanFields = (fieldAssessments, includeAll = false) => {
    showOriginalPage();
    const targets = fieldAssessments
      .filter(field => includeAll || field.handling !== "safe-to-fill-candidate")
      .map(field => Array.from(document.querySelectorAll("[data-lotus-id]"))
        .filter(element => element.getAttribute("data-lotus-id") === field.id))
      .filter(matches => matches.length === 1)
      .map(matches => matches[0])
      .filter(element => isVisible(element));

    for (const element of targets) {
      applyPageHighlight(element);
    }
    targets[0]?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const showAndHighlightTarget = targetId => {
    const matches = Array.from(document.querySelectorAll("[data-lotus-id]"))
      .filter(element => element.getAttribute("data-lotus-id") === targetId);
    if (matches.length !== 1 || !isVisibleForAction(matches[0])) return false;
    showOriginalPage();
    applyPageHighlight(matches[0]);
    matches[0].scrollIntoView({ behavior: "smooth", block: "center" });
    return true;
  };

  const findSafeSameOriginLink = targetId => {
    const matches = Array.from(document.querySelectorAll("[data-lotus-id]"))
      .filter(element => element.getAttribute("data-lotus-id") === targetId);
    if (matches.length !== 1) return null;
    const element = matches[0];
    if (element.tagName !== "A" || !isVisibleForAction(element) || element.hasAttribute("download")) return null;
    if (element.target && element.target.toLowerCase() !== "_self") return null;
    const rawHref = element.getAttribute("href");
    if (!rawHref) return null;
    let url;
    try { url = new URL(rawHref, window.location.href); } catch { return null; }
    if (!["http:", "https:"].includes(url.protocol) || url.origin !== window.location.origin) return null;
    return {
      element,
      href: url.href,
      label: (element.getAttribute("aria-label") || element.textContent || "Link").trim().slice(0, 120),
      host: url.host
    };
  };

  async function runOpenAIAgentSession(goal, uiController) {
    const runGeneration = ++agentRunGeneration;
    activeAgentTask = { goal, uiController };
    if (!uiController.resumed) {
      autoReassessmentTimestamps = [];
      const session = await requestAgentSessionFromWorker("start", goal);
      if (runGeneration !== agentRunGeneration || !host.isConnected) return;
      if (!session?.ok) {
        uiController.setAgentStatus({
          text: "This task can continue only while Lotus has same-site tab access. The current page can still be assessed.",
          iconKind: "warning"
        });
      }
    }
    let currentSnapshot = rawSnapshot;
    let currentFields = fieldAssessments;
    let currentHardStops = pageHardStops;
    let observation = createBrowserObservation(
      currentSnapshot,
      currentFields,
      globalThis.crypto?.randomUUID?.() || `lotus-${Date.now()}`
    );
    const history = [];
    let phase = "assessment";

    const observeCurrentPage = () => {
      const fresh = collectSnapshotWithPageRestored(inertManager);
      currentSnapshot = fresh;
      currentFields = assessFields(fresh.elements);
      currentHardStops = detectPageHardStops(fresh.elements);
      latestPageSignature = pageStructureSignature(fresh);
      observation = createBrowserObservation(
        fresh,
        currentFields,
        globalThis.crypto?.randomUUID?.() || `lotus-${Date.now()}`
      );
      return observation;
    };

    observeCurrentPage();

    for (let turn = 0; turn < 8; turn += 1) {
      if (!host.isConnected || runGeneration !== agentRunGeneration) return;
      const response = await requestAgentTurnFromWorker({
        consent: true,
        goal,
        observation,
        history,
        phase
      });
      if (!host.isConnected || runGeneration !== agentRunGeneration) return;
      if (!response?.ok) {
        uiController.setAgentStatus({
          text: response?.error || "The OpenAI assessment failed. The original page is still available.",
          iconKind: "warning"
        });
        return;
      }
      if (response.kind === "message") {
        uiController.setAgentStatus({ text: response.message || "Assessment complete." });
        return;
      }
      if (response.kind !== "tool_call" || !response.call || typeof response.call.name !== "string") {
        uiController.setAgentStatus({ text: "The AI returned an unsupported response. Use the original page.", iconKind: "warning" });
        return;
      }

      const call = response.call;
      const argumentsText = JSON.stringify(call.arguments || {});
      history.push({
        type: "function_call",
        call_id: call.call_id,
        name: call.name,
        arguments: argumentsText
      });

      let toolResult;
      if (call.name === "report_assessment") {
        const assessment = evaluateSuitability(call.arguments, currentHardStops);
        uiController.showAssessment(assessment);
        toolResult = {
          score: assessment.score,
          decision: assessment.decision,
          hard_stops: assessment.hard_stops,
          evidence: assessment.evidence,
          concerns: assessment.concerns
        };
        phase = assessment.decision;
        if (assessment.decision === "stop") {
          uiController.setAgentStatus({
            text: "Lotus recommends stopping here. Continue directly on the original website.",
            iconKind: "warning"
          });
          return;
        }
        uiController.setAgentStatus({
          text: assessment.decision === "guided-assistance"
            ? "The page passed local checks. Lotus can guide safe fields; each fill needs confirmation."
            : "Lotus will provide read-only guidance for this page.",
          iconKind: assessment.decision === "guided-assistance" ? "info" : "warning"
        });
      } else if (call.name === "inspect_current_page") {
        toolResult = { observation: observeCurrentPage() };
      } else if (call.name === "inspect_region") {
        const targetId = call.arguments?.target;
        const target = currentSnapshot.elements.find(element => element.id === targetId && element.visible);
        if (!target) {
          toolResult = { ok: false, message: "The requested element is no longer visible." };
        } else {
          const regionElements = currentSnapshot.elements.filter(element =>
            element.id === target.id || (target.context && element.context === target.context)
          );
          toolResult = {
            observation: createBrowserObservation({
              ...currentSnapshot,
              elements: regionElements.slice(0, 40),
              text_blocks: currentSnapshot.text_blocks
                .filter(text => target.context && text.includes(target.context))
                .slice(0, 8)
            }, currentFields.filter(field => regionElements.some(element => element.id === field.id)), observation.page_token)
          };
        }
      } else if (call.name === "scroll_to") {
        const targetId = call.arguments?.target;
        toolResult = showAndHighlightTarget(targetId)
          ? { ok: true, message: "The original page is visible and the requested control is highlighted. It was not activated." }
          : { ok: false, message: "The requested target is not uniquely visible." };
      } else if (call.name === "highlight_human_fields") {
        showAndHighlightHumanFields(currentFields, currentHardStops.length > 0);
        toolResult = { ok: true, message: "Personal and uncertain visible fields were highlighted for the user." };
      } else if (call.name === "propose_fill") {
        const targetId = call.arguments?.target;
        const assessment = currentFields.find(field => field.id === targetId);
        const localAllowed = phase === "guided-assistance" &&
          currentHardStops.length === 0 &&
          assessment?.handling === "safe-to-fill-candidate" &&
          uiController.focusSafeField(targetId);
        toolResult = localAllowed
          ? { ok: true, message: "The safe-field input is focused in Lotus. The user must supply the value and confirm it." }
          : { ok: false, message: "Local policy did not allow this field. It was not filled." };
      } else if (call.name === "propose_navigation") {
        const targetId = call.arguments?.target;
        const target = findSafeSameOriginLink(targetId);
        if (!target || phase === "stop") {
          uiController.setAgentStatus({ text: "Lotus blocked that link. It is no longer visible or does not stay on this site.", iconKind: "warning" });
          return;
        }
        uiController.showNavigationProposal({
          label: target.label || "Unnamed link",
          host: target.host,
          explanation: call.arguments?.explanation || "This link may help with your task.",
          onConfirm: () => {
            const current = findSafeSameOriginLink(targetId);
            if (!current || current.href !== target.href) return false;
            window.location.assign(current.href);
            return true;
          }
        });
        uiController.setAgentStatus({ text: "Review the suggested link. Lotus will navigate only after you choose Open this page." });
        return;
      } else if (call.name === "finish_turn") {
        toolResult = { ok: true, message: "The user-facing message was displayed." };
        uiController.setAgentStatus({ text: call.arguments?.message || "Lotus finished this step." });
      } else {
        uiController.setAgentStatus({ text: "Lotus blocked an unsupported AI tool request.", iconKind: "warning" });
        return;
      }

      if (call.name === "finish_turn") return;
      history.push({
        type: "function_call_output",
        call_id: call.call_id,
        output: JSON.stringify(toolResult)
      });
      if (history.length > 24) {
        uiController.setAgentStatus({ text: "Lotus reached the page-inspection limit for this turn. Review the original page." });
        return;
      }
    }
    uiController.setAgentStatus({ text: "Lotus reached the inspection limit. Review the original page before continuing.", iconKind: "warning" });
  }

  const trustedDemoPortal = isTrustedDemoPortal(snapshot);
  const fieldAssessments = assessFields(rawSnapshot.elements);
  const pageHardStops = detectPageHardStops(rawSnapshot.elements);
  const ui = trustedDemoPortal
    ? renderElectricityLookupScreen({
        onShowOriginal: showOriginalPage,
        onStop: cleanup
      })
    : renderReadOnlyPagePreview({
        snapshot: rawSnapshot,
        fields: fieldAssessments,
        pageHardStops,
        onShowOriginal: showOriginalPage,
        onStop: cleanup,
        onHighlightHumanFields: () => showAndHighlightHumanFields(fieldAssessments, pageHardStops.length > 0),
        onStartAgent: runOpenAIAgentSession,
        onConfirmFill: async entries => {
          const result = await executeSafeCandidateFills(
            entries,
            collectSnapshotWithPageRestored(inertManager),
            inertManager,
            pageStructureSignature(rawSnapshot)
          );
          if (result?.ok) schedulePageReassessment();
          return result;
        }
      });

  host._lotusCleanup = cleanup;
  shadow.append(style, ui.screen);
  shadow.addEventListener("keydown", onShadowKeyDown);
  document.addEventListener("focusin", onDocumentFocusIn, true);
  document.documentElement.append(host);
  inertManager.apply();
  ui.card.focus({ preventScroll: true });

  requestAgentSessionFromWorker("get").then(result => {
    if (host.isConnected && result?.ok && result.session) {
      ui.setResumableSession?.(result.session);
    }
  });

  let observedHref = window.location.href;
  let latestPageSignature = pageStructureSignature(rawSnapshot);
  const schedulePageReassessment = () => {
    if (!activeAgentTask || reassessmentTimer) return;
    reassessmentTimer = window.setTimeout(() => {
      reassessmentTimer = null;
      if (!activeAgentTask || !host.isConnected) return;
      const now = Date.now();
      autoReassessmentTimestamps = autoReassessmentTimestamps.filter(timestamp => now - timestamp < 60_000);
      if (autoReassessmentTimestamps.length >= 6) {
        activeAgentTask.uiController.setAgentStatus({
          text: "Lotus paused automatic reassessment after frequent page changes. Review the page and select Assess this page to continue.",
          iconKind: "warning"
        });
        return;
      }
      autoReassessmentTimestamps.push(now);
      const { goal, uiController } = activeAgentTask;
      runOpenAIAgentSession(goal, { ...uiController, resumed: true });
    }, 600);
  };

  routeWatch = window.setInterval(() => {
    if (!host.isConnected) {
      window.clearInterval(routeWatch);
      return;
    }
    const currentHref = window.location.href;
    if (currentHref === observedHref) return;
    const previous = new URL(observedHref);
    const current = new URL(currentHref);
    observedHref = currentHref;
    if (current.origin !== previous.origin) {
      cleanup();
      return;
    }
    latestPageSignature = "";
    schedulePageReassessment();
  }, 750);

  pageMutationObserver = new MutationObserver(records => {
    const relevantChange = records.some(record => {
      const mutationTarget = record.target.nodeType === Node.ELEMENT_NODE
        ? record.target
        : record.target.parentElement;
      if (mutationTarget?.closest?.("#lotus-extension-host")) return false;
      if (record.type === "childList") {
        const changedNodes = [...record.addedNodes, ...record.removedNodes];
        if (changedNodes.length && changedNodes.every(node =>
          node.nodeType === Node.ELEMENT_NODE &&
          (node.id === "lotus-extension-host" || node.closest?.("#lotus-extension-host"))
        )) return false;
      }
      return true;
    });
    if (!relevantChange) return;
    const fresh = collectSnapshotWithPageRestored(inertManager);
    const signature = pageStructureSignature(fresh);
    if (signature === latestPageSignature) return;
    latestPageSignature = signature;
    schedulePageReassessment();
  });
  pageMutationObserver.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["aria-label", "aria-labelledby", "aria-describedby", "aria-expanded", "aria-pressed", "aria-disabled", "disabled", "hidden", "href", "placeholder", "title", "type"]
  });

  if (trustedDemoPortal) {
    setBannerState(ui.statusBanner, {
      visible: true,
      text: "Connecting to the local Lotus demo plan...",
      loading: true
    });

    requestPlanFromWorker(snapshot).then(result => {
      if (!host.isConnected) return;
      if (!result?.ok) {
        setBannerState(ui.statusBanner, {
          visible: true,
          text: result?.error || "The plan could not be loaded. Show the original page to continue.",
          iconKind: "warning"
        });
        return;
      }

      try {
        renderServerPlan(ui, result.plan, snapshot, inertManager);
      } catch (error) {
        setBannerState(ui.statusBanner, {
          visible: true,
          text: `${error.message} Showing the local starter screen instead.`,
          iconKind: "warning"
        });
      }
    }).catch(() => {
      if (!host.isConnected) return;
      setBannerState(ui.statusBanner, {
        visible: true,
        text: "The plan could not be loaded. Show the original page to continue.",
        iconKind: "warning"
      });
    });
  }
})();
