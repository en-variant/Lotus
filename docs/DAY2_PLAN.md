# Lotus — Day 2 AI-assisted work plan

**Objective:** make the current Lotus prototype reliable to try on an ordinary public page. Day 2 focuses on the two current integration boundaries: Chrome site access and the KodeKey-compatible Chat Completions adapter. Keep the fictional portal working as the regression demo.

**Timebox:** 3 hours per member, including the shared 10-minute kickoff and 15-minute final handoff. The individual work plans below total 2 hours 35 minutes each. Use AI as a coding/review assistant; each member owns and verifies their changes. Do not paste API keys, real page text, personal information, or browser session data into an AI prompt.

## Shared working rules

- Work only in this repository and use fictional data or public pages without login or personal information.
- Before editing a shared file, tell the group which file you own. Avoid simultaneous edits to the same file.
- Ask AI to explain the relevant code first. Request a small change, review the diff line by line, then use AI to look for edge cases. Do not accept a generated change without understanding it.
- Use mocked provider responses for development. Do not send a live request or expose a key in prompts, logs, screenshots, commits, or chat.
- Keep all page values in the browser. Do not add arbitrary click, submit, login, payment, or broad persistent host access.
- Record unfinished checks as **Blocked**; do not mark them complete based on code inspection alone.

## Team kickoff — 10 minutes

1. Read this plan and confirm file ownership below.
2. Member 3 reports the exact Chrome permission behavior after reloading the unpacked extension.
3. Member 4 reports the exact request route and model ID configured for the mock-only KodeKey adapter.
4. Agree on one ordinary public page for an access smoke check. Do not use a logged-in page.

---

## Member 1 — safety review, abuse cases, and regression coverage (3 hours)

### Goal

Create a small, reusable safety regression pack for the two changed trust boundaries. The handoff should let the team see exactly which unsafe input or permission outcome is blocked and where.

### Work plan

1. **15 min — orient:** review `docs/DAY1_DECISIONS.md`, `docs/AI_NAVIGATOR_SPEC.md`, the service worker permission flow, the snapshot validator, and the provider adapter.
2. **25 min — trace data boundaries:** draw a short data-flow map from DOM observation through sanitizer, extension message, server validation, and provider request. Mark where consent is checked and where IDs/URLs/values are removed. Ask AI to challenge the map with at least three misuse scenarios, then verify its claims in source.
3. **25 min — build a misuse matrix:** list at least 16 cases covering sensitive values/raw URLs, prompt injection, unknown/duplicate/invalid tool calls, permission denial, hidden/duplicate/stale targets, provider 403/malformed output, and stop/resume boundaries. Record expected behavior and existing coverage. Assign worker cases to Member 3 and provider protocol cases to Member 4; do not duplicate their test work.
4. **55 min — implement browser privacy/policy coverage:** own only `extension/src/shared/agent-policy.test.ts` and `extension/src/shared/snapshot-validator.test.mjs`. Add focused tests for at least six uncovered cases. Include serialized-observation assertions proving `value`, raw URL, hidden controls, and unsupported page text do not leak. Do not edit worker/provider tests owned by Members 3 and 4.
5. **20 min — run, review, and triage:** run narrow shared-policy/privacy test commands, inspect the diff with AI for false-positive or vacuous tests, fix regressions, and record actual command results.
6. **15 min — handoff:** create `docs/DAY2_REVIEW.md` with the data-flow map, 16-case matrix, tests added, commands/results, findings, and blocked live checks.

### AI prompts

> Review these specific files for privacy and trust boundary bugs in the described site-permission and provider-request flows. Do not propose a broad rewrite. For each finding, give the exact file/line, a concrete misuse or failure case, and a minimal fix. Separate verified findings from speculation.

> Turn these Lotus privacy and trust rules into adversarial cases. Give at least ten concrete inputs/provider outcomes and the expected result. Identify which current test proves each result and which gaps need a test. Do not invent capabilities the code does not have.

> Review this test diff for meaningful coverage. Check that sanitized serialized observations exclude raw values and URLs, that unsafe values are not merely redacted in expected output, and that no test logs key-like values or page content.

### Deliverable and done check

- `docs/DAY2_REVIEW.md` contains a data-flow map, 16-case misuse matrix, and reproducible test report.
- At least six uncovered shared privacy/policy cases have focused automated coverage; the relevant test commands pass.
- No broad permission grant or change to the no-login/payment boundaries is introduced.

---

## Member 2 — accessible status and recovery experience (3 hours)

### Goal

Implement and verify the overlay's failure/recovery states for consent, local server connectivity, and provider rejection. Document Chrome's site permission prompt separately; a page overlay cannot show a message when permission denial prevents content-script injection.

### File ownership

Own `extension/src/content/overlay-components.js` and `docs/DAY2_UI_STATES.md`. Member 1 owns `docs/DAY2_REVIEW.md`. Coordinate with Member 3 before changing service-worker messages or permission behavior.

### Work plan

1. **15 min — map current behavior:** trace how startup errors and agent endpoint errors appear in `overlay-components.js`; record states that currently collapse into one message.
2. **25 min — define state/copy table:** write exact text and actions for loading, AI-data consent, local server unavailable, provider rejection, retrying, retry success, and retry failure. Separately document that Chrome owns host permission prompting and denial prevents overlay injection. Save the UI state table in `docs/DAY2_UI_STATES.md`.
3. **75 min — implement UI:** improve status rendering, specific retry behavior, and the accessible live region. Preserve Show original page and Stop Lotus, avoid focus theft, and make errors clear without color alone. Confirm that retry resends only after consent remains active and does not silently start a new consent session.
4. **30 min — interaction/accessibility review:** verify keyboard order, visible focus, status announcements, retry success/failure, consent decline, Show original page, and Stop Lotus. Check a narrow viewport and high contrast; fix the most visible issue. Add/update focused UI tests for the states and controls.
5. **10 min — handoff:** share `docs/DAY2_UI_STATES.md` and exact behavior with Member 3; send any mismatch to Member 1 for the review log.

### AI prompts

> Inspect this overlay code for request-failure and recovery experience. Propose exact short copy and the smallest accessible implementation. Keep Chrome site permission separate from consent to send page text to the AI service; explain which permission states cannot be shown in the overlay because it is not injected yet. Lotus must not imply assessment succeeded when the request failed.

> Review the changed overlay as a keyboard and screen-reader user. Walk through denied permission, backend offline, provider rejection, and retry. Check visible focus, live-region semantics, duplicate announcements, recovery controls, and whether any text claims an assessment happened. Suggest only fixes that fit the existing component architecture.

### Deliverable and done check

- Seven UI states have distinct copy and appropriate next actions; Chrome permission is explained separately from Lotus consent.
- Error/loading text is announced, retry is consent-aware, and original-page/Stop controls remain available at narrow viewport/high contrast.
- Focused UI tests cover all defined error and recovery states.
- Member 3 confirms the worker/UI handoff copy matches the actual behavior.

---

## Member 3 — Chrome permission lifecycle and browser verification (3 hours)

### Goal

Finish the site-access lifecycle from toolbar click through first injection, denial, restricted pages, and same-origin resume. Combine automated worker coverage with a real-browser checklist and fix the gaps found.

### File ownership

Own `extension/manifest.json`, `extension/src/background/service-worker.js`, and `extension/src/background/service-worker.test.mjs`. Coordinate before editing Member 2's overlay file.

### Work plan

1. **15 min — reload and inspect:** reload the unpacked extension, inspect extension errors, confirm optional HTTP(S) patterns, and own worker tests/permission behavior. Member 1 owns shared privacy/policy tests.
2. **40 min — automate permission branches:** test grant, denial/no injection, restricted/no-URL tabs, injection rejection, user revocation, same-origin reinjection, changed-origin cleanup, and a fresh permission request after revocation. Assert no session resumes after the origin changes.
3. **40 min — manual Chrome matrix:** test grant, denial, permission revocation, a restricted `chrome://` tab, and same-origin full-page navigation on public/non-personal pages. Record prompt wording, extension state, and observed injection/resume outcome.
4. **45 min — fix and repeat:** fix the most consequential reproducible issue, rerun worker tests, reload the extension, and repeat the failing manual scenario plus a passing control scenario. Check that permission remains scoped to the current origin and is not silently retained after user revocation.
5. **15 min — document handoff:** send Member 2 the observed user-facing states and Member 1 the commands/results for the review log. Include a short manual reproduction checklist.

### AI prompts

> Trace the toolbar click from the manifest through `service-worker.js`. Explain when activeTab and optional host permissions apply in Chrome MV3, and identify why this exact error could occur. Check the current implementation before suggesting code. Do not request `<all_urls>` as a persistent permission.

> Review these worker tests against the full permission lifecycle: accepted, denied, unavailable page URL, script injection failure, same-origin continuation, changed-origin cleanup. Identify untested branches and propose minimal cases. Keep requested permissions origin-scoped.

### Deliverable and done check

- Grant/denial, invalid-page/injection-failure, revocation/regrant, same-origin resume, and changed-origin cleanup have focused worker coverage and pass.
- At least five manual Chrome cases are recorded with actual observed results and repeat steps.
- Restricted-page failure is harmless and no observation reaches the server before injection and explicit AI consent.

---

## Member 4 — provider contract, conversation mapping, and mock verification (3 hours)

### Goal

Make the complete Chat Completions tool loop predictable across multiple turns. Verify request construction, prior tool-result mapping, valid/invalid provider responses, and safe error handling with mocks only.

### File ownership

Own `server/openai-agent.mjs`, `server/openai-agent.test.mjs`, and `docs/MEMBER4_INTEGRATION.md`. Coordinate with Member 1 before changing privacy/error handling.

### Work plan

1. **15 min — verify provider contract:** compare the adapter with KodeKey's current published client example and configured model ID; record confirmed facts separately from assumptions requiring a live request.
2. **20 min — audit request mapping:** inspect route construction, strict function schema, system/user messages, assistant tool-call history, tool result messages, token limit, and GPT-6 Luna parameters. Write expected JSON for initial and follow-up turns.
3. **75 min — add mock coverage:** cover initial/follow-up requests; validated tool call; assistant text; multiple calls rejected; malformed/missing choices; invalid tool arguments; missing/incorrect tool-call ID; non-2xx response; provider body not surfaced; message-history ordering; and sensitive values/raw URLs absent from serialized request. Use actual Chat Completions fixtures; remove compatibility transforms for obsolete Responses-shaped fixtures.
4. **35 min — improve, rerun, inspect:** fix incompatibilities revealed by the tests, run focused and full server test commands, inspect failure messages for leaked content, and ask AI to review test quality and request compatibility.
5. **10 min — handoff:** update `docs/MEMBER4_INTEGRATION.md` with endpoint/model setup, restart steps, safe error reporting, and live-check status.

### AI prompts

> Compare this adapter with KodeKey's published OpenAI-compatible Chat Completions example. Inspect only the route, tool schema, messages, token limit, model name, and response parsing. Cite primary KodeKey/OpenAI documentation for compatibility claims. Do not make a network request or ask for a key.

> Propose focused mocks for this entire multi-turn Chat Completions cycle. Include an assistant tool call followed by a tool result in the next request, tool parameter validation, multiple-call rejection, malformed response, and non-2xx status. Assert page values and provider body text never enter logs or UI errors.

### Deliverable and done check

- Initial and follow-up requests match Chat Completions schemas; at least ten focused request/response/error cases pass with mocks only.
- The docs say that only a real, consented request can establish live provider compatibility.
- No API key is printed, committed, sent to an AI coding assistant, or used in this assignment.

---

## Final group handoff — 15 minutes

Each member gives a one-minute report: changed files, checks performed, observed result, and remaining blocker. Together confirm:

- Permission granted and permission denied paths are distinguishable from AI-data consent.
- Mock provider tests exercise Chat Completions, not the old Responses API shape.
- The public-page smoke check used no login or personal data.
- Any live KodeKey check remains explicitly pending unless a team member performs it with consent and reports only the resulting status/message.

## Day 2 exit outcome

The team can explain and reproduce the site-access flow, can validate the KodeKey adapter contract with mocks, and has an accessible failure path. A successful mock check is not evidence that the live provider accepted the key or model.
