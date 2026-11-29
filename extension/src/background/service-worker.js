import { isDemoSnapshot } from "../shared/snapshot-validator.js";
const PLAN_ENDPOINT = "http://127.0.0.1:8787/plan";
function isAllowedSender(sender) {
  if (
    sender.id !== chrome.runtime.id ||
    !sender.tab ||
    sender.frameId !== 0 ||
    typeof sender.url !== "string"
  ) {
    return false;
  }

  try {
    const url = new URL(sender.url);
    const pathname = decodeURIComponent(url.pathname);

    if (url.protocol === "file:") {
      return pathname.endsWith("/demo-portal/index.html");
    }

    const isLocalhost = [
      "localhost",
      "127.0.0.1",
      "[::1]"
    ].includes(url.hostname);

    const isHttp =
      url.protocol === "http:" ||
      url.protocol === "https:";

    const isDemoPath = [
      "/",
      "/demo-portal",
      "/demo-portal/",
      "/demo-portal/index.html"
    ].includes(pathname);

    return isHttp && isLocalhost && isDemoPath;

  } catch {
    return false;
  }
}

async function requestScreenPlan(snapshot) {
  const response = await fetch(PLAN_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
    body: JSON.stringify({
      snapshot: snapshot,
      goal: "Find my electricity bill"
    })
  });

  if (!response.ok) {
    throw new Error(`Plan request failed: ${response.status}`);
  }

  return await response.json();
}
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["dist/content-script.js"]
    });
  } catch (error) {
    console.error("Lotus could not start on this tab", error);
  }
});
chrome.runtime.onMessage.addListener(
  (message, sender, sendResponse) => {

    if (message?.type !== "LOTUS_REQUEST_PLAN") {
      return false;
    }

    if (!isAllowedSender(sender)) {
      sendResponse({
        ok: false,
        error: "Unauthorized request"
      });

      return false;
    }

    if (!isDemoSnapshot(message.snapshot)) {
      sendResponse({
        ok: false,
        error: "Invalid demo snapshot"
      });

      return false;
    }

    requestScreenPlan(message.snapshot)
      .then(plan => {
        sendResponse({
          ok: true,
          plan: plan
        });
      })
      .catch(() => {
        sendResponse({
          ok: false,
          error: "Backend plan request failed"
        });
      });

    return true;
  }
);