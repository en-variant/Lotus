import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSuitability } from "./agent-policy.ts";

const assessment = (score: number) => {
  const perDimension = Math.floor(score / 4);
  const remainder = score - perDimension * 4;
  return {
    dimensions: {
      page_clarity: perDimension + remainder,
      task_fit: perDimension,
      target_reliability: perDimension,
      safe_assistability: perDimension
    },
    evidence: ["Observed page content"],
    concerns: []
  };
};

test("stops immediately below the minimum usable score", () => {
  const result = evaluateSuitability(assessment(54));
  assert.equal(result.score, 54);
  assert.equal(result.decision, "stop");
});

test("allows read-only guidance at the minimum usable score", () => {
  const result = evaluateSuitability(assessment(55));
  assert.equal(result.score, 55);
  assert.equal(result.decision, "read-only");
});

test("keeps the upper read-only boundary below guided assistance", () => {
  const result = evaluateSuitability(assessment(79));
  assert.equal(result.score, 79);
  assert.equal(result.decision, "read-only");
});

test("allows guided assistance at score 80 when there are no hard stops", () => {
  const result = evaluateSuitability(assessment(80));
  assert.equal(result.score, 80);
  assert.equal(result.decision, "guided-assistance");
});

test("a local hard stop overrides a maximum AI assessment", () => {
  const result = evaluateSuitability(assessment(100), ["authentication-required"]);
  assert.equal(result.score, 100);
  assert.equal(result.decision, "stop");
  assert.deepEqual(result.hard_stops, ["authentication-required"]);
});

test("invalid model dimensions fail closed", () => {
  const result = evaluateSuitability({
    dimensions: { page_clarity: 25, task_fit: 25, target_reliability: 25, safe_assistability: 26 },
    evidence: [],
    concerns: []
  });
  assert.equal(result.score, 0);
  assert.equal(result.decision, "stop");
  assert.deepEqual(result.hard_stops, ["invalid-assessment"]);
});

test("assessment evidence is bounded before it reaches the UI", () => {
  const result = evaluateSuitability({
    ...assessment(80),
    evidence: Array.from({ length: 12 }, (_, index) => `${index}`.repeat(300)),
    concerns: Array.from({ length: 12 }, (_, index) => `${index}`.repeat(300))
  });
  assert.equal(result.evidence.length, 8);
  assert.equal(result.concerns.length, 8);
  assert.ok(result.evidence.every(item => item.length <= 240));
  assert.ok(result.concerns.every(item => item.length <= 240));
});

test("negative assessment dimensions fail closed", () => {
  const input = assessment(80);
  input.dimensions.page_clarity = -1;

  const result = evaluateSuitability(input);

  assert.equal(result.score, 0);
  assert.equal(result.decision, "stop");
  assert.ok(result.hard_stops.includes("invalid-assessment"));
});

test("fractional assessment dimensions fail closed", () => {
  const input = assessment(80);
  input.dimensions.task_fit = 20.5;

  const result = evaluateSuitability(input);

  assert.equal(result.score, 0);
  assert.equal(result.decision, "stop");
});

test("missing assessment dimension fails closed", () => {
  const input = assessment(80);
  Reflect.deleteProperty(input.dimensions, "safe_assistability");

  const result = evaluateSuitability(input);

  assert.equal(result.score, 0);
  assert.equal(result.decision, "stop");
  assert.ok(result.hard_stops.includes("invalid-assessment"));
});

test("model supplied decision cannot override local policy", () => {
  const input = {
    ...assessment(100),
    decision: "guided-assistance",
    hard_stops: []
  };

  const result = evaluateSuitability(input, [
    "payment-required"
  ]);

  assert.equal(result.decision, "stop");
  assert.ok(result.hard_stops.includes("payment-required"));
});

test("duplicate local hard stops are deduplicated", () => {
  const result = evaluateSuitability(assessment(100), [
    "authentication-required",
    "authentication-required",
    "payment-required"
  ]);

  assert.equal(result.decision, "stop");

  assert.deepEqual(result.hard_stops, [
    "authentication-required",
    "payment-required"
  ]);
});

test("non-finite assessment dimensions fail closed", () => {
  const input = assessment(80);
  input.dimensions.target_reliability = Infinity;

  const result = evaluateSuitability(input);

  assert.equal(result.score, 0);
  assert.equal(result.decision, "stop");
});
