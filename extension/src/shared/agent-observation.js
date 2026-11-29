const MAX_ELEMENTS = 150;
const MAX_TEXT_BLOCKS = 30;

export function redactCommonIdentifiers(text) {
  return String(text || "")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[redacted email]")
    .replace(/\b(?:\+?\d[\d ()-]{8,}\d)\b/g, "[redacted number]")
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, "[redacted identifier]");
}

/** Build a bounded observation without raw URLs, hidden elements, or input values. */
export function createBrowserObservation(snapshot, fields, pageToken) {
  const fieldById = new Map(fields.map(field => [field.id, field]));
  return {
    page_token: String(pageToken || "").slice(0, 100),
    title: redactCommonIdentifiers(snapshot.title).slice(0, 200),
    text_blocks: snapshot.text_blocks
      .filter(text => typeof text === "string" && text.trim())
      .slice(0, MAX_TEXT_BLOCKS)
      .map(text => redactCommonIdentifiers(text).slice(0, 500)),
    elements: snapshot.elements
      .filter(element => element.visible)
      .slice(0, MAX_ELEMENTS)
      .map(element => ({
        id: element.id,
        role: element.role,
        name: redactCommonIdentifiers(element.name).slice(0, 180),
        type: typeof element.type === "string" ? element.type.slice(0, 32) : undefined,
        visible: true,
        disabled: typeof element.disabled === "boolean" ? element.disabled : undefined,
        context: typeof element.context === "string"
          ? redactCommonIdentifiers(element.context).slice(0, 180)
          : undefined,
        handling: fieldById.get(element.id)?.handling
      }))
  };
}
