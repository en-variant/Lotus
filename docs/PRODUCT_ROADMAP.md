# Lotus product roadmap

## Product goal

Lotus is an AI-assisted website navigator. The user gives it a goal; an AI agent inspects the live page through bounded browser tools, rates whether the current task/page is suitable for assistance, and guides the user through it. Lotus may fill only clearly non-personal fields using values the user enters in Lotus. It highlights personal or uncertain fields for the user to complete directly on the original site.

The AI proposes. Local extension policy decides. Authentication, OTP, CAPTCHA, payments, destructive actions, and uncertain targets always stop or hand control back to the user.

See [AI Navigator Specification](AI_NAVIGATOR_SPEC.md) for the interaction loop, suitability rating, field policy, tool contract, and privacy rules.

## Current implementation

- The local fictional portal has a fixed plan and one explicitly confirmed consumer-number fill.
- Other sites show a local page guide. With explicit consent, bounded page observations and the task are sent to the local server's OpenAI-compatible Chat Completions integration; form values are not included in agent requests or history.
- The agent can request page reinspection, region inspection, scroll/highlight, return a suitability assessment, propose a locally classified task field, or offer a visible same-origin link for the user to open. It never activates a link or submits the website itself.
- A same-origin task session stores only the goal and origin in `chrome.storage.session`. Full-page same-origin navigation reinjects Lotus and presents a user-triggered resume; SPA route changes, meaningful visible content changes, and confirmed fills during an active session trigger a fresh observation and assessment. Automatic reassessment is capped at six changes per minute. The session clears after an origin change, tab close, or explicit stop.
- Safe candidate values are entered in Lotus and filled locally only after a second confirmation. Personal or uncertain fields are manual and can be highlighted on the original page.
- The OpenAI agent needs `OPENAI_API_KEY` in the local server environment. The key is not stored in the extension.
- OpenAI API calls may be billed according to the selected model's usage.

## Milestones

### 1. Replace one-shot snapshot planning with an agent protocol

- [x] Define the multi-step agent session and bounded browser tools.
- [x] Define an explainable page/task rating and local disposition gates.
- [x] Add typed observation, assessment, tool proposal, and result contracts.
- [x] Add bounded in-memory tool history and per-assessment consent in the extension.
- [x] Add an OpenAI-compatible Chat Completions adapter with strict tools, request/response validation, and no-content logging.

### 2. Field privacy and human handoff

- [x] Locally classify fields as safe-to-fill candidate, human-only, or uncertain.
- [x] Make uncertain fields human-only; the model cannot change local classification.
- [x] Add Lotus inputs for user-entered safe values; values are omitted from agent requests/history.
- [x] Revalidate field identity, visibility, label, role, and classification before filling.
- [x] Highlight personal/uncertain fields on the original page and return control to the user.
- [x] Stop on detected authentication, OTP, CAPTCHA, payment, destructive action, or ambiguous target states.

### 3. Live browsing and assessment

- [x] Implement iterative inspect/scroll/highlight observations with bounded, visible content.
- [x] Require clear consent before page text leaves the browser; redact common identifiers first.
- [x] Show the score, evidence, local hard stops, and recommendation before proposing a fill.
- [x] Reobserve and rerate automatically after verified fills, same-origin SPA routes, and meaningful visible page-content changes.
- [x] Keep arbitrary clicking, submission, script execution, and model-directed navigation unavailable.

### 4. Product experience

- [x] Add user goal entry with loading/error states.
- [x] Add session stop/resume across full-page same-origin transitions; clear on origin change or tab close.
- [x] Reobserve and rerate after detected same-origin SPA URL changes and meaningful content mutations during an active session.
- [x] Add user-confirmed same-origin navigation proposals and preserve/restart the agent after full-page transitions.
- [ ] Add local language, text size, contrast, and voice preferences after typed flows are reliable.
- [x] Keep Show original page and Stop controls available in the overlay.

### 5. Evaluation and release readiness

- [x] Add automated boundary tests for local suitability thresholds, hard-stop overrides, invalid scores, and evidence bounds.
- [x] Evaluate local field classification against 20 saved mock-page cases (20/20 expected labels, zero false-safe cases).
- [ ] Evaluate AI suitability-rating quality against a labeled set of saved mock/public page observations.
- [ ] Measure action target accuracy, fill verification, false-safe rates, and handoff correctness.
- [x] Add automated regression cases for prompt injection, hidden and duplicate targets, stale fields, dynamic pages, and server failure.
- [ ] Review keyboard, screen-reader, high-contrast, and narrow-viewport behavior.
- [ ] Conduct consent-based usability sessions using non-sensitive tasks and report measured results.

## Product rule

The AI can recommend a path; it cannot grant itself permission. A low score or local hard stop prevents execution. Unknown fields are human-only. Every safe fill uses a value entered by the user in Lotus, a fresh local target check, a specific confirmation, and post-action verification.
