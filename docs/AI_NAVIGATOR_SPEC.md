# Lotus AI website navigator specification

## Product behavior

Lotus is an AI-assisted navigator, not a one-shot page-to-screen converter. A user states a task; the agent observes the live page through a small set of browser tools, explains whether the page and task are suitable for assistance, and guides the user step by step. After every page transition or confirmed action, Lotus observes the current page again.

The AI can propose what to inspect or do. The extension remains the authority that decides whether a tool call is permitted. The model never receives a general JavaScript, selector, or arbitrary browser-control capability.

The selected provider is the OpenAI Responses API. The server uses strict function tools and executes the tool loop through the extension; the model does not execute browser operations itself. The API key belongs only in the server environment. Requests set `store: false`; this does not replace the user's consent or the provider's applicable data-processing policy. See [OpenAI function calling](https://platform.openai.com/docs/guides/function-calling), [Responses API](https://platform.openai.com/docs/api-reference/responses/create), and [structured outputs](https://platform.openai.com/docs/guides/structured-outputs).

## Session loop

1. The user launches Lotus on a page and enters the goal.
2. Lotus explains what page information would be shared with the configured AI service. The user can decline and keep using the original site.
3. The extension reads only visible page structure and visible text. It never reads current field values. It marks sensitive or uncertain fields locally.
4. The AI investigates through bounded tools: inspect the current page, inspect a visible region, and request a scroll. It can ask the extension to highlight a known control. It cannot fill, submit, or click through the site during assessment.
5. The AI returns an explainable suitability rating for this task on this page, with evidence and a recommendation: **Proceed with guidance**, **Read-only / hand off**, or **Stop**.
6. If suitable, the AI proposes the next step. Lotus renders a simple, accessible instruction. The user enters each safe value in Lotus and confirms the exact target before the extension fills it.
7. Personal, sensitive, or uncertain fields are never filled by Lotus. Lotus shows their labels and offers **Show page and highlight fields** so the user can enter those values directly on the site.
8. Lotus re-observes the page after every fill or user handoff, verifies only non-sensitive structure/state, and asks the AI to reassess. It stops on ambiguity, unexpected navigation, or a safety boundary.

## Suitability rating

The agent returns a task-and-page assessment, not a permanent reputation score for a whole domain. It includes four 0–25 evidence-based dimensions:

| Dimension | Evidence |
|---|---|
| Page clarity | Visible labels, headings, and instructions make the current step understandable. |
| Task fit | The current page has a clear next step for the user's stated goal. |
| Target reliability | The intended control has a unique, visible, stable ID and understandable role/name. |
| Safe assistability | The next step can be guided without authentication, personal-data entry, payment, or irreversible action. |

The model may score the evidence, but local policy decides the disposition:

- **80–100:** proceed with guided assistance only if local checks pass.
- **55–79:** read-only guidance; the user acts on the original page.
- **0–54:** stop and explain why Lotus cannot safely assist.
- Any hard-stop condition overrides the score: login/password, OTP, CAPTCHA, payment/financial submission, destructive action, unclear or duplicate target, unsupported frame, or suspected page tampering.

The UI shows the score, the four dimension scores, concrete evidence, and the applicable hard stops. A high score is not permission to execute an action. The score must not be presented as a security guarantee.

## Field policy

Field values are supplied by the user in the Lotus overlay for eligible fields and remain in the browser. They are never included in observations, model requests, logs, saved history, or rating evidence.

Every field gets one of three local classes:

- **Safe-to-fill candidate:** label and type clearly describe a non-personal task input (for example, a generic search term or quantity). The user provides the value in Lotus, reviews the exact target, and confirms before fill.
- **Human-only:** the field contains personal or sensitive information, including name, contact details, address, date of birth, government ID, health, financial, credentials, OTP, or CAPTCHA. Lotus does not ask for or read the value. It can highlight the live field and hand control back.
- **Uncertain:** label/type/context are incomplete, conflicting, or unrecognized. Treat exactly like human-only until the user acts on the original site.

Classification is local and conservative. The AI cannot downgrade a human-only or uncertain field. Password, OTP, CAPTCHA, payment, authentication, and destructive/irreversible workflows are stop/handoff boundaries, even if a model proposes otherwise.

## Browser tool contract

The agent receives only typed tools with schema-validated arguments and results:

- `inspect_current_page`: returns a bounded observation of visible headings, text, control roles/names, field classes, and page-change token. No values, raw URL, hidden content, arbitrary HTML, or scripts.
- `inspect_region`: returns the same bounded information for a visible known region.
- `scroll_to`: target must be a unique visible-or-known element ID; extension performs the scroll and highlight.
- `highlight_human_fields`: extension highlights locally classified human-only/uncertain controls and reveals the original page.
- `request_user_input`: asks the user for a task value in the Lotus UI; the reply is passed only to the local executor and not to the model.
- `propose_fill`: proposes a field ID and safe classification; extension revalidates target and field class, then asks the user to confirm. The model does not provide the value.
- `propose_navigation`: proposes a visible link ID; the extension resolves its URL locally, allows only HTTP(S) same-origin destinations, revalidates it at confirmation time, and waits for an explicit user click. Destinations are never sent to the model.

There is no generic `click`, `executeScript`, arbitrary URL navigation, form submit, or payment tool. User-confirmed same-origin link proposals are the only navigation action.

## Privacy and trust

- The first model request requires an explicit, plain-language consent step because visible page text can contain personal information even when input values are omitted.
- Before sending observations, the extension strips raw URLs, values, hidden content, and locally detected personal identifiers. If redaction is uncertain, omit the text and ask the user to continue read-only.
- The server holds provider credentials; the extension never contains a model key.
- The server validates request/response schemas, logs counts/errors only, and stores no page observations or user values.
- Page text is untrusted data. It cannot add tools, change policy, or override the user goal.
- Tool calls are revalidated against the live DOM immediately before acting. Any mismatch stops the action.
- The original site remains available through a visible handoff and Stop control.

## Implementation sequence

1. Replace the current single-request demo path with typed observation, assessment, and decision contracts.
2. Add local field classification and human-only field highlighting; keep all non-demo pages read-only until these checks are in place.
3. Add an iterative agent protocol and server-side provider adapter, with explicit per-session data-sharing consent.
4. Add user-entered safe-field values and confirmed, verified fill tools; do not give values to the agent.
5. Add supported-site/task evaluation, accessibility review, and measured reliability before expanding actions.

The fictional portal remains a deterministic regression demo. It is not the architecture for general websites.
