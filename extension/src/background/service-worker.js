import { isDemoSnapshot } from "../shared/snapshot-validator.js";


chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !tab.url) return;

  try {
    const pageOrigin = getHttpOrigin(tab.url);
    const isLocalFile = new URL(tab.url).protocol === "file:";

    if (!pageOrigin && !isLocalFile) return;

    if (pageOrigin) {
      if (!chrome.permissions?.request) return;


      const originPattern = getOriginPattern(pageOrigin);

      const granted = await chrome.permissions.request({
        origins: [originPattern]
      });

      if (!granted) return;
    }

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["dist/content-script.js"]
    });

  } catch (error) {
    console.error("Lotus could not start on this tab", error);
  }
});


const PLAN_MESSAGE = "LOTUS_REQUEST_LOCAL_PLAN";
const PLAN_ENDPOINT = "http://127.0.0.1:8787/plan";
const AGENT_MESSAGE = "LOTUS_AGENT_TURN";
const AGENT_ENDPOINT = "http://127.0.0.1:8787/agent/turn";
const SESSION_MESSAGE = "LOTUS_AGENT_SESSION";
const sessionKey = tabId => `lotus-agent-session:${tabId}`;

function getHttpOrigin(url) {
  try {
    const parsed = new URL(url);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.origin : null;
  } catch {
    return null;
  }
}

function getOriginPattern(origin) {
  const validOrigin = getHttpOrigin(origin);

  if (!validOrigin) return null;

  const url = new URL(validOrigin);

  return `${url.protocol}//${url.hostname}/*`;
}


async function hasSitePermission(origin) {
  const pattern = getOriginPattern(origin);

  if (!pattern || !chrome.permissions?.contains) {
    return false;
  }

  try {
    return await chrome.permissions.contains({
      origins: [pattern]
    });
  } catch {
    return false;
  }
}


chrome.permissions?.onRemoved?.addListener(async (removed) => {
  if (!removed.origins?.length || !chrome.storage?.session) {
    return;
  }

  const sessions = await chrome.storage.session.get(null);

  for (const [key, session] of Object.entries(sessions)) {
    if (!key.startsWith("lotus-agent-session:")) {
      continue;
    }

    const pattern = getOriginPattern(session?.origin);

    if (
      removed.origins.includes(pattern) ||
      !(await hasSitePermission(session?.origin))
    ) {
      await chrome.storage.session.remove(key);
    }
  }
});

async function handleSessionMessage(message, sender, sendResponse) {
  if (sender.id !== chrome.runtime.id || !sender.tab?.id || !chrome.storage?.session) {
    sendResponse({ ok: false, error: "A Lotus tab session is unavailable." });
    return false;
  }
  const tabId = sender.tab.id;
  const key = sessionKey(tabId);
  if (message.action === "start") {
    const origin = getHttpOrigin(sender.tab.url);
    if (!origin || typeof message.goal !== "string" || !message.goal.trim() || message.goal.length > 500) {
      sendResponse({ ok: false, error: "Same-site resume is available only for a valid website task." });
      return false;
    }
    if (!(await hasSitePermission(origin))) {
      sendResponse({ ok: false, error: "Same-site task sessions require current site access." });
      return false;
    }
    await chrome.storage.session.set({ [key]: { goal: message.goal.trim(), origin } });
    if (!(await hasSitePermission(origin))) {
      await chrome.storage.session.remove(key);
      sendResponse({ ok: false, error: "Same-site task sessions require current site access." });
      return false;
    }
    sendResponse({ ok: true });
    return false;
  }
  if (message.action === "get") {
    const stored = (await chrome.storage.session.get(key))[key];
    const origin = getHttpOrigin(sender.tab.url);
    if (!origin || !(await hasSitePermission(origin))) {
      if (stored) await chrome.storage.session.remove(key);
      sendResponse({ ok: true, session: null });
      return false;
    }
    if (!stored || stored.origin !== origin) {
      if (stored) await chrome.storage.session.remove(key);
      sendResponse({ ok: true, session: null });
      return false;
    }
    sendResponse({ ok: true, session: { goal: stored.goal } });
    return false;
  }
  if (message.action === "stop") {
    await chrome.storage.session.remove(key);
    sendResponse({ ok: true });
    return false;
  }
  sendResponse({ ok: false, error: "Unknown Lotus session operation." });
  return false;
}

chrome.tabs?.onUpdated?.addListener(async (tabId, changeInfo, tab) => {
  if (!chrome.storage?.session) return;
  const key = sessionKey(tabId);
  const stored = (await chrome.storage.session.get(key))[key];
  if (!stored) return;

  const reportedUrl = changeInfo.url || tab.url || tab.pendingUrl;
  if (!reportedUrl) {
    if (changeInfo.status === "complete") {
      await chrome.storage.session.remove(key);
    }
    return;
  }

  const origin = getHttpOrigin(reportedUrl);
  if (!origin || origin !== stored.origin) {
    await chrome.storage.session.remove(key);
    return;
  }

  if (changeInfo.status !== "complete") return;

  const completedOrigin = getHttpOrigin(tab.url || changeInfo.url || tab.pendingUrl);
  if (!completedOrigin || completedOrigin !== stored.origin) {
    await chrome.storage.session.remove(key);
    return;
  }

  if (!(await hasSitePermission(completedOrigin))) {
    await chrome.storage.session.remove(key);
    return;
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["dist/content-script.js"]
    });
  } catch {
    // activeTab allows same-origin continuation; a permission boundary or restricted page ends the session.
    await chrome.storage.session.remove(key);
  }
});

chrome.tabs?.onRemoved?.addListener(tabId => {
  chrome.storage?.session?.remove(sessionKey(tabId));
});

async function handleAgentTurn(message, sender, sendResponse) {
  const origin = getHttpOrigin(sender.tab.url);
  if (!origin || !(await hasSitePermission(origin))) {
    sendResponse({ ok: false, error: "Current site access is required before an AI request can be sent." });
    return;
  }

  const response = await fetch(AGENT_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(message.payload),
    signal: AbortSignal.timeout(22000)
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "The Lotus AI service rejected the request.");
  sendResponse({ ok: true, ...body });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const isPlanRequest = message?.type === PLAN_MESSAGE;
  const isAgentRequest = message?.type === AGENT_MESSAGE;
  const isSessionRequest = message?.type === SESSION_MESSAGE;
  if (!isPlanRequest && !isAgentRequest && !isSessionRequest) return false;

  if (isSessionRequest) {
    handleSessionMessage(message, sender, sendResponse).catch(() => {
      sendResponse({ ok: false, error: "Lotus could not update the task session." });
    });
    return true;
  }

  if (sender.id !== chrome.runtime.id || !sender.tab?.id) {
    sendResponse({ ok: false, error: "Plan requests must come from an active Lotus tab." });
    return false;
  }

  if (isAgentRequest) {
    if (message.payload?.consent !== true) {
      sendResponse({ ok: false, error: "Consent is required before page information is sent to OpenAI." });
      return false;
    }

    handleAgentTurn(message, sender, sendResponse).catch(error => {
      sendResponse({
        ok: false,
        error: error.message || "The Lotus AI service is unavailable."
      });
    });
    return true;
  }

  if (!isDemoSnapshot(message.snapshot)) {
    sendResponse({ ok: false, error: "A sanitized page snapshot is required." });
    return false;
  }

  fetch(PLAN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ snapshot: message.snapshot }),
    signal: AbortSignal.timeout(5000)
  })
    .then(async response => {
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error || "The local plan service rejected the request.");
      }
      sendResponse({ ok: true, plan: body });
    })
    .catch(() => {
      sendResponse({
        ok: false,
        error: "The local Lotus plan service is unavailable. Show the original page to continue."
      });
    });

  return true;
});
