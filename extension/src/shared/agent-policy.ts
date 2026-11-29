import type {
  SiteDecision,
  SuitabilityEvidence,
  SuitabilityResult
} from "./types";

const DIMENSION_KEYS = [
  "page_clarity",
  "task_fit",
  "target_reliability",
  "safe_assistability"
] as const;

/**
 * Validate model evidence and compute the disposition locally. The AI cannot
 * choose the final go/no-go result or override extension-detected hard stops.
 */
export function evaluateSuitability(
  assessment: SuitabilityEvidence,
  localHardStops: string[] = []
): SuitabilityResult {
  const dimensions = assessment?.dimensions;
  const dimensionsValid = Boolean(dimensions) && DIMENSION_KEYS.every(key =>
    Number.isInteger(dimensions[key]) && dimensions[key] >= 0 && dimensions[key] <= 25
  );
  const evidence = Array.isArray(assessment?.evidence)
    ? assessment.evidence.filter(item => typeof item === "string").slice(0, 8).map(item => item.slice(0, 240))
    : [];
  const concerns = Array.isArray(assessment?.concerns)
    ? assessment.concerns.filter(item => typeof item === "string").slice(0, 8).map(item => item.slice(0, 240))
    : [];
  const hardStops = Array.isArray(localHardStops)
    ? localHardStops.filter(item => typeof item === "string").slice(0, 12).map(item => item.slice(0, 160))
    : [];

  if (!dimensionsValid) {
    concerns.unshift("The AI assessment was invalid, so Lotus cannot proceed.");
    hardStops.push("invalid-assessment");
  }

  const score = dimensionsValid
    ? DIMENSION_KEYS.reduce((total, key) => total + dimensions[key], 0)
    : 0;

  let decision: SiteDecision;
  if (hardStops.length || score < 55) {
    decision = "stop";
  } else if (score < 80) {
    decision = "read-only";
  } else {
    decision = "guided-assistance";
  }

  return {
    dimensions: dimensionsValid
      ? { ...dimensions }
      : { page_clarity: 0, task_fit: 0, target_reliability: 0, safe_assistability: 0 },
    evidence,
    concerns,
    score,
    decision,
    hard_stops: [...new Set(hardStops)]
  };
}
