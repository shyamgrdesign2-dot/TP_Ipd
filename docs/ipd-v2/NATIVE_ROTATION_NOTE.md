# Stylus editor rotation: note for the native (iPad app) team

Draft, 09-Dec-2026. Not sent yet. The message names below are a proposal and need agreement before
any code is wired.

## What we need

The IPD Stylus editor (route `/ipd/patient-details/tab-rx`) now works in portrait and landscape.
On iPad, doctors want to turn the device while writing, like Procreate. The rest of the app stays
locked to its current orientation.

So the app should allow rotation only while the Stylus editor is open, and lock it again when the
doctor leaves.

## Why the web page cannot do it

A web page inside a WebView cannot lock or unlock the device orientation (Safari does not support
`screen.orientation.lock`). Only the native shell can change which orientations it allows.

## What the web side already does

When the device turns, the editor page adapts by itself:

- Landscape: full header (Letterhead, Save written, Digitize & Save), pen toolbar on the left.
- Portrait: one split Save button (menu: Save written, Digitize & Save), Letterhead in a three-dots
  menu, pen toolbar along the bottom.
- The "Being filled by" band stays one line and scrolls sideways.
- The canvas refits to the new screen size.

No native work is needed for this part.

## Proposed messages

The web side already posts to the native shell through `sendMessageToParent` in
`src/utils/utils.js`, which calls `window.ReactNativeWebView.postMessage(JSON.stringify({ action, data }))`.
We would post two new actions:

| When | Message | Native action |
|---|---|---|
| The Stylus editor opens | `{ "action": "ipd_stylus_rotation", "data": { "allow": true } }` | Allow portrait and landscape (both landscape sides, portrait upright). |
| The Stylus editor closes (Back, save and leave, route change, unmount) | `{ "action": "ipd_stylus_rotation", "data": { "allow": false } }` | Return to the normal locked orientation. If the device is turned, rotate back. |

Safety on the native side:

- If the WebView reloads or navigates away without the "allow: false" message, the app should lock
  again on its own (for example when the WebView URL no longer contains `/tab-rx`).
- Unknown actions should be ignored, so older app builds keep working.

## Questions for the native team

1. Is `ReactNativeWebView` the bridge in the current iPad build, or does it use
   `window.webkit.messageHandlers`? We will post on whichever you listen to.
2. Is one action with `allow: true | false` fine, or do you prefer two action names?
3. Which orientations should be allowed in the editor: all four, or no upside-down portrait?
4. Which app version would ship this, so the web side can send the message only when supported (or
   simply send it always, since unknown actions are ignored)?

## Web work after agreement

Small: in the v2 Stylus editor, post "allow" on mount and "lock" on unmount through
`sendMessageToParent`. Nothing is wired yet.
