export function validateScreenPlan(plan, snapshot) {
  if (!plan || typeof plan !== "object") {
    return false;
  }

  if (plan.screen_id !== "lotus-electricity-bill-lookup") {
    return false;
  }

  if (plan.title !== "Find Your Electricity Bill") {
    return false;
  }

  if (plan.language !== "en") {
    return false;
  }

  if (
    !Array.isArray(plan.components) ||
    plan.components.length !== 4
  ) {
    return false;
  }

  const [heading, explainer, field, warning] =
    plan.components;

  if (
    heading?.type !== "heading" ||
    heading.text !== "Find Your Electricity Bill"
  ) {
    return false;
  }

  if (
    explainer?.type !== "explainer" ||
    explainer.text !==
      "Enter the consumer account number from your latest electricity bill or service receipt."
  ) {
    return false;
  }

  if (
    field?.type !== "field" ||
    field.input !== "text" ||
    field.label !== "Consumer account number"
  ) {
    return false;
  }

  if (
    warning?.type !== "warning" ||
    warning.text !==
      "Fictional demo only. Lotus will not make a payment."
  ) {
    return false;
  }

  if (!Array.isArray(snapshot?.elements)) {
    return false;
  }

  const targets = snapshot.elements.filter(
    element => element.id === field.bind
  );

  if (targets.length !== 1) {
    return false;
  }

  const target = targets[0];

  return (
    target.role === "text-input" &&
    target.name === "Consumer Account Number" &&
    target.type === "text" &&
    target.visible === true
  );
}