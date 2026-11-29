# Lotus — Backend Integration

## Implemented Features

- Chrome extension communication with the local backend.
- Sanitized DOM snapshot collection.
- Shared approved-text allowlist.
- Snapshot validation before backend transmission.
- Service worker sender validation.
- ScreenPlan validation against snapshot element IDs.
- Immediate overlay rendering with asynchronous backend loading.
- Safe local fallback when the backend is unavailable or returns an invalid plan.
- Preservation of user input and keyboard focus.
- Protection against stale responses after closing or reopening Lotus.
- Accessible backend connection status indicators.

## Communication Flow

Original Website → DOM Snapshot → Privacy Sanitizer → Chrome Service Worker → Local Backend → ScreenPlan Validator → Lotus Overlay.

## Backend Endpoint

POST http://127.0.0.1:8787/plan

## Running the Project

From the repository root, start the backend:

`node server/index.mjs`

In a separate terminal, build the extension:

`cd extension`

`npm ci`

`npm run build`

Reload the unpacked Lotus extension in Chrome and open the fictional demo portal.

## Test Results

| Test Suite | Passed |
|---|---:|
| Safety and Privacy | 16 |
| Backend Server | 8 |
| Demo Portal | 4 |
| Snapshot Validation | 18 |
| ScreenPlan Validation | 10 |
| Overlay Integration | 10 |
| Total | 66 |

All 66 automated tests passed.

Live Chrome testing confirmed backend connectivity, local fallback and reconnection after server restart.

## Privacy and Safety

- Input values are excluded from transmitted snapshots.
- Raw website URLs are excluded.
- Only approved snapshot text is transmitted.
- Backend requests are restricted to the configured local endpoint.
- Invalid ScreenPlans are rejected.
- No payment or irreversible action is executed.

## Current Limitations

- The backend returns a fixed ScreenPlan rather than an AI-generated plan.
- Actual bill lookup action execution is not yet implemented.
- Integration is restricted to the fictional demo portal.
- Closing Lotus ignores pending responses but does not cancel the underlying request.
- Late successful responses after closing Lotus require additional dedicated testing.

## Next Development Phase

Implement safe action execution with live target validation, explicit user confirmation, fictional bill retrieval and action result verification.