# Lotus Extension — Build Instructions

## Prerequisites

- Node.js and npm
- Google Chrome

## Installation

From the Lotus repository root, run:

```bash
cd extension
npm ci
npm run build
```

## Load the Extension

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the `Lotus/extension` folder.
5. Enable access to file URLs for local demo testing.

## Development Workflow

Edit the source files inside `extension/src/`.

After modifying the content script or its imported modules, run the following command from the extension directory:

```bash
npm run build
```

Reload the extension and refresh the demo portal.

## Build Architecture

esbuild bundles the content script and shared TypeScript modules into `dist/content-script.js`.

The service worker injects this generated file into the browser.

The `node_modules` and `dist` directories are excluded from Git.

## Frontend File Structure

- `content-script.js` — bounded page observations, local field policy, the demo plan path, agent-tool dispatch, and action verification.
- `overlay-components.js` — demo lookup UI, local page guide, consent/rating UI, candidate-fill confirmation, and human-field handoff.
- `overlay-styles.js` — Responsive styling, visual design, accessibility styling and contrast support.

## Current Implementation

- DOM snapshot collection.
- Stable element ID assignment.
- Accessible name extraction.
- Nearby context extraction.
- Trusted text allowlist.
- Privacy sanitizer integration.
- Simplified electricity bill lookup interface based on Member 2's specification.
- Reusable UI components and responsive design.
- Consumer account number validation.
- Preservation of leading zeros and alphanumeric account numbers.
- Local demo portal restriction.
- Sanitized snapshot request through the service worker to `http://127.0.0.1:8787/plan`.
- Returned plan validation against the current visible demo field.
- Explicit confirmation before filling, followed by live target checks and result verification.
- Safe fallback screen when the local service is unavailable or its plan is invalid.
- Generic local page guide for non-demo websites; a conservative local field classifier offers candidate non-personal task fields for user-entered, confirmed fills and marks personal/uncertain fields for manual completion.
- Generic page observations and Lotus-entered task values are not sent to the current demo plan endpoint.
- Personal/uncertain field highlighting on the original page.
- OpenAI-compatible Chat Completions agent route with bounded tools and local score thresholds.
- Per-assessment consent UI and local suitability result display.
- Fictional demo privacy warning.
- Original-page toggle, restore and stop controls.
- Keyboard focus containment.
- Background page isolation using inert and aria-hidden.
- Event listener cleanup and page state restoration.

## Safety and Privacy

The plan-backed demo remains limited to the fictional electricity portal. The generic agent and field guide are prototypes, not a general safety guarantee. The field classifier is heuristic and may misclassify fields or values.

- Input values are excluded from DOM snapshots.
- The sanitizer removes unapproved snapshot content.
- Snapshots sent to the local plan endpoint exclude current field values and raw page URLs.
- The account number typed into the overlay is kept in the browser and is used only after confirmation for the local demo fill.
- On the demo portal, the executor supports one confirmed consumer-number fill and never submits the form.
- On non-demo pages, the local executor accepts a narrow set of clearly labeled task fields, requests a per-fill confirmation, rejects common email/long-number formats, and asks the user to attest that values are not personal or sensitive.
- Personal or uncertain fields are never offered for Lotus fill and can be highlighted for the user to complete on the original site.
- The OpenAI key is read only by the local server from `OPENAI_API_KEY`; it is not in the extension.
- Agent calls use `store: false` and the server does not log request/response content. The user still sees consent before page text is sent to OpenAI.
- The localhost host permission is limited to `127.0.0.1:8787`.
- Real payments, passwords, OTPs and sensitive account information must not be processed.
- The local portal restriction is a temporary demo safeguard, not a production authentication mechanism.

## Testing

The existing 40-check baseline covers safety, server, portal, overlay, service worker, and demo integration. It predates the OpenAI agent and generic field-fill changes, which still need dedicated automated and live verification. Run `npm test` from the repository root and `npm run build` from `extension/` before relying on those features.

## Remaining Work

- Set `OPENAI_API_KEY` in the local server environment; keep it out of the extension and Git.
- Manually load the unpacked extension in Chrome and verify the demo flow, consent, agent rating, candidate fill, and human-field highlight.
- Review keyboard navigation, screen-reader announcements, and visual layout.
- Add tests for the agent protocol, rating gates, privacy filtering, and generic field fills.
- Add user-confirmed navigation and resume/reassess behavior after page transitions.
- User profiles, language selection, font scaling, voice, and production hosting remain future work.

## Current Limitation

The fixed local plan does not retrieve actual bill information. The demo accepts a fictional account number, fills the visible mock-portal field after confirmation, and stops without submitting or processing payment.
