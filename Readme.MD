# Lotus

Lotus is an AI-assisted Chrome website navigator. It observes the current page through bounded browser tools, rates whether the user's task is suitable for guidance, and helps with clearly non-personal fields. Users enter values in Lotus; personal and uncertain fields remain for them to complete on the original site.

## MVP boundaries

- Demonstrate an English mock electricity-bill portal and a simplified overlay.
- Use an iterative, bounded agent tool loop rather than trusting a one-shot plan.
- Never send field values to OpenAI. Page text and the task are sent only after explicit consent and may still contain personal information.
- Do not automate login, OTP, CAPTCHA, payment, or destructive actions. The extension applies local hard stops regardless of the AI rating.
- Treat page text as untrusted content and revalidate every target before acting.
- Keep typed input working even when voice is unavailable.

## Repository layout

```text
extension/   Chrome Manifest V3 extension
server/      Thin plan-generation proxy; no page-content storage
demo-portal/ Mock utility bill site for the end-to-end demo
eval/        Saved snapshots and measured evaluation results
docs/        Team plan and project decisions
```

## First day

The original Day 1 assignments are historical. Follow the current [AI navigator specification](docs/AI_NAVIGATOR_SPEC.md) and [product roadmap](docs/PRODUCT_ROADMAP.md) for the updated direction.

The first screen is specified in [DAY1_OVERLAY_SPEC.md](docs/DAY1_OVERLAY_SPEC.md). The local `/plan` request and response, including the temporary `demo-consumer-number` target ID, are documented in [MEMBER4_INTEGRATION.md](docs/MEMBER4_INTEGRATION.md).

## Second day

Use the [Day 2 AI-assisted work plan](docs/DAY2_PLAN.md) for the three-hour assignments for Members 1–4.
Issue-ready descriptions are collected in [DAY2_ISSUES.md](docs/DAY2_ISSUES.md).

## Run the starter pieces

- To enable agent assessments, open the repository's `.env` file and paste your API key after `OPENAI_API_KEY=`. Set `OPENAI_BASE_URL` to the base URL of a service that supports OpenAI-compatible Chat Completions; the server appends `/chat/completions`. Set `OPENAI_MODEL` to the exact model ID shown by your provider. The default is `https://api.openai.com/v1`. Then start the local server:

  ```bash
  node server/index.mjs
  ```

  The server loads the root `.env` file. The API key stays on the server; do not paste it into the extension or commit `.env`. Without a key, the demo `/plan` route still works, while `/agent/turn` reports that configuration is missing. `.env.example` documents the settings without containing a key.
  OpenAI API calls may incur usage charges; check the [current API pricing](https://platform.openai.com/pricing/) before enabling the agent.
- Open `demo-portal/index.html` in Chrome for the mock site.
- In Chrome, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and select the `extension/` directory. Click the Lotus toolbar button on the mock portal to show the bill-lookup overlay.
- To try the agent path, open a public page that does not require login or contain personal information, click Lotus, enter a task, and check the OpenAI data-sharing consent before selecting **Assess this page**.

On the fictional demo portal, the extension uses a fixed local plan and one confirmed consumer-number fill. On other pages, the user can consent to send a bounded observation and task to the local OpenAI-compatible Chat Completions adapter. The AI returns a rating and may inspect, scroll, highlight, propose a safe field, or offer a visible same-origin link. The extension computes the final decision locally. It never sends field values or link destinations to the model; fills use values typed in Lotus and require confirmation. Navigation requires the user's click, and Lotus blocks links outside the current site origin. During an active task, Lotus reassesses after same-origin SPA route changes, meaningful visible page text/control changes, and confirmed fills (up to six automatic reassessments per minute). A task session stores only the user goal and current site origin in browser session storage. After a full-page navigation Lotus reinjects and offers a **Resume same-site task** button. The session is cleared when Lotus is stopped, the tab closes, or the site origin changes. Lotus does not follow links on the user's behalf.

See the [AI navigator specification](docs/AI_NAVIGATOR_SPEC.md) and [product roadmap](docs/PRODUCT_ROADMAP.md) for the intended agent loop, rating gates, and implementation stages.

Build the extension from `extension/` with `npm run build`. Run repository checks with `npm test`; they cover the demo portal, field safety, mocked OpenAI-agent requests, same-origin task sessions, link proposals, SPA navigation, and in-place page updates. The OpenAI agent is not yet verified against a live public site or real API key.

## Safety and demo rules

- Only use mock or public pages without signing in for the demo.
- Never submit a real payment or use anyone's account.
- The extension uses the user's toolbar activation (`activeTab`) for access and continues only on that same origin. It does not request broad site permissions.
- Irreversible actions require a specific human confirmation and are never triggered by voice alone.
- Describe prompt-injection protection as risk reduction, not a guarantee.

## Git

The `origin` remote is configured. Create and push a first commit after the team reviews the scaffold and agrees on the contracts.
