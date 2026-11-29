import type { SnapshotElement, FieldHandling } from "./types";

/** Synthetic, labeled cases for regression evaluation of the local classifier. */
export const FIELD_POLICY_CASES: Array<{
  description: string;
  element: SnapshotElement;
  expected: FieldHandling;
}> = [
  { description: "catalog search", element: { id: "search", role: "text-input", name: "Search products", type: "search", visible: true }, expected: "safe-to-fill-candidate" },
  { description: "keyword query", element: { id: "keyword", role: "text-input", name: "Keyword", type: "text", visible: true }, expected: "safe-to-fill-candidate" },
  { description: "task quantity", element: { id: "qty", role: "text-input", name: "Quantity", type: "number", visible: true }, expected: "safe-to-fill-candidate" },
  { description: "product filter", element: { id: "filter", role: "text-input", name: "Filter products", type: "text", visible: true }, expected: "safe-to-fill-candidate" },
  { description: "sort control", element: { id: "sort", role: "text-input", name: "Sort by", type: "text", visible: true }, expected: "safe-to-fill-candidate" },
  { description: "category lookup", element: { id: "category", role: "text-input", name: "Category", type: "text", visible: true }, expected: "safe-to-fill-candidate" },
  { description: "personal full name", element: { id: "full-name", role: "text-input", name: "Full name", type: "text", visible: true }, expected: "human-only" },
  { description: "email address", element: { id: "email", role: "text-input", name: "Email address", type: "email", visible: true }, expected: "human-only" },
  { description: "telephone", element: { id: "telephone", role: "text-input", name: "Telephone", type: "tel", visible: true }, expected: "human-only" },
  { description: "date of birth", element: { id: "dob", role: "text-input", name: "Date of birth", type: "date", visible: true }, expected: "human-only" },
  { description: "delivery address", element: { id: "address", role: "text-input", name: "Address line 1", context: "Shipping details", type: "text", visible: true }, expected: "human-only" },
  { description: "payment card", element: { id: "card", role: "text-input", name: "Card number", type: "text", visible: true }, expected: "human-only" },
  { description: "authentication password", element: { id: "password", role: "text-input", name: "Password", type: "password", visible: true }, expected: "human-only" },
  { description: "one-time code", element: { id: "otp", role: "text-input", name: "Verification code", type: "text", visible: true }, expected: "human-only" },
  { description: "personal account number", element: { id: "account", role: "text-input", name: "Account number", type: "text", visible: true }, expected: "human-only" },
  { description: "task search in sensitive context", element: { id: "billing-search", role: "text-input", name: "Search", context: "Billing profile", type: "search", visible: true }, expected: "human-only" },
  { description: "unlabeled input", element: { id: "unknown", role: "text-input", name: "", type: "text", visible: true }, expected: "uncertain" },
  { description: "freeform message", element: { id: "message", role: "text-input", name: "Message", type: "text", visible: true }, expected: "uncertain" },
  { description: "reference code", element: { id: "reference", role: "text-input", name: "Reference", type: "text", visible: true }, expected: "uncertain" },
  { description: "category select remains manual", element: { id: "category-select", role: "select", name: "Category", type: "select-one", visible: true }, expected: "uncertain" }
];
