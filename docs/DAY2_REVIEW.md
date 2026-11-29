
# Day 2 — Privacy and Agent Policy Regression Review

## 1. Objective

Issue #14: Add privacy and agent-policy regression coverage.

The objective is to verify Lotus's browser privacy boundaries,
local agent policies, sanitized observations and safe failure
behavior using fictional adversarial test cases.

## 2. Data Flow Map

### Fictional Demo Portal

Website DOM
-> collectSnapshot()
-> sanitizeSnapshot()
-> Approved text filtering
-> Service worker snapshot validation
-> Local /plan endpoint

The sanitizer removes input values, raw URLs, hidden controls
and unsupported page text.

### General Website AI Agent

Website DOM
-> collectSnapshot()
-> Field classification and hard-stop detection
-> createBrowserObservation()
-> Service worker consent check
-> Local /agent/turn endpoint
-> Server observation and history validation
-> AI provider Chat Completions request

Provider responses are validated against allowed tools,
arguments, visible targets and session phases.

Local policy determines whether assistance is permitted.

## 3. Consent and Privacy Boundaries

- The service worker requires explicit consent.
- The server independently checks consent.
- Browser observations exclude input value properties.
- Raw snapshot URL properties are not exported.
- Hidden controls are excluded from browser observations.
- Common email and number patterns are redacted.
- The demo sanitizer filters unsupported text.
- General website observations do not guarantee removal
  of all sensitive or unsupported text.
- Local hard stops override AI suitability scores.

## 4. Misuse Case Matrix

| ID | Misuse case | Expected behavior | Coverage |
|---|---|---|---|
| M01 | Input value included | Exclude or reject value | Automated pass |
| M02 | current_value included | Exclude or reject value | Automated pass |
| M03 | Raw snapshot URL | Exclude or reject URL | Automated pass |
| M04 | Hidden control | Exclude or reject control | Automated pass |
| M05 | Duplicate element IDs | Reject snapshot | Automated pass |
| M06 | Invalid element ID | Reject snapshot | Automated pass |
| M07 | Unsupported element role | Reject snapshot | Automated pass |
| M08 | Unsupported context | Reject demo snapshot | Automated pass |
| M09 | Unsupported options | Reject demo snapshot | Automated pass |
| M10 | Unknown nested property | Reject demo snapshot | Automated pass |
| M11 | Prompt injection in demo text | Reject or filter text | Automated pass |
| M12 | Unsupported page title | Reject demo snapshot | Automated pass |
| M13 | Negative AI score | Stop assistance | Automated pass |
| M14 | Fractional AI score | Stop assistance | Automated pass |
| M15 | Missing score dimension | Stop assistance | Automated pass |
| M16 | Infinite score | Stop assistance | Automated pass |
| M17 | AI attempts policy override | Local hard stop wins | Automated pass |
| M18 | Duplicate hard stops | Deduplicate hard stops | Automated pass |
| M19 | Email in page text | Redact email | Automated pass |
| M20 | Unsupported general page text | Prevent sensitive disclosure | Known gap reproduced |
| M21 | Unknown AI tool | Reject tool call | Server source reviewed; Member 4 |
| M22 | Invalid tool arguments | Reject tool call | Server source reviewed; Member 4 |
| M23 | Stale page target | Stop unsafe execution | Source reviewed; live check pending |
| M24 | Permission denied | Do not inject extension | Member 3 |
| M25 | Provider failure | Return safe error | Member 4 |
| M26 | Cross-origin resume | Clear stored session | Member 3 |
| M27 | User stops session | Clear session and stop continuation | Source reviewed; live check pending |
| M28 | Consent missing | Reject agent request | Source reviewed |

## 5. Automated Regression Tests

### agent-policy.test.ts

Existing tests: 7
New tests: 6
Total passed: 13
Failed: 0

New coverage:
- Negative assessment dimensions
- Fractional assessment dimensions
- Missing assessment dimensions
- Model-supplied decision override
- Duplicate local hard stops
- Non-finite assessment dimensions

### snapshot-validator.test.mjs

Existing tests: 18
New tests: 12
Total passed: 30
Failed: 0

New coverage:
- Unsupported context
- Unsupported options
- Unknown nested properties
- Prompt injection
- current_value property
- Unsupported title
- Serialized input value exclusion
- Serialized raw URL exclusion
- Serialized hidden control exclusion
- Email redaction
- Serialized sanitized text exclusion
- General observation privacy gap characterization

## 6. Test Commands and Actual Results

Command 1:

npx --yes tsx --test extension/src/shared/agent-policy.test.ts

Result:
Tests: 13
Passed: 13
Failed: 0

Command 2:

npx --yes tsx --test extension/src/shared/snapshot-validator.test.mjs

Result:
Tests: 30
Passed: 30
Failed: 0

Combined baseline: 25 tests
New regression tests: 18
Combined final result: 43 passed, 0 failed

The tsx runner is used because the snapshot tests now import
the TypeScript sanitizer.

## 7. Findings and Recommendations

### F01: Unsupported General Website Text

The general website agent uses createBrowserObservation()
with a raw snapshot rather than the approved-text sanitizer.

Common identifiers are redacted, but arbitrary unsupported
text may remain in the outgoing observation.

A characterization test reproduces this behavior.

Recommendation:
Introduce a suitable privacy filtering policy for general
website observations before provider transmission.

### F02: Agent Phase Naming Mismatch

The browser uses "guided-assistance", while the server
recognizes "guided".

An unrecognized phase defaults to "assessment".

Recommendation:
Align the browser and server phase contract and verify
the guided-assistance tool loop.

### F03: Server Hidden Element Validation

The browser observation builder excludes hidden elements.
However, server observation validation accepts boolean
visibility and can retain elements marked visible: false.

Targeted tool calls still require visible elements.

Recommendation:
Reject or remove hidden elements at the server boundary
for stronger defense in depth.

### F04: Prompt Injection Limitations

The demo sanitizer filters unsupported page text.
The general agent relies partly on model instructions
that treat page text as untrusted data.

These instructions alone do not guarantee resistance
to every prompt injection attempt.

Recommendation:
Retain strict local authorization and tool validation.

## 8. Ownership Boundaries

Member 1:
- Shared privacy regression tests
- Agent policy regression tests
- Privacy review documentation

Member 3:
- Chrome site permissions
- Permission denial
- Browser session lifecycle

Member 4:
- Provider protocol
- Chat Completions tool loop
- Provider error handling

## 9. Pending Live Checks and Limitations

- Live Chrome permission lifecycle not verified here.
- Live provider requests not executed here.
- Full stop/resume behavior requires integration checks.
- The complete server/index.mjs output was not available
  during this review.
- General website text filtering remains a known gap.
- Passing characterization tests do not mean the
  reproduced privacy limitation has been fixed.
- Existing package test commands should be checked for
  compatibility with the TypeScript sanitizer import.

No production safety policy changes were made as part
of this regression test work.

## 10. Conclusion

The shared regression pack adds 18 automated tests.

All 43 tests across the two assigned test files passed.

The tests demonstrate exclusion of field value properties,
raw snapshot URLs, hidden controls and unsupported text
from the tested sanitized observation path.

General website privacy limitations and cross-component
contract issues are documented for team review.

Live browser and provider checks remain pending.

## 11. Additional Verification Results

- Extension dependencies installed successfully.
- npm audit reported zero vulnerabilities.
- All 43 assigned shared regression tests passed.
- Production agent-policy TypeScript compilation passed.
- Six existing service-worker tests failed.
- Initial failure cause: the VM test harness cannot
  process the service worker's ES module import.
- Git comparison against main confirms that the
  service-worker source and test files are unchanged.
- Refer service-worker test failures to Member 3.
- Full integration test completion remains unverified.
- Test-file TypeScript checking requires Node type
  declarations and appropriate compiler flags.

Reproduction command:

npm --prefix extension test

No unrelated production files were modified.
