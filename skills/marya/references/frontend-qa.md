# Frontend QA — the app's own UI, nothing foreign

## The rule: real UI + read-only probes
**Allowed:**
- Real interactions: click, fill, type, keyboard, accessibility-tree refs.
- Evidence: screenshots, the accessibility snapshot, visible text, console errors, the network log.
- **Read-only** page JS: reading DOM text, `location`, `performance` entries.

**Not allowed:**
- Injected scripts, overlays, banners or test-harness UI.
- Cookie or token injection into the browser. **The user signs in themselves.**
- Stubbing browser APIs (e.g. overriding `navigator.clipboard.writeText`).
  - To verify a copy button: click it, then focus a real input in the same app and paste; read the input's value.
- Writing through page JS. Writes happen through the UI — and on a shared environment only after consent.

## Sign-in
- Open the login page in the automation browser and hand control to the user (most tools have a
  "handoff"/headed mode). Tell them which browser window to use, which account (from the profile's
  `environments.md` → Test accounts — never passwords in chat), and where a local OTP/magic link comes from.
- Resume when they say they're in. Sessions usually survive in the browser profile; if a tab gets closed,
  navigate back rather than signing in again.

## Per acceptance criterion
1. Navigate the way a user would: menu, list, row, detail.
2. Act through the UI only.
3. Assert visible text, with the expected value taken from the North Star or the API.
4. Screenshot to `$RUN/screenshots/<ticket>-<ac>-<page>.png` (if the tool can only write elsewhere, shoot there and copy).
5. Check console errors. Only errors timestamped after the run started count — old tabs leak errors.
   In a shared browser, list the tabs first and ignore hosts other than the one under test.

## App facts
Routes, page structure, quirks (div tables vs grids, rich-text editors in iframes, routes that are
disabled, tenant-by-subdomain) belong in the profile's `environments.md` → App facts. Add to it as you learn.

## Health score
Ticket QA reports pass/fail per acceptance criterion with screenshots. A whole-app sweep only when the user asks.
