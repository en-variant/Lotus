import assert from "node:assert/strict";
import test from "node:test";
import { assessField, detectPageHardStops, containsObviousPersonalValue } from "./field-policy.ts";
import { FIELD_POLICY_CASES } from "./field-policy.cases.ts";
import type { SnapshotElement } from "./types.ts";

const field = (overrides: Partial<SnapshotElement> = {}): SnapshotElement => ({
  id: "field-1",
  role: "text-input",
  name: "",
  visible: true,
  ...overrides
});

test("classifies an explicitly labelled search control as a safe candidate", () => {
  assert.equal(assessField(field({ name: "Search products", type: "search" }))?.handling, "safe-to-fill-candidate");
});

test("classifies a task quantity as a candidate only when it is a number input", () => {
  assert.equal(assessField(field({ name: "Quantity", type: "number" }))?.handling, "safe-to-fill-candidate");
  assert.equal(assessField(field({ name: "Quantity", type: "text" }))?.handling, "safe-to-fill-candidate");
});

test("does not treat personal or account labels as safe even when the type is text", () => {
  for (const name of ["Email", "ZIP-code", "Account", "Full name", "Phone number", "Date of birth"]) {
    assert.equal(assessField(field({ name, type: "text" }))?.handling, "human-only", name);
  }
});

test("sensitive page context overrides an otherwise safe task label", () => {
  assert.equal(
    assessField(field({ name: "Search", type: "search", context: "Billing details" }))?.handling,
    "human-only"
  );
});

test("unlabelled and unfamiliar controls remain uncertain", () => {
  assert.equal(assessField(field({ name: "", type: "text" }))?.handling, "uncertain");
  assert.equal(assessField(field({ name: "Reference", type: "text" }))?.handling, "uncertain");
});

test("select controls remain manual until Lotus has a typed choice-fill flow", () => {
  assert.equal(assessField(field({ role: "select", name: "Category", type: "select-one" }))?.handling, "uncertain");
});

test("authentication, payment, and irreversible controls create local hard stops", () => {
  assert.ok(detectPageHardStops([field({ name: "Verification code", type: "text" })]).includes("authentication-or-verification-field"));
  assert.ok(detectPageHardStops([field({ name: "Card number", type: "text" })]).includes("payment-or-financial-field"));
  assert.ok(detectPageHardStops([field({ role: "button", name: "Place order" })]).includes("irreversible-action-control"));
});

test("ordinary task fields and controls do not trigger a hard stop", () => {
  assert.deepEqual(detectPageHardStops([
    field({ name: "Search products", type: "search" }),
    field({ role: "button", name: "View results" })
  ]), []);
});

test("common personal-value formats are blocked while short demo-like values remain usable", () => {
  assert.equal(containsObviousPersonalValue("person@example.com"), true);
  assert.equal(containsObviousPersonalValue("9876543210"), true);
  assert.equal(containsObviousPersonalValue("FICT-00123"), false);
});

test("labeled mock-page evaluation cases have no false-safe personal or uncertain fields", () => {
  const outcomes = FIELD_POLICY_CASES.map(({ description, element, expected }) => ({
    description,
    expected,
    actual: assessField(element)?.handling
  }));
  const falseSafeCases = outcomes.filter(({ expected, actual }) =>
    actual === "safe-to-fill-candidate" && expected !== "safe-to-fill-candidate"
  );
  const exactMatches = outcomes.filter(({ expected, actual }) => expected === actual).length;

  assert.deepEqual(falseSafeCases, [], "sensitive or uncertain fixtures must never be classified safe");
  assert.equal(exactMatches, FIELD_POLICY_CASES.length, JSON.stringify(outcomes, null, 2));
  assert.equal(FIELD_POLICY_CASES.length, 20);
});
