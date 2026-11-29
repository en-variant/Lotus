// Reusable, safe DOM UI primitives for Lotus overlays and future ScreenPlan rendering.

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * Create an inline SVG element safely without innerHTML.
 * @param {string} tag
 * @param {Record<string, string>} attrs
 * @returns {SVGElement}
 */
function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  return el;
}

/**
 * Create the geometric Lotus brand emblem SVG.
 * @returns {SVGElement}
 */
export function createLotusLogo() {
  const svg = createSvgElement("svg", {
    viewBox: "0 0 32 32",
    fill: "none",
    "aria-hidden": "true",
    focusable: "false"
  });

  // Outer left & right petals
  svg.append(
    createSvgElement("path", {
      d: "M16 25C10.5 25 5.5 21.4 4.5 15.2C8.4 15.3 12 17.4 14.3 20.8",
      fill: "#C4B5FD"
    }),
    createSvgElement("path", {
      d: "M16 25C21.5 25 26.5 21.4 27.5 15.2C23.6 15.3 20 17.4 17.7 20.8",
      fill: "#C4B5FD"
    }),
    // Inner left & right petals
    createSvgElement("path", {
      d: "M16 25C11.5 22.8 8.8 17.5 9.6 10.6C13.2 12.1 15.4 15.4 16 19.6",
      fill: "#8B5CF6"
    }),
    createSvgElement("path", {
      d: "M16 25C20.5 22.8 23.2 17.5 22.4 10.6C18.8 12.1 16.6 15.4 16 19.6",
      fill: "#8B5CF6"
    }),
    // Center crown petal
    createSvgElement("path", {
      d: "M16 5.5C19.3 9.7 19.8 17.3 16 24.5C12.2 17.3 12.7 9.7 16 5.5Z",
      fill: "#5B21B6"
    }),
    // Subtle base stem/bowl accent
    createSvgElement("path", {
      d: "M9.5 26.2C11.6 27.1 13.8 27.5 16 27.5C18.2 27.5 20.4 27.1 22.5 26.2",
      stroke: "#5B21B6",
      "stroke-width": "1.8",
      "stroke-linecap": "round"
    })
  );

  return svg;
}

/**
 * Create a small accessible status icon for error or warning banners.
 * @param {"error" | "info" | "warning"} kind
 * @returns {SVGElement}
 */
function createBannerIcon(kind) {
  const svg = createSvgElement("svg", {
    viewBox: "0 0 20 20",
    fill: "none",
    class: "lotus-banner-icon",
    "aria-hidden": "true",
    focusable: "false"
  });

  if (kind === "error" || kind === "warning") {
    svg.append(
      createSvgElement("circle", {
        cx: "10",
        cy: "10",
        r: "8.25",
        stroke: "currentColor",
        "stroke-width": "1.75"
      }),
      createSvgElement("path", {
        d: "M10 6.2V10.6",
        stroke: "currentColor",
        "stroke-width": "1.85",
        "stroke-linecap": "round"
      }),
      createSvgElement("circle", {
        cx: "10",
        cy: "13.7",
        r: "1",
        fill: "currentColor"
      })
    );
  } else if (kind === "neutral") {
    svg.append(
      createSvgElement("circle", {
        cx: "10",
        cy: "10",
        r: "8.25",
        stroke: "currentColor",
        "stroke-width": "1.75"
      }),
      createSvgElement("circle", {
        cx: "10",
        cy: "6.3",
        r: "1",
        fill: "currentColor"
      }),
      createSvgElement("path", {
        d: "M10 9V14",
        stroke: "currentColor",
        "stroke-width": "1.85",
        "stroke-linecap": "round"
      })
    );
  } else {
    svg.append(
      createSvgElement("circle", {
        cx: "10",
        cy: "10",
        r: "8.25",
        stroke: "currentColor",
        "stroke-width": "1.75"
      }),
      createSvgElement("path", {
        d: "M7.1 10.2L9.1 12.2L13.1 8",
        stroke: "currentColor",
        "stroke-width": "1.85",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      })
    );
  }

  return svg;
}

/**
 * Create a reusable loading spinner indicator for future backend ScreenPlan fetches.
 * @param {string} [label]
 * @returns {HTMLDivElement}
 */
export function createLoadingIndicator(label = "Loading...") {
  const wrapper = document.createElement("div");
  wrapper.className = "lotus-banner lotus-banner--status";
  wrapper.setAttribute("role", "status");
  wrapper.setAttribute("aria-live", "polite");

  const spinner = document.createElement("span");
  spinner.className = "lotus-spinner";
  spinner.setAttribute("aria-hidden", "true");

  const text = document.createElement("span");
  text.textContent = label;

  wrapper.append(spinner, text);
  return wrapper;
}

/**
 * Create a reusable banner element (error, status, or warning).
 * @param {{ id?: string, variant?: "error" | "status" | "warning", role?: string, ariaLive?: string, hidden?: boolean }} options
 * @returns {HTMLDivElement}
 */
export function createBanner({
  id,
  variant = "status",
  role = "status",
  ariaLive,
  hidden = false
}) {
  const banner = document.createElement("div");
  if (id) banner.id = id;
  banner.className = `lotus-banner lotus-banner--${variant}`;
  if (role) banner.setAttribute("role", role);
  if (ariaLive) banner.setAttribute("aria-live", ariaLive);
  if (hidden) banner.hidden = true;
  return banner;
}

/**
 * Safely update a banner's visibility, icon/spinner, and textContent.
 * @param {HTMLElement} banner
 * @param {{ visible: boolean, text?: string, loading?: boolean, iconKind?: "error" | "info" | "warning" | "neutral" }} state
 */
export function setBannerState(banner, { visible, text = "", loading = false, iconKind = "info" }) {
  banner.replaceChildren();

  if (!visible || !text) {
    banner.hidden = true;
    return;
  }

  banner.hidden = false;
  if (loading) {
    const spinner = document.createElement("span");
    spinner.className = "lotus-spinner";
    spinner.setAttribute("aria-hidden", "true");
    banner.append(spinner);
  } else {
    banner.append(createBannerIcon(iconKind));
  }

  const message = document.createElement("span");
  message.textContent = text;
  banner.append(message);
}

/**
 * Toggle a button's loading state for future async backend calls.
 * @param {HTMLButtonElement} button
 * @param {boolean} isLoading
 * @param {string} [loadingLabel]
 * @param {string} [idleLabel]
 */
export function setButtonLoading(button, isLoading, loadingLabel = "Working...", idleLabel) {
  if (!button.dataset.idleLabel) {
    button.dataset.idleLabel = idleLabel || button.textContent || "";
  }
  const restLabel = idleLabel || button.dataset.idleLabel;

  button.replaceChildren();
  if (isLoading) {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    const spinner = document.createElement("span");
    spinner.className = "lotus-spinner";
    spinner.setAttribute("aria-hidden", "true");
    const span = document.createElement("span");
    span.textContent = loadingLabel;
    button.append(spinner, span);
  } else {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.textContent = restLabel;
  }
}

/**
 * Create a heading element aligned with ScreenComponent { type: "heading" }.
 * @param {string} text
 * @param {{ id?: string, level?: 1 | 2 | 3 }} [options]
 * @returns {HTMLHeadingElement}
 */
export function createHeading(text, { id, level = 1 } = {}) {
  const tag = level === 2 ? "h2" : level === 3 ? "h3" : "h1";
  const heading = document.createElement(tag);
  if (id) heading.id = id;
  heading.className = "lotus-heading";
  heading.textContent = text;
  return heading;
}

/**
 * Create an explainer paragraph aligned with ScreenComponent { type: "explainer" }.
 * @param {string} text
 * @param {{ className?: string }} [options]
 * @returns {HTMLParagraphElement}
 */
export function createExplainer(text, { className = "intro lotus-explainer" } = {}) {
  const p = document.createElement("p");
  p.className = className;
  p.textContent = text;
  return p;
}

/**
 * Create an accessible form field aligned with ScreenComponent { type: "field" }.
 * @param {{
 *   id: string,
 *   label: string,
 *   required?: boolean,
 *   tagText?: string,
 *   placeholder?: string,
 *   helpId?: string,
 *   helpText?: string,
 *   inputType?: string,
 *   autocomplete?: string,
 *   inputMode?: string
 * }} config
 */
export function createField({
  id,
  label,
  required = false,
  tagText,
  placeholder = "",
  helpId,
  helpText = "",
  inputType = "text",
  autocomplete = "off",
  inputMode
}) {
  const container = document.createElement("div");
  container.className = "field lotus-field";

  const labelRow = document.createElement("div");
  labelRow.className = "field-label-row";

  const labelEl = document.createElement("label");
  labelEl.setAttribute("for", id);
  labelEl.textContent = label;
  labelRow.append(labelEl);

  const badgeLabel = tagText ?? (required ? "Required" : "Optional");
  if (badgeLabel) {
    const tag = document.createElement("span");
    tag.className = required ? "field-tag field-tag--required" : "field-tag field-tag--optional";
    tag.textContent = badgeLabel;
    labelRow.append(tag);
  }

  const input = document.createElement("input");
  input.id = id;
  input.className = "lotus-input";
  input.type = inputType;
  input.placeholder = placeholder;
  input.setAttribute("autocomplete", autocomplete);
  if (inputMode) input.setAttribute("inputmode", inputMode);
  if (required) {
    input.required = true;
    input.setAttribute("aria-required", "true");
  }
  if (helpId) {
    input.setAttribute("aria-describedby", helpId);
  }

  container.append(labelRow, input);

  let helpEl = null;
  if (helpText) {
    helpEl = document.createElement("small");
    if (helpId) helpEl.id = helpId;
    helpEl.className = "lotus-help";
    helpEl.textContent = helpText;
    container.append(helpEl);
  }

  return { container, input, labelEl, helpEl };
}

/**
 * Create a styled action button aligned with ScreenComponent { type: "button" }.
 * @param {{
 *   id?: string,
 *   label: string,
 *   variant?: "primary" | "secondary" | "stop",
 *   className?: string,
 *   type?: "button" | "submit",
 *   onClick?: (event: MouseEvent) => void
 * }} config
 * @returns {HTMLButtonElement}
 */
export function createButton({
  id,
  label,
  variant = "secondary",
  className = "",
  type = "button",
  onClick
}) {
  const btn = document.createElement("button");
  if (id) btn.id = id;
  btn.type = type;

  const variantClass =
    variant === "primary"
      ? "primary lotus-btn lotus-btn--primary"
      : variant === "stop"
        ? "secondary lotus-btn lotus-btn--stop"
        : "secondary lotus-btn lotus-btn--secondary";

  btn.className = className ? `${variantClass} ${className}` : variantClass;
  btn.textContent = label;

  if (typeof onClick === "function") {
    btn.addEventListener("click", onClick);
  }

  return btn;
}

/**
 * Create the reusable Lotus overlay shell with header and handoff/stop footer.
 * @param {{
 *   brandName?: string,
 *   badgeText?: string,
 *   titleId?: string,
 *   contrast?: "normal" | "high",
 *   onShowOriginal: () => void,
 *   onStop: () => void
 * }} options
 */
export function createOverlayShell({
  brandName = "Lotus",
  badgeText = "Guided View",
  titleId = "lotus-title",
  contrast = "normal",
  onShowOriginal,
  onStop
}) {
  const screen = document.createElement("main");
  screen.className = "screen";
  screen.setAttribute("aria-label", "Lotus simplified page");
  if (contrast === "high") {
    screen.setAttribute("data-contrast", "high");
  }

  const card = document.createElement("section");
  card.className = "card";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", titleId);
  card.setAttribute("tabindex", "-1");

  const header = document.createElement("header");
  header.className = "lotus-header";

  const brand = document.createElement("div");
  brand.className = "brand";

  const brandMark = document.createElement("span");
  brandMark.className = "brand-mark";
  brandMark.append(createLotusLogo());

  const brandLabel = document.createElement("span");
  brandLabel.className = "brand-name";
  brandLabel.textContent = brandName;

  brand.append(brandMark, brandLabel);

  const pill = document.createElement("span");
  pill.className = "brand-pill";
  pill.textContent = badgeText;

  header.append(brand, pill);

  const body = document.createElement("div");
  body.className = "lotus-body";

  const actions = document.createElement("div");
  actions.className = "actions";

  const originalBtn = createButton({
    id: "original",
    label: "Show original page",
    variant: "secondary",
    onClick: onShowOriginal
  });

  const stopBtn = createButton({
    id: "stop",
    label: "Stop Lotus",
    variant: "stop",
    onClick: onStop
  });

  actions.append(originalBtn, stopBtn);
  card.append(header, body, actions);
  screen.append(card);

  return { screen, card, body, originalBtn, stopBtn };
}

const FORBIDDEN_BINDINGS = new Set(["__proto__", "constructor", "prototype"]);
const VALID_BINDING_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

/**
 * Validate a dynamic ScreenPlan field binding name and reject missing, invalid, or duplicate bindings.
 * @param {unknown} rawBind
 * @param {Set<string>} seenBindings
 * @returns {string | null}
 */
function validateFieldBinding(rawBind, seenBindings) {
  if (typeof rawBind !== "string") return null;
  const bind = rawBind.trim();
  if (!bind || !VALID_BINDING_PATTERN.test(bind) || FORBIDDEN_BINDINGS.has(bind)) {
    return null;
  }
  if (seenBindings.has(bind)) {
    return null;
  }
  return bind;
}

/**
 * Safely render validated ScreenComponent items (from ScreenPlan) using textContent.
 * Dynamic action execution remains disabled until validateAction(), trusted action mapping,
 * live DOM target revalidation, and explicit user confirmation are connected.
 * @param {Array<Record<string, any>>} components
 * @returns {{
 *   fragment: DocumentFragment,
 *   values: Map<string, string>,
 *   rejected: Array<{ index: number, type: string, reason: string }>
 * }}
 */
export function renderScreenPlanComponents(components) {
  const fragment = document.createDocumentFragment();
  const values = new Map();
  const seenBindings = new Set();
  const rejected = [];

  if (!Array.isArray(components)) {
    return { fragment, values, rejected };
  }

  components.forEach((comp, index) => {
    if (!comp || typeof comp !== "object") {
      rejected.push({ index, type: "unknown", reason: "Invalid component entry." });
      return;
    }

    switch (comp.type) {
      case "heading": {
        fragment.append(createHeading(String(comp.text ?? ""), { level: index === 0 ? 1 : 2 }));
        break;
      }
      case "explainer": {
        fragment.append(createExplainer(String(comp.text ?? "")));
        break;
      }
      case "field": {
        const bind = validateFieldBinding(comp.bind, seenBindings);
        if (!bind) {
          rejected.push({
            index,
            type: "field",
            reason: "Missing, duplicate, or invalid field binding."
          });
          return;
        }
        seenBindings.add(bind);
        values.set(bind, "");

        const { container, input } = createField({
          id: `lotus-field-${bind}`,
          label: String(comp.label ?? ""),
          required: true,
          tagText: "",
          inputType: comp.input === "number" ? "number" : "text",
          inputMode: comp.input === "number" ? "numeric" : undefined
        });
        // Keep field values strictly in local Map memory; never transmit or execute unvalidated actions.
        input.addEventListener("input", () => {
          values.set(bind, input.value);
        });
        fragment.append(container);
        break;
      }
      case "choice": {
        const bind = validateFieldBinding(comp.bind, seenBindings);
        const options = Array.isArray(comp.options)
          ? comp.options.filter(option => typeof option === "string")
          : [];
        if (!bind || options.length === 0) {
          rejected.push({
            index,
            type: "choice",
            reason: "Missing, duplicate, or invalid choice binding/options."
          });
          return;
        }
        seenBindings.add(bind);
        values.set(bind, "");

        const container = document.createElement("div");
        container.className = "field lotus-field";
        const label = document.createElement("label");
        label.htmlFor = `lotus-choice-${bind}`;
        label.textContent = String(comp.label ?? "");
        const select = document.createElement("select");
        select.id = `lotus-choice-${bind}`;
        select.className = "lotus-input";
        select.required = true;
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Choose an option";
        select.append(placeholder);
        for (const optionText of options) {
          const option = document.createElement("option");
          option.value = optionText;
          option.textContent = optionText;
          select.append(option);
        }
        select.addEventListener("change", () => values.set(bind, select.value));
        container.append(label, select);
        fragment.append(container);
        break;
      }
      case "warning": {
        const banner = createBanner({ variant: "warning", role: "note" });
        setBannerState(banner, {
          visible: true,
          text: String(comp.text ?? ""),
          iconKind: "warning"
        });
        fragment.append(banner);
        break;
      }
      case "summary": {
        const row = document.createElement("div");
        row.className = "lotus-summary";
        const label = document.createElement("span");
        label.className = "lotus-summary-label";
        label.textContent = String(comp.label ?? "");
        const value = document.createElement("span");
        value.className = "lotus-summary-value";
        value.textContent = String(comp.value ?? "");
        row.append(label, value);
        fragment.append(row);
        break;
      }
      case "fee_table": {
        const table = document.createElement("table");
        table.className = "lotus-table";
        const thead = document.createElement("thead");
        const headRow = document.createElement("tr");
        for (const col of ["Item", "Amount", "Details"]) {
          const th = document.createElement("th");
          th.scope = "col";
          th.textContent = col;
          headRow.append(th);
        }
        thead.append(headRow);
        const tbody = document.createElement("tbody");
        const rows = Array.isArray(comp.rows) ? comp.rows : [];
        for (const r of rows) {
          const tr = document.createElement("tr");
          for (const cellText of [r?.label, r?.amount, r?.explain]) {
            const td = document.createElement("td");
            td.textContent = String(cellText ?? "");
            tr.append(td);
          }
          tbody.append(tr);
        }
        table.append(thead, tbody);
        fragment.append(table);
        break;
      }
      case "button": {
        // Do not trust backend-supplied risk classifications or execute unvalidated actions.
        const btn = createButton({
          label: String(comp.label ?? "Continue"),
          variant: "secondary"
        });
        btn.disabled = true;
        btn.setAttribute("aria-disabled", "true");
        fragment.append(btn);
        break;
      }
      default:
        rejected.push({
          index,
          type: String(comp.type ?? "unknown"),
          reason: "Unsupported ScreenComponent type."
        });
        break;
    }
  });

  return { fragment, values, rejected };
}

/**
 * Validate a consumer account number string.
 * Rejects empty and whitespace-only values; preserves leading zeros and alphanumeric characters.
 * @param {string} rawValue
 * @returns {{ valid: boolean, value: string, error: string }}
 */
export function validateConsumerAccountNumber(rawValue) {
  const trimmed = String(rawValue ?? "").trim();
  if (trimmed.length === 0) {
    return {
      valid: false,
      value: "",
      error: "Please enter your consumer account number to continue."
    };
  }

  return {
    valid: true,
    value: trimmed,
    error: ""
  };
}

/**
 * Build the Electricity Bill Lookup overlay screen with safe DOM construction
 * and strict client-side validation (no network calls, no simulated lookup).
 * @param {{ onShowOriginal: () => void, onStop: () => void }} options
 */
export function renderElectricityLookupScreen({
  onShowOriginal,
  onStop,
  plan = null,
  planStatus = "unavailable"
}) {
  const shell = createOverlayShell({
    brandName: "Lotus",
    badgeText: "Guided View",
    titleId: "lotus-title",
    onShowOriginal,
    onStop
  });

  const heading = createHeading(
  plan?.components[0]?.text ??
    "Find Your Electricity Bill",
  {
    id: "lotus-title",
    level: 1
  }
);

  const intro = createExplainer(
  plan?.components[1]?.text ??
    "Enter your electricity consumer account number to get started. You can find this number on your latest electricity bill or electricity service receipt."
);

  const demoNotice = createBanner({
    id: "demo-notice",
    variant: "warning",
    role: "note"
  });
  demoNotice.classList.add("lotus-demo-notice");
  setBannerState(demoNotice, {
    visible: true,
   text: plan
  ? `${plan.components[3].text} Do not enter real consumer account numbers or personal information.`
  : "Fictional demo only. Do not enter real consumer account numbers or personal information.",
    iconKind: "warning"
  });
const planStatusBanner = createBanner({
  id: "plan-status",
  variant: "status",
  role: "status",
  ariaLive: "polite",
  hidden: false
});

const planStatusMessages = {
  loading: "Connecting to backend. You can continue entering your details.",
  connected: "Backend connected. Using verified ScreenPlan.",
  unavailable: "Backend unavailable. Using local guided view.",
  invalid: "Backend plan rejected. Using safe local guided view."
};

setBannerState(planStatusBanner, {
  visible: true,
  text: planStatusMessages[planStatus] ??
    planStatusMessages.unavailable,
  loading: planStatus === "loading",
  iconKind: planStatus === "connected"
    ? "info"
    : planStatus === "invalid"
      ? "warning"
      : "neutral"
});
  const form = document.createElement("form");
  form.id = "lookup-form";
  form.noValidate = true;

  const consumerField = createField({
    id: "consumer-number",
    label: plan?.components[2]?.label ??
  "Consumer Account Number",
    required: true,
    tagText: "Required",
    placeholder: "e.g. 0041289A",
    helpId: "consumer-help",
    helpText: "Find this number on your electricity bill under Consumer Number or Account Number. Leading zeros and letters are preserved.",
    inputType: "text",
    autocomplete: "off"
  });
if (plan) {
  consumerField.input.dataset.lotusBind =
    plan.components[2].bind;
}
  const sectionField = createField({
    id: "section-code",
    label: "Section / Subdivision Code",
    required: false,
    tagText: "Optional",
    placeholder: "Enter section code (e.g. 204 or S04)",
    helpId: "section-help",
    helpText: "Find this code in the service connection details on your electricity bill.",
    inputType: "text",
    autocomplete: "off"
  });

  const errorBanner = createBanner({
    id: "lookup-error",
    variant: "error",
    role: "alert",
    hidden: true
  });

  const continueBtn = createButton({
    id: "continue",
    label: "Continue",
    variant: "primary",
    className: "continue",
    type: "submit"
  });

  const statusBanner = createBanner({
    id: "lookup-status",
    variant: "status",
    role: "status",
    ariaLive: "polite",
    hidden: false
  });

  const clearErrorState = () => {
    consumerField.input.removeAttribute("aria-invalid");
    consumerField.input.setAttribute("aria-describedby", "consumer-help");
    setBannerState(errorBanner, { visible: false });
  };

  const clearStatusState = () => {
    setBannerState(statusBanner, { visible: false });
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const result = validateConsumerAccountNumber(consumerField.input.value);
    if (!result.valid) {
      consumerField.input.setAttribute("aria-invalid", "true");
      consumerField.input.setAttribute("aria-describedby", "consumer-help lookup-error");
      setBannerState(errorBanner, {
        visible: true,
        text: result.error,
        iconKind: "error"
      });
      clearStatusState();
      consumerField.input.focus();
      return;
    }

    // Keep sanitized/trimmed string locally in memory only; never transmit or convert to Number.
    clearErrorState();
    setBannerState(statusBanner, {
      visible: true,
      text: "Your account number is ready. Bill lookup is not connected yet.",
      iconKind: "info"
    });
  };

  consumerField.input.addEventListener("input", () => {
    clearStatusState();
    if (consumerField.input.getAttribute("aria-invalid") === "true") {
      const check = validateConsumerAccountNumber(consumerField.input.value);
      if (check.valid) {
        clearErrorState();
      }
    }
  });

  sectionField.input.addEventListener("input", () => {
    clearStatusState();
  });

  form.addEventListener("submit", handleSubmit);

  form.append(
    consumerField.container,
    sectionField.container,
    errorBanner,
    continueBtn,
    statusBanner
  );

  shell.body.append(
  heading,
  intro,
  demoNotice,
  planStatusBanner,
  form
);

function applyScreenPlan(newPlan, newStatus) {
  if (newPlan && newStatus === "connected") {
    heading.textContent = newPlan.components[0].text;

    intro.textContent = newPlan.components[1].text;

    consumerField.labelEl.textContent =
      newPlan.components[2].label;

    consumerField.input.dataset.lotusBind =
      newPlan.components[2].bind;

    setBannerState(demoNotice, {
      visible: true,
      text: `${newPlan.components[3].text} Do not enter real consumer account numbers or personal information.`,
      iconKind: "warning"
    });
  }

  setBannerState(planStatusBanner, {
  visible: true,
  text: planStatusMessages[newStatus] ??
    planStatusMessages.unavailable,
  loading: newStatus === "loading",
  iconKind: newStatus === "connected"
    ? "info"
    : newStatus === "invalid"
      ? "warning"
      : "neutral"
});
}
return {
  ...shell,
  form,
  demoNotice,
  consumerInput: consumerField.input,
  sectionInput: sectionField.input,
  errorBanner,
  statusBanner,
  continueBtn,
  applyScreenPlan
};
}

/**
 * Render a local page guide for a page outside the demo portal.
 * Page strings are inserted only as text; OpenAI receives bounded observations only after consent.
 * @param {{ snapshot: { title: string, elements: Array<Record<string, any>>, text_blocks: string[] }, onShowOriginal: () => void, onStop: () => void }} options
 */
export function renderReadOnlyPagePreview({
  snapshot,
  fields = [],
  pageHardStops = [],
  onShowOriginal,
  onStop,
  onHighlightHumanFields,
  onStartAgent,
  onConfirmFill
}) {
  const shell = createOverlayShell({
    brandName: "Lotus",
    badgeText: "Local page guide",
    titleId: "lotus-title",
    onShowOriginal,
    onStop
  });

  const heading = createHeading("A simpler view of this page", {
    id: "lotus-title",
    level: 1
  });
  const intro = createExplainer(
    "Lotus can inspect this page with OpenAI after you agree. Page labels and visible text may include personal information; form values are never sent."
  );

  const pageTitle = document.createElement("p");
  pageTitle.className = "lotus-preview-page-title";
  pageTitle.textContent = (snapshot.title || "Untitled page").slice(0, 160);

  const headings = snapshot.elements
    .filter(element => element.role === "heading" && element.name.trim())
    .map(element => element.name.trim())
    .filter((name, index, all) => all.indexOf(name) === index)
    .slice(0, 8);

  const sectionTitle = createHeading("Page sections", { level: 2 });
  const sectionList = document.createElement("ul");
  sectionList.className = "lotus-preview-list";
  if (headings.length) {
    for (const name of headings) {
      const item = document.createElement("li");
      item.textContent = name.slice(0, 120);
      sectionList.append(item);
    }
  } else {
    const item = document.createElement("li");
    item.textContent = "No visible section headings were found.";
    sectionList.append(item);
  }

  const controlCounts = snapshot.elements.reduce((counts, element) => {
    if (["button", "link", "text-input", "select", "checkbox", "radio"].includes(element.role)) {
      counts[element.role] = (counts[element.role] || 0) + 1;
    }
    return counts;
  }, {});
  const controlSummary = document.createElement("p");
  controlSummary.className = "lotus-preview-summary";
  controlSummary.textContent = [
    `${controlCounts.button || 0} buttons`,
    `${controlCounts.link || 0} links`,
    `${controlCounts["text-input"] || 0} text fields`,
    `${controlCounts.select || 0} menus`
  ].join(" · ");

  const agentSection = document.createElement("section");
  agentSection.className = "lotus-agent-section";
  const agentHeading = createHeading("Ask Lotus to assess this task", { level: 2 });
  const goalField = createField({
    id: "lotus-agent-goal",
    label: "What do you want to do on this website?",
    placeholder: "Describe your task",
    helpId: "lotus-agent-goal-help",
    helpText: "Do not include passwords, account numbers, or other personal details.",
    autocomplete: "off"
  });
  const consentRow = document.createElement("div");
  consentRow.className = "lotus-personal-data-check";
  const consentInput = document.createElement("input");
  consentInput.type = "checkbox";
  consentInput.id = "lotus-agent-consent";
  const consentLabel = document.createElement("label");
  consentLabel.htmlFor = consentInput.id;
  consentLabel.textContent = "I agree to send my task and visible page text and labels to OpenAI during this task session, including after same-site page changes. Lotus excludes field values and the page URL; visible text may still contain personal details. Stop Lotus to end the session.";
  consentRow.append(consentInput, consentLabel);
  const startAgentButton = createButton({
    id: "lotus-start-agent",
    label: "Assess this page",
    variant: "primary",
    type: "submit"
  });
  const agentForm = document.createElement("form");
  agentForm.id = "lotus-agent-form";
  agentForm.noValidate = true;
  agentForm.append(goalField.container, consentRow, startAgentButton);
  const resumeAgentButton = createButton({
    id: "lotus-resume-agent",
    label: "Resume same-site task",
    variant: "secondary",
    onClick: event => {
      if (globalThis.chrome?.runtime?.id && !event.isTrusted) return;
      return startAgent(goalField.input.value.trim(), true);
    }
  });
  resumeAgentButton.hidden = true;
  const agentStatus = createBanner({
    id: "lotus-agent-status",
    variant: "status",
    role: "status",
    ariaLive: "polite",
    hidden: true
  });
  const assessmentResult = document.createElement("section");
  assessmentResult.id = "lotus-assessment-result";
  assessmentResult.setAttribute("aria-live", "polite");
  const navigationProposal = document.createElement("section");
  navigationProposal.id = "lotus-navigation-proposal";
  navigationProposal.className = "lotus-navigation-proposal";
  navigationProposal.hidden = true;
  const safeFillSection = document.createElement("section");
  safeFillSection.className = "lotus-safe-fields-area";
  safeFillSection.hidden = true;
  agentSection.append(agentHeading, agentForm, resumeAgentButton, agentStatus, assessmentResult, navigationProposal, safeFillSection);

  const setAgentStatus = ({ visible = true, text = "", loading = false, iconKind = "info" }) => {
    setBannerState(agentStatus, { visible, text, loading, iconKind });
  };
  const showAssessment = assessment => {
    navigationProposal.hidden = true;
    navigationProposal.replaceChildren();
    assessmentResult.replaceChildren();
    const title = createHeading(`Website suitability: ${assessment.score}/100`, { level: 3 });
    const disposition = document.createElement("p");
    disposition.className = "lotus-preview-summary";
    disposition.textContent = assessment.decision === "guided-assistance" && candidateFields.length
      ? "Proceed with guided assistance. Each fill still requires your confirmation."
      : assessment.decision === "guided-assistance"
        ? "This page is suitable for guidance, but no field passed Lotus's local safe-fill rules. Continue on the original page."
      : assessment.decision === "read-only"
        ? "Read-only guidance only. Lotus will not fill fields on this page."
        : "Stop. Complete this task on the original website.";
    const scoreList = document.createElement("ul");
    scoreList.className = "lotus-preview-list";
    for (const [label, score] of [
      ["Page clarity", assessment.dimensions.page_clarity],
      ["Task fit", assessment.dimensions.task_fit],
      ["Target reliability", assessment.dimensions.target_reliability],
      ["Safe assistability", assessment.dimensions.safe_assistability]
    ]) {
      const item = document.createElement("li");
      item.textContent = `${label}: ${score}/25`;
      scoreList.append(item);
    }
    assessmentResult.append(title, disposition, scoreList);
    if (assessment.hard_stops.length) {
      const stops = document.createElement("p");
      stops.textContent = `Local safety stops: ${assessment.hard_stops.join(", ")}`;
      assessmentResult.append(stops);
    }
    for (const evidence of [...assessment.evidence, ...assessment.concerns].slice(0, 8)) {
      const item = document.createElement("p");
      item.textContent = evidence;
      assessmentResult.append(item);
    }
    safeFillSection.hidden = assessment.decision !== "guided-assistance" || pageHardStops.length > 0 || candidateFields.length === 0;
  };

  const showNavigationProposal = ({ label, host, explanation, onConfirm }) => {
    navigationProposal.replaceChildren();
    navigationProposal.hidden = false;
    const heading = createHeading("Lotus suggests a next page", { level: 3 });
    const description = document.createElement("p");
    description.textContent = `${explanation} Link: “${label}” on ${host}. Lotus checked that it stays on this site.`;
    const confirmButton = createButton({
      id: "lotus-confirm-navigation",
      label: "Open this page",
      variant: "primary",
      onClick: event => {
        if (globalThis.chrome?.runtime?.id && !event.isTrusted) return;
        if (onConfirm?.()) setAgentStatus({ text: "Opening the page. Resume the Lotus task after it loads." });
        else setAgentStatus({ text: "The link changed or is no longer safe. Lotus did not open it.", iconKind: "warning" });
      }
    });
    navigationProposal.append(heading, description, confirmButton);
  };

  const candidateFields = pageHardStops.length
    ? []
    : fields.filter(field => field.handling === "safe-to-fill-candidate");
  const humanFields = pageHardStops.length
    ? fields
    : fields.filter(field => field.handling !== "safe-to-fill-candidate");
  const fieldArea = document.createElement("section");
  fieldArea.className = "lotus-preview-fields";
  const fieldInputsForFocus = [];

  if (pageHardStops.length) {
    const stopNotice = createBanner({
      id: "lotus-local-hard-stop",
      variant: "warning",
      role: "alert"
    });
    setBannerState(stopNotice, {
      visible: true,
      text: "Lotus detected a login, verification, payment, or irreversible-action boundary. It will not fill fields on this page.",
      iconKind: "warning"
    });
    fieldArea.append(stopNotice);
  }

  if (candidateFields.length) {
    const safeHeading = createHeading("Task fields Lotus may help fill", { level: 2 });
    const safeExplanation = createExplainer(
      "Only fields with clear task labels are offered here. Enter the value yourself; Lotus does not send it to an AI service."
    );
    const fillForm = document.createElement("form");
    fillForm.id = "lotus-safe-fields-form";
    fillForm.noValidate = true;
    const fieldInputs = fieldInputsForFocus;
    candidateFields.slice(0, 8).forEach((field, index) => {
      const fieldId = `lotus-safe-value-${index + 1}`;
      const built = createField({
        id: fieldId,
        label: field.name.slice(0, 100),
        inputType: field.type === "number" ? "number" : "text",
        placeholder: "Enter the value here",
        helpId: `${fieldId}-help`,
        helpText: "This value stays in this browser tab and is used only after you confirm."
      });
      built.input.dataset.targetId = field.id;
      built.input.dataset.targetName = field.name;
      fieldInputs.push(built.input);
      fillForm.append(built.container);
    });

    const reviewButton = createButton({
      id: "lotus-review-safe-fills",
      label: "Review fields to fill",
      variant: "primary",
      type: "submit"
    });
    fillForm.append(reviewButton);

    const confirmation = document.createElement("section");
    confirmation.className = "lotus-confirmation-card";
    confirmation.setAttribute("role", "alertdialog");
    confirmation.setAttribute("aria-labelledby", "lotus-safe-confirm-title");
    confirmation.hidden = true;
    const confirmationHeading = createHeading("Confirm these fills", {
      id: "lotus-safe-confirm-title",
      level: 2
    });
    const confirmationNote = document.createElement("p");
    confirmationNote.textContent = "Lotus will not click Submit. Some websites may react when a field changes, so review the original page afterward.";
    const confirmationList = document.createElement("ul");
    confirmationList.className = "lotus-preview-list";
    const confirmButton = createButton({
      id: "lotus-confirm-safe-fills",
      label: "Confirm and fill",
      variant: "primary"
    });
    const backButton = createButton({
      id: "lotus-cancel-safe-fills",
      label: "Go back",
      variant: "secondary"
    });
    const personalDataCheck = document.createElement("div");
    personalDataCheck.className = "lotus-personal-data-check";
    const personalDataInput = document.createElement("input");
    personalDataInput.type = "checkbox";
    personalDataInput.id = "lotus-no-personal-data-check";
    const personalDataLabel = document.createElement("label");
    personalDataLabel.htmlFor = personalDataInput.id;
    personalDataLabel.textContent = "I confirm these values do not contain personal or sensitive information.";
    personalDataCheck.append(personalDataInput, personalDataLabel);
    confirmButton.disabled = true;
    personalDataInput.addEventListener("change", () => {
      confirmButton.disabled = !personalDataInput.checked;
    });
    confirmation.append(confirmationHeading, confirmationNote, confirmationList, personalDataCheck, confirmButton, backButton);

    const fillStatus = createBanner({
      id: "lotus-safe-fill-status",
      variant: "status",
      role: "status",
      ariaLive: "polite",
      hidden: true
    });
    let pendingEntries = [];

    fillForm.addEventListener("submit", event => {
      event.preventDefault();
      pendingEntries = fieldInputs
        .filter(input => input.value.trim())
        .map(input => ({
          targetId: input.dataset.targetId,
          expectedName: input.dataset.targetName,
          value: input.value.trim()
        }));
      if (!pendingEntries.length) {
        setBannerState(fillStatus, {
          visible: true,
          text: "Enter a value in at least one task field first.",
          iconKind: "warning"
        });
        return;
      }

      confirmationList.replaceChildren();
      for (const entry of pendingEntries) {
        const item = document.createElement("li");
        item.textContent = entry.expectedName;
        confirmationList.append(item);
      }
      fillForm.hidden = true;
      confirmation.hidden = false;
      confirmButton.focus();
    });

    backButton.addEventListener("click", () => {
      confirmation.hidden = true;
      fillForm.hidden = false;
      personalDataInput.checked = false;
      confirmButton.disabled = true;
      fieldInputs.find(input => input.value.trim())?.focus();
    });

    confirmButton.addEventListener("click", async event => {
      if (globalThis.chrome?.runtime?.id && !event.isTrusted) return;
      confirmButton.disabled = true;
      setButtonLoading(confirmButton, true, "Filling fields...");
      let result;
      try {
        result = await onConfirmFill(pendingEntries);
      } catch {
        result = {
          ok: false,
          message: "Lotus could not complete the fill. Check the original page and try there if needed."
        };
      }
      confirmation.hidden = true;
      fillForm.hidden = false;
      for (const input of fieldInputs) input.value = "";
      personalDataInput.checked = false;
      confirmButton.disabled = true;
      pendingEntries = [];
      setButtonLoading(confirmButton, false, "Confirm and fill");
      setBannerState(fillStatus, {
        visible: true,
        text: result.message,
        iconKind: result.ok ? "info" : "warning"
      });
      fillStatus.setAttribute("tabindex", "-1");
      fillStatus.focus();
    });

    safeFillSection.append(safeHeading, safeExplanation, fillForm, confirmation, fillStatus);
  }

  const humanHeading = createHeading("Fields for you to complete", { level: 2 });
  const humanList = document.createElement("ul");
  humanList.id = "lotus-human-only-fields";
  humanList.className = "lotus-preview-list";
  if (humanFields.length) {
    humanFields.slice(0, 8).forEach(field => {
      const item = document.createElement("li");
      item.textContent = `${field.name.slice(0, 100)} — ${field.handling === "human-only" ? "personal or sensitive" : "needs your review"}`;
      humanList.append(item);
    });
  } else {
    const item = document.createElement("li");
    item.textContent = "No personal or uncertain fields were found in the visible form controls.";
    humanList.append(item);
  }

  const highlightButton = humanFields.length
    ? createButton({
        id: "lotus-highlight-human-fields",
        label: "Show page and highlight these fields",
        variant: "secondary",
        onClick: onHighlightHumanFields
      })
    : null;
  fieldArea.append(humanHeading, humanList);
  if (highlightButton) fieldArea.append(highlightButton);

  const focusSafeField = targetId => {
    if (safeFillSection.hidden) return false;
    const input = fieldInputsForFocus.find(candidate => candidate.dataset.targetId === targetId);
    if (!input) return false;
    input.scrollIntoView({ behavior: "smooth", block: "center" });
    input.focus();
    return true;
  };

  async function startAgent(goal, resumed = false) {
    if (!goal || (!resumed && !consentInput.checked)) {
      setAgentStatus({
        text: !goal ? "Describe your task first." : "Agree to send the page information before starting the assessment.",
        iconKind: "warning"
      });
      return;
    }
    assessmentResult.replaceChildren();
    safeFillSection.hidden = true;
    setButtonLoading(startAgentButton, true, "Assessing page...");
    setAgentStatus({ text: "Sending a bounded page observation to OpenAI...", loading: true });
    try {
      if (typeof onStartAgent !== "function") {
        throw new Error("The OpenAI agent connection is not available.");
      }
      await onStartAgent(goal, { setAgentStatus, showAssessment, showNavigationProposal, focusSafeField, resumed });
    } catch {
      setAgentStatus({
        text: "Lotus could not finish the assessment. Use the original page or try again.",
        iconKind: "warning"
      });
    } finally {
      setButtonLoading(startAgentButton, false);
      consentInput.checked = false;
    }
  }

  agentForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (globalThis.chrome?.runtime?.id && !event.isTrusted) return;
    await startAgent(goalField.input.value.trim());
  });

  const setResumableSession = session => {
    if (!session || typeof session.goal !== "string") return;
    goalField.input.value = session.goal;
    resumeAgentButton.hidden = false;
    setAgentStatus({ text: "A Lotus task session is available for this site. Resume to reassess this page." });
  };

  const notice = createBanner({
    id: "lotus-read-only-notice",
    variant: "warning",
    role: "note"
  });
  setBannerState(notice, {
    visible: true,
    text: pageHardStops.length
      ? "Lotus will not fill, click, or submit this page. Use the original site directly."
      : "Lotus will not click or submit the website. Personal and uncertain fields stay for you to complete on the original page.",
    iconKind: "warning"
  });

  shell.body.append(heading, intro, pageTitle, sectionTitle, sectionList, controlSummary, agentSection, fieldArea, notice);
  return { ...shell, pageTitle, sectionList, controlSummary, agentSection, agentStatus, assessmentResult, navigationProposal, safeFillSection, fieldArea, notice, setAgentStatus, showAssessment, showNavigationProposal, focusSafeField, setResumableSession };
}

/**
 * Create the styled floating "Return to Lotus" button for the original-page handoff.
 * @param {() => void} onRestore
 * @returns {HTMLButtonElement}
 */
export function createRestoreButton(onRestore) {
  const restore = document.createElement("button");
  restore.id = "lotus-restore-button";
  restore.type = "button";

  const iconWrap = document.createElement("span");
  iconWrap.style.cssText = "display:inline-flex;width:18px;height:18px;";
  const logo = createLotusLogo();
  logo.setAttribute("width", "18");
  logo.setAttribute("height", "18");
  iconWrap.append(logo);

  const label = document.createElement("span");
  label.textContent = "Return to Lotus";

  restore.append(iconWrap, label);
  restore.addEventListener("click", onRestore, { once: true });
  return restore;
}
