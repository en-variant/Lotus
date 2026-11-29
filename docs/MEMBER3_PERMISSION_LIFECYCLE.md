# Member 3 — Chrome site-permission lifecycle (Issue #16)

## Outcome

The worker permission lifecycle and its manual Chrome checks are complete. Manual task sessions used fictional goals seeded through Chrome DevTools. No live AI requests were made.

## Automated verification

| Check | Result |
| --- | --- |
| Background worker tests | 25/25 passed |
| `node --check extension/src/background/service-worker.js` | Passed |
| `node --check extension/src/background/service-worker.test.mjs` | Passed |
| `git diff --check` | Passed |
| `npm run build --prefix extension` | Passed; esbuild generated a 117 kB bundle |
| Manifest permissions | Unchanged |
| Broad persistent host permissions | None added |

The hidden-destination regression test was run before and after its fix: it failed before the fix because the stored session remained, then passed after the fix.

The full regression suite remains blocked by pre-existing failures independently reproduced at baseline commit `f6d34d4`: the integration test cannot execute the service-worker ES-module import through `vm.runInNewContext`, and the content-script tests hang.

## Manual Chrome results

1. **Extension reload:** No visible service-worker errors.
2. **Permission grant:** For `example.com`, permission changed from false to true and Lotus opened. Chrome did not display a popup.
3. **Permission denial:** For `example.net`, Chrome displayed a permission popup. Denial prevented overlay injection and permission remained false.
4. **Permission revocation:** `chrome.permissions.remove` returned true; `contains` returned false; the fictional stored session was automatically deleted.
5. **Permission regrant:** Refreshing did not reopen Lotus. Clicking Lotus granted access again without a popup. The old session remained deleted.
6. **Same-origin navigation:** Navigating to `https://example.com/?page=2` restored the fictional task and overlay while AI consent remained unchecked.
7. **Cross-origin navigation:** The first manual attempt failed because Chrome withheld the destination URL fields. A regression test reproducing the missing fields failed before the fix and passed afterward. Repeated browser testing confirmed session deletion on `example.org` and no restoration on return to `example.com`. Permission for `example.org` remained false.
8. **Restricted Chrome page:** `chrome://settings` produced no popup, overlay, or new service-worker errors.
9. **Local-file demo:** The original electricity-bill guided overlay rendered successfully. Full backend bill lookup and final console inspection were not verified.

## Implementation

- **Grant and denial:** Toolbar clicks require a tab ID and URL. For HTTP(S), the worker requests an optional origin-scoped permission and injects only after grant.
- **Restricted and missing URLs:** Missing URLs are rejected before injection. Non-HTTP(S), non-file pages (including restricted Chrome pages) are rejected without requesting host access.
- **Revocation cleanup:** `permissions.onRemoved` removes sessions for revoked origins and verifies remaining stored session origins against current permission.
- **Session and AI message enforcement:** Session start and get verify current site permission and fail closed; stale sessions are removed. Start checks permission again after writing to avoid retaining a session if access disappears during creation. Stop remains available without site permission. AI turns require current HTTP(S) permission and explicit consent before `fetch`.
- **Same-origin reinjection:** A completed navigation with a verifiable matching origin and current permission reinjects the content script. The session remains available for same-origin task restoration.
- **Cross-origin and hidden-destination cleanup:** A reported URL change to another origin clears the session immediately. On completion, the worker checks `changeInfo.url`, `tab.url`, then `tab.pendingUrl`. If none identifies the destination, the worker clears the session rather than risk restoring it on an unknown origin. Returning to the former origin cannot restore a deleted session.
- **Local-file compatibility:** `file://` toolbar injection remains allowed without an HTTP(S) host permission. Chrome may require the extension’s “Allow access to file URLs” setting. The guided overlay was verified; full backend lookup was not.
- **Manifest:** Permissions remain `activeTab`, `scripting`, `storage`, localhost host access, and optional HTTP(S) host patterns. No `tabs` permission or broad persistent host permission was added.

## Reproducible checks

Run from the repository root:

```sh
npm run test:background
node --check extension/src/background/service-worker.js
node --check extension/src/background/service-worker.test.mjs
git diff --check
npm run build --prefix extension
```

### Manual Chrome procedure

1. In `chrome://extensions`, enable Developer mode, reload the unpacked Lotus extension, and inspect its service worker for errors.
2. On a public page, click Lotus and observe the site-access flow. Repeat for a separate site and deny access; verify the overlay does not inject and `chrome.permissions.contains` remains false for that origin.
3. With access granted, seed a fictional session in the extension service-worker DevTools console. For the verified test tab, the pattern is:

   ```js
   chrome.storage.session.set({
     "lotus-agent-session:2022487813": {
       goal: "Fictional test task",
       origin: "https://example.com"
     }
   })
   ```

   Confirm it with `chrome.storage.session.get("lotus-agent-session:2022487813")`. Use only a fictional goal.
4. Navigate the same tab to `https://example.com/?page=2`. Expected: same-origin reinjection and task restoration; leave AI consent unchecked and do not start an AI task.
5. Navigate that tab to `https://example.org/` using `chrome.tabs.update`. Wait for completion, inspect the session key, and confirm it is absent. If diagnosing URL visibility, inspect `changeInfo`, `tab.url`, and `tab.pendingUrl` in the worker debugger. Expected: missing destination fields still result in cleanup.
6. Navigate back to `example.com`. Expected: no prior task restoration. Confirm permission for `https://example.org/*` remains false.
7. Revoke a granted origin with `chrome.permissions.remove`; verify it returns true, `contains` returns false, and the session key disappears. Refresh and verify that Lotus does not reopen until the toolbar is clicked again.
8. Click Lotus on `chrome://settings`; expected: no popup, overlay, or new worker error.
9. Enable “Allow access to file URLs,” open the fictional local electricity-bill demo, and click Lotus. Expected: the guided overlay renders without an HTTP(S) permission request. Do not attempt a live AI request; backend lookup remains unverified.

## Known limitations and unverified behavior

- An AI request already in flight is not cancelled when permission is revoked. Data already sent cannot be recalled.
- A narrow permission-check-to-fetch timing window remains.
- If a completed navigation has no verifiable destination URL, the worker deliberately clears the session. This favors security over restoration.
- Full backend bill lookup and final local-demo console inspection were not completed.
- The full regression suite remains blocked as described above; the focused background suite passed.

## Handoff

- **Member 1:** Worker permission and session boundaries have 25 passing focused tests, including the hidden-destination regression. The baseline integration-import failure and content-test hang remain separate blockers.
- **Member 2:** Permission denial occurs before injection, so the overlay cannot report that denial. When an already-open overlay remains after revocation, worker-side session and AI checks reject further protected operations; same-origin restoration requires current site permission.
