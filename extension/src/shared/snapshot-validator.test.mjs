import assert from "node:assert/strict";
import test from "node:test";
import {
  validateSnapshot,
  isDemoSnapshot
} from "./snapshot-validator.js";

function createSnapshot() {
  return {
    url: "",
    title: "City Electricity Services — Demo Portal",
    elements: [
      {
        id: "e4",
        role: "text-input",
        name: "Consumer Account Number",
        type: "text",
        visible: true,
        context: "Enter Service Connection Particulars"
      }
    ],
    text_blocks: []
  };
}

test("Accepts a valid sanitized snapshot", () => {
  assert.equal(validateSnapshot(createSnapshot()), true);
});

test("Rejects input values", () => {
  const snapshot = createSnapshot();
  snapshot.elements[0].value = "FICT-00123";
  assert.equal(validateSnapshot(snapshot), false);
});

test("Rejects raw URLs", () => {
  const snapshot = createSnapshot();
  snapshot.url = "https://example.com/private";
  assert.equal(validateSnapshot(snapshot), false);
});

test("Rejects unapproved text", () => {
  const snapshot = createSnapshot();
  snapshot.elements[0].name = "Private information";
  assert.equal(validateSnapshot(snapshot), false);
});

test("Rejects duplicate element IDs", () => {
  const snapshot = createSnapshot();
  snapshot.elements.push({ ...snapshot.elements[0] });
  assert.equal(validateSnapshot(snapshot), false);
});

test("Rejects hidden elements", () => {
  const snapshot = createSnapshot();
  snapshot.elements[0].visible = false;
  assert.equal(validateSnapshot(snapshot), false);
});

test("Rejects invalid element IDs", () => {
  const snapshot = createSnapshot();
  snapshot.elements[0].id = "invalid-id";
  assert.equal(validateSnapshot(snapshot), false);
});

test("Rejects unknown properties", () => {
  const snapshot = createSnapshot();
  snapshot.privateData = "Sensitive information";
  assert.equal(validateSnapshot(snapshot), false);
});

test("Rejects unsupported element roles", () => {
  const snapshot = createSnapshot();
  snapshot.elements[0].role = "unknown";
  assert.equal(validateSnapshot(snapshot), false);
});

test("Rejects unapproved text blocks", () => {
  const snapshot = createSnapshot();
  snapshot.text_blocks.push("Private information");
  assert.equal(validateSnapshot(snapshot), false);
});

test("Rejects oversized snapshots", () => {
  const snapshot = createSnapshot();
  snapshot.elements = Array.from(
    { length: 201 },
    (_, i) => ({
      ...snapshot.elements[0],
      id: `e${i + 1}`
    })
  );
  assert.equal(validateSnapshot(snapshot), false);
});

test("Rejects malformed snapshots", () => {
  assert.equal(validateSnapshot(null), false);
  assert.equal(validateSnapshot({}), false);
  assert.equal(validateSnapshot([]), false);
});
const demoDisclaimer =
  "This portal is for the Lotus demo only. Do not enter real account or personal information. It does not connect to an electricity provider or process payments.";

function createDemoSnapshot() {
  const snapshot = createSnapshot();
  snapshot.text_blocks.push(demoDisclaimer);
  return snapshot;
}

test("Accepts a valid demo snapshot", () => {
  assert.equal(
    isDemoSnapshot(createDemoSnapshot()), true
  );
});

test("Rejects missing demo disclaimer", () => {
  const snapshot = createDemoSnapshot();
  snapshot.text_blocks = [];

  assert.equal(isDemoSnapshot(snapshot), false);
});

test("Rejects missing consumer account field", () => {
  const snapshot = createDemoSnapshot();
  snapshot.elements = [];

  assert.equal(isDemoSnapshot(snapshot), false);
});

test("Rejects ambiguous consumer account fields", () => {
  const snapshot = createDemoSnapshot();

  snapshot.elements.push({
    ...snapshot.elements[0],
    id: "e5"
  });

  assert.equal(isDemoSnapshot(snapshot), false);
});

test("Rejects demo snapshot containing input values", () => {
  const snapshot = createDemoSnapshot();
  snapshot.elements[0].value = "FICT-00123";

  assert.equal(isDemoSnapshot(snapshot), false);
});

test("Rejects incorrect consumer field type", () => {
  const snapshot = createDemoSnapshot();
  snapshot.elements[0].type = "password";

  assert.equal(isDemoSnapshot(snapshot), false);
});