import type { FieldHandling, SnapshotElement } from "./types";

export interface FieldAssessment {
  id: string;
  name: string;
  type?: string;
  handling: FieldHandling;
  reason: string;
}

const PERSONAL_OR_SENSITIVE = /\b(name|first name|last name|full name|user name|username|user id|email|e-mail|phone|mobile|telephone|address|postal|zip[\s-]?code|date of birth|birth date|dob|age|gender|pronoun|passport|aadhaar|aadhar|social security|ssn|tax id|patient|medical|health|insurance|account|card number|credit card|debit card|bank|routing number|password|passcode|pin|otp|one.time|verification code|security code|captcha|login|sign in|payment|billing|shipping|delivery|recipient|beneficiary|profile|customer)\b/i;
const SAFE_TASK_FIELD = /\b(search|query|keyword|product|item|quantity|qty|sort|filter|category)\b/i;
const AUTH_FIELD = /\b(password|passcode|pin|otp|one.time|verification code|security code|captcha)\b/i;
const PAYMENT_FIELD = /\b(card number|credit card|debit card|cvv|cvc|payment method|bank account|routing number)\b/i;
const IRREVERSIBLE_CONTROL = /\b(pay now|submit payment|place order|purchase|transfer funds|delete account|remove account|confirm booking)\b/i;

/**
 * Conservative local-only field classification. It uses labels and metadata,
 * never current input values. A model cannot override this decision.
 */
export function assessField(element: SnapshotElement): FieldAssessment | null {
  if (element.role !== "text-input" && element.role !== "select") return null;

  const name = (element.name || "").replace(/\s+/g, " ").trim();
  const context = (element.context || "").replace(/\s+/g, " ").trim();
  const type = (element.type || "").toLowerCase();
  const description = `${name} ${context} ${type}`.trim();

  if (
    ["password", "email", "tel", "date", "datetime-local", "file"].includes(type) ||
    PERSONAL_OR_SENSITIVE.test(description)
  ) {
    return {
      id: element.id,
      name: name || "Unlabeled field",
      type,
      handling: "human-only",
      reason: "This may contain personal or sensitive information."
    };
  }

  if (
    name &&
    SAFE_TASK_FIELD.test(name) &&
    !PERSONAL_OR_SENSITIVE.test(description) &&
    element.role === "text-input" && ["text", "search", "number"].includes(type)
  ) {
    return {
      id: element.id,
      name,
      type,
      handling: "safe-to-fill-candidate",
      reason: "This looks like a task input, but you must supply and confirm its value."
    };
  }

  return {
    id: element.id,
    name: name || "Unlabeled field",
    type,
    handling: "uncertain",
    reason: "Lotus cannot determine safely what this field is for."
  };
}

export function assessFields(elements: SnapshotElement[]): FieldAssessment[] {
  return elements
    .map(assessField)
    .filter((assessment): assessment is FieldAssessment => assessment !== null);
}

/** Local hard stops are separate from any model assessment or score. */
export function detectPageHardStops(elements: SnapshotElement[]): string[] {
  const reasons = new Set<string>();
  for (const element of elements) {
    const description = `${element.name || ""} ${element.context || ""} ${element.type || ""}`;
    if (
      element.role === "text-input" &&
      ((element.type || "").toLowerCase() === "password" || AUTH_FIELD.test(description))
    ) {
      reasons.add("authentication-or-verification-field");
    }
    if (element.role === "text-input" && PAYMENT_FIELD.test(description)) {
      reasons.add("payment-or-financial-field");
    }
    if (["button", "link"].includes(element.role) && IRREVERSIBLE_CONTROL.test(element.name || "")) {
      reasons.add("irreversible-action-control");
    }
  }
  return [...reasons];
}

/** Best-effort local guard for common identifier formats; this is not complete PII detection. */
export function containsObviousPersonalValue(value: string): boolean {
  const normalized = value.trim();
  const digits = normalized.replace(/\D/g, "");
  return (
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(normalized) ||
    digits.length >= 10 ||
    /\b\d{3}-\d{2}-\d{4}\b/.test(normalized)
  );
}
