# Day 2 issue drafts

Issue-ready drafts for the four three-hour assignments in [DAY2_PLAN.md](DAY2_PLAN.md). Assign to the matching team member and add the `day-2` label if available.

---

## Member 1 — Add privacy and agent-policy regression coverage

**Suggested title:** `Day 2: Add privacy and agent-policy regression coverage`

Create a reusable safety regression pack for Lotus's browser privacy and policy boundaries. Use AI to help review and generate adversarial cases, then verify each case against the source and tests. Do not share keys, real page content, personal information, or browser session data with an AI tool.

### Tasks

- Trace DOM observation through sanitization, extension messaging, server validation, and provider request. Record where consent is checked and where values, raw URLs, hidden controls, and unsupported text are excluded.
- Build a matrix of at least 16 misuse cases covering sensitive values, raw URLs, prompt injection, invalid/unknown tool calls, hidden/duplicate/stale targets, permission denial, provider errors, and stop/resume boundaries.
- Own `extension/src/shared/agent-policy.test.ts` and `extension/src/shared/snapshot-validator.test.mjs`. Add focused tests for at least six uncovered shared privacy/policy cases.
- Prove in serialized-observation tests that field values, raw URLs, hidden controls, and unsupported text are excluded. Avoid tests owned by Members 3 and 4.
- Run relevant tests and create `docs/DAY2_REVIEW.md` with the data-flow map, matrix, tests, results, findings, and blocked live checks.

### Acceptance criteria

- [ ] Review note contains the data-flow map and 16 misuse cases with expected behavior and coverage.
- [ ] At least six uncovered shared privacy/policy cases have focused tests.
- [ ] Tests prove sanitized observations exclude field values and raw URLs.
- [ ] Relevant tests pass, or failures have reproducible blocker notes.
- [ ] No broad host permission or change to login/payment safety boundaries is introduced.

### Timebox

3 hours, including the shared kickoff and final handoff. Follow the schedule and AI prompts in `docs/DAY2_PLAN.md`.

---

## Member 2 — Improve accessible status and recovery states

**Suggested title:** `Day 2: Improve accessible agent status and recovery states`

Make the overlay's loading, consent, and failure states clear and accessible. Chrome owns its host-permission prompt; if permission denial prevents content-script injection, Lotus cannot show an overlay message. Keep Chrome permission separate from Lotus's AI-data consent.

### Tasks

- Trace startup and agent request errors in `extension/src/content/overlay-components.js`.
- Define copy/actions for loading, AI-data consent, local server unavailable, provider rejection, retrying, retry success, and retry failure in `docs/DAY2_UI_STATES.md`.
- Improve overlay status rendering and live-region behavior. Preserve Show original page and Stop Lotus, avoid focus theft, and do not rely on color alone.
- Ensure retry does not bypass consent or silently begin a new consent session.
- Verify keyboard order, visible focus, announcements, retry success/failure, consent decline, original-page view, Stop, narrow viewport, and high contrast.
- Add/update focused UI tests; coordinate with Member 3 before changing service-worker behavior.

### Acceptance criteria

- [ ] Seven UI states have distinct copy and appropriate next actions; Chrome permission is explained separately.
- [ ] Status updates are announced and retry respects consent.
- [ ] Original-page and Stop controls remain available.
- [ ] Focused UI tests cover error/recovery states; narrow and high-contrast checks are recorded.

### Timebox

3 hours, including the shared kickoff and final handoff. Follow `docs/DAY2_PLAN.md`.

---

## Member 3 — Verify Chrome site-permission lifecycle

**Suggested title:** `Day 2: Verify Chrome site-permission and reinjection lifecycle`

Verify and complete the permission lifecycle from toolbar click through injection, denial, revocation, and same-origin task resume. Use public pages without login or personal information.

### Tasks

- Reload the unpacked extension; inspect extension errors and optional HTTP(S) host permissions.
- Own `extension/manifest.json`, `extension/src/background/service-worker.js`, and `extension/src/background/service-worker.test.mjs`.
- Add worker tests for grant, denial/no injection, restricted/no-URL tab, injection failure, permission revocation/regrant, same-origin reinjection, and changed-origin session cleanup.
- Manually test grant, denial, revocation, a restricted `chrome://` tab, and same-origin full-page navigation. Record actual prompts and outcomes.
- Fix the most consequential reproducible issue, rerun worker tests, reload, and repeat both failing and passing scenarios.
- Keep access scoped to the current origin; do not add persistent `<all_urls>` access. Send results and reproduction steps to Members 1 and 2.

### Acceptance criteria

- [ ] Permission lifecycle branches have focused worker coverage.
- [ ] Worker tests pass or failures have reproducible blocker notes.
- [ ] At least five manual Chrome cases are recorded with repeat steps.
- [ ] Restricted-page failure is harmless and sessions do not resume after origin changes.
- [ ] No observation is sent before injection and explicit consent.

### Timebox

3 hours, including the shared kickoff and final handoff. Follow `docs/DAY2_PLAN.md`.

---

## Member 4 — Verify KodeKey Chat Completions tool loop

**Suggested title:** `Day 2: Verify KodeKey Chat Completions tool loop with mocks`

Make the multi-turn Chat Completions adapter contract explicit and verify it with mocked responses only. Do not use or share a live API key for mock testing.

### Tasks

- Compare the adapter with KodeKey's published compatible-client example; separate confirmed behavior from assumptions needing a live request.
- Own `server/openai-agent.mjs`, `server/openai-agent.test.mjs`, and `docs/MEMBER4_INTEGRATION.md`.
- Verify route, strict function schema, initial/follow-up messages, tool-call history, tool-result mapping, token limit, and GPT-6 Luna parameters.
- Add mock coverage for initial/follow-up requests, valid tool calls, assistant text, multiple calls, malformed/missing choices, invalid arguments, missing/incorrect call IDs, non-2xx responses, error-body non-disclosure, message ordering, and secret/value/URL exclusion.
- Use actual Chat Completions fixtures; remove transforms for obsolete Responses-shaped fixtures.
- Fix incompatibilities; run focused and full server tests; inspect errors for leaked page/provider content.
- Document base URL/model setup, restart steps, safe failure reporting, and live-check status.

### Acceptance criteria

- [ ] Initial and follow-up requests match Chat Completions message/tool schemas.
- [ ] At least ten focused request/response/error cases pass using mocks only.
- [ ] Provider bodies and sensitive values are not exposed in logs or errors.
- [ ] Server tests pass or failures have reproducible blocker notes.
- [ ] Docs state that only a real, consented request establishes live provider compatibility.

### Timebox

3 hours, including the shared kickoff and final handoff. Follow `docs/DAY2_PLAN.md`.
