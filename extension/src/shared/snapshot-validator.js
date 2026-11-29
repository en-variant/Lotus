import { approvedText } from "./approved-text.js";

const allowedRoles = new Set([
  "link",
  "button",
  "text-input",
  "select",
  "checkbox",
  "radio",
  "table",
  "heading"
]);

const snapshotKeys = new Set([
  "url",
  "title",
  "elements",
  "text_blocks"
]);

const elementKeys = new Set([
  "id",
  "role",
  "name",
  "type",
  "visible",
  "options",
  "context"
]);

function isRecord(value) {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}

function hasOnlyKeys(object, allowedKeys) {
  return Object.keys(object).every(
    key => allowedKeys.has(key)
  );
}

function isApprovedText(value) {
  return typeof value === "string" &&
    (value === "" || approvedText.has(value));
}

export function validateSnapshot(snapshot) {
  if (!isRecord(snapshot)) return false;

  if (!hasOnlyKeys(snapshot, snapshotKeys)) {
    return false;
  }

  if (snapshot.url !== "") return false;

  if (
    snapshot.title !==
    "City Electricity Services — Demo Portal"
  ) {
    return false;
  }

  if (!Array.isArray(snapshot.elements)) {
    return false;
  }

  if (!Array.isArray(snapshot.text_blocks)) {
    return false;
  }

  if (
    snapshot.elements.length > 200 ||
    snapshot.text_blocks.length > 200
  ) {
    return false;
  }

  if (!snapshot.text_blocks.every(isApprovedText)) {
    return false;
  }

  const seenIds = new Set();

  for (const element of snapshot.elements) {
    if (!isRecord(element)) return false;

    if (!hasOnlyKeys(element, elementKeys)) {
      return false;
    }

    if (
      typeof element.id !== "string" ||
      !/^e[1-9][0-9]{0,5}$/.test(element.id)
    ) {
      return false;
    }

    if (seenIds.has(element.id)) return false;

    seenIds.add(element.id);

    if (!allowedRoles.has(element.role)) {
      return false;
    }

    if (element.visible !== true) return false;

    if (!isApprovedText(element.name)) {
      return false;
    }

    if (
      element.type !== undefined &&
      !isApprovedText(element.type)
    ) {
      return false;
    }

    if (
      element.context !== undefined &&
      !isApprovedText(element.context)
    ) {
      return false;
    }

    if (element.options !== undefined) {
      if (
        !Array.isArray(element.options) ||
        element.options.length > 100 ||
        !element.options.every(isApprovedText)
      ) {
        return false;
      }
    }
  }

  return true;
}
export function isDemoSnapshot(snapshot) {
  if (!validateSnapshot(snapshot)) {
    return false;
  }

  const disclaimer =
    "This portal is for the Lotus demo only. Do not enter real account or personal information. It does not connect to an electricity provider or process payments.";

  if (!snapshot.text_blocks.includes(disclaimer)) {
    return false;
  }

  const consumerFields = snapshot.elements.filter(
    element =>
      element.role === "text-input" &&
      element.name === "Consumer Account Number" &&
      element.type === "text" &&
      element.visible === true
  );

  return consumerFields.length === 1;
}