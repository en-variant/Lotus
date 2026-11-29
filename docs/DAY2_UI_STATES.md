
# Lotus Day 2 – Overlay UI States

## Purpose

Define clear, accessible messages and user actions for Lotus startup,
AI-data consent, request loading, failures, and recovery.

Chrome site access and Lotus AI-data consent are separate permissions.

If Chrome denies site access and the content script cannot be injected,
Lotus cannot display an overlay message on that page.

## 1. Loading

**Message:** Lotus is preparing your request. Please wait.

**User action:** Wait. Show original page or Stop Lotus remain available.

**Accessibility:** Announce updates through a polite live region.

## 2. AI-data consent

**Message:** Lotus needs your permission before sending the approved,
sanitized page information to an AI service.

**User actions:** Allow AI-data sharing or Decline.

**Decline result:** Do not send the request. Keep the original page available.

**Accessibility:** Explain what data is shared and provide clearly
labelled buttons.

## 3. Local server unavailable

**Message:** Lotus cannot reach its local service right now.

**User actions:** Retry or Show original page.

**Accessibility:** Announce the error and provide a visible error icon
and text.

## 4. Provider rejection

**Message:** The AI service could not process this request.

**User actions:** Retry or Show original page.

**Accessibility:** Announce the failure without exposing private
account information or technical secrets.

## 5. Retrying

**Message:** Retrying your request. Please wait.

**User action:** Wait. Prevent duplicate retry submissions.

**Accessibility:** Use a polite live region and indicate the busy state.

## 6. Retry success

**Message:** Your request was processed successfully.

**User action:** Continue using the available result.

**Accessibility:** Announce success without unexpectedly moving focus.

## 7. Retry failure

**Message:** The retry was unsuccessful. You can try again or return
to the original page.

**User actions:** Retry again or Show original page.

**Accessibility:** Announce the error and preserve keyboard access.

## Consent and retry safety

- Chrome site access is controlled by Chrome.
- AI-data consent is controlled separately by Lotus.
- No AI request may start before valid consent.
- Retry must reuse the existing valid consent decision.
- Retry must not silently create a new consent session.
- Declining consent prevents the request.
- Do not transmit raw consumer account numbers or other sensitive
  personal information.
- Do not expose private data in status messages.

## Persistent controls

Show original page and Stop Lotus must remain available in every
overlay state.

Focus must not be stolen during loading or status updates.

## Verification checklist

- [ ] Seven states have distinct messages.
- [ ] Chrome permission is explained separately from AI consent.
- [ ] Consent decline prevents requests.
- [ ] Retry respects existing consent.
- [ ] Loading and errors are announced.
- [ ] Keyboard focus remains visible.
- [ ] Show original page works.
- [ ] Stop Lotus works.
- [ ] Narrow viewport checked.
- [ ] High contrast checked.
- [ ] Focused UI tests pass.
