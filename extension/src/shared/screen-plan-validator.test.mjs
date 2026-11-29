import assert from "node:assert/strict";
import test from "node:test";
import { validateScreenPlan } from "./screen-plan-validator.js";

function createSnapshot() {
  return {
    elements: [
      {
        id: "e4",
        role: "text-input",
        name: "Consumer Account Number",
        type: "text",
        visible: true
      }
    ]
  };
}

function createPlan() {
  return {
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
        bind: "e4",
        label: "Consumer account number",
        input: "text"
      },
      {
        type: "warning",
        text: "Fictional demo only. Lotus will not make a payment."
      }
    ]
  };
}

test("Accepts a valid ScreenPlan", () => {
  assert.equal(
    validateScreenPlan(createPlan(), createSnapshot()),
    true
  );
});

test("Rejects incorrect screen ID", () => {
  const plan = createPlan();
  plan.screen_id = "unknown-screen";

  assert.equal(
    validateScreenPlan(plan, createSnapshot()), false
  );
});

test("Rejects unsupported language", () => {
  const plan = createPlan();
  plan.language = "unknown";

  assert.equal(
    validateScreenPlan(plan, createSnapshot()), false
  );
});

test("Rejects nonexistent target ID", () => {
  const plan = createPlan();
  plan.components[2].bind = "e999";

  assert.equal(
    validateScreenPlan(plan, createSnapshot()), false
  );
});

test("Rejects duplicate target IDs", () => {
  const snapshot = createSnapshot();
  snapshot.elements.push({ ...snapshot.elements[0] });

  assert.equal(
    validateScreenPlan(createPlan(), snapshot), false
  );
});

test("Rejects hidden targets", () => {
  const snapshot = createSnapshot();
  snapshot.elements[0].visible = false;

  assert.equal(
    validateScreenPlan(createPlan(), snapshot), false
  );
});

test("Rejects incorrect target role", () => {
  const snapshot = createSnapshot();
  snapshot.elements[0].role = "button";

  assert.equal(
    validateScreenPlan(createPlan(), snapshot), false
  );
});

test("Rejects missing warning", () => {
  const plan = createPlan();
  plan.components.pop();

  assert.equal(
    validateScreenPlan(plan, createSnapshot()), false
  );
});

test("Rejects additional executable components", () => {
  const plan = createPlan();

  plan.components.push({
    type: "button",
    label: "Pay Now",
    action: {
      op: "click",
      target: "e4"
    },
    risk: "irreversible"
  });

  assert.equal(
    validateScreenPlan(plan, createSnapshot()), false
  );
});

test("Rejects malformed ScreenPlans", () => {
  const snapshot = createSnapshot();

  assert.equal(validateScreenPlan(null, snapshot), false);
  assert.equal(validateScreenPlan({}, snapshot), false);
  assert.equal(validateScreenPlan([], snapshot), false);
});