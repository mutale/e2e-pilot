# E2E Testing Design — saasmbs-e2e

## Overview

Standalone Playwright project for E2E testing the workspace application at `demo.saasmbs.com` using the `iframe-bridge-extension` to interact with cross-origin iframe-hosted applications.

## Architecture

### Project Structure

```
~/projects/saasmbs-e2e/
├── playwright.config.ts
├── .env                              # BASE_URL, APP_NAME, LOCATION_NAME, EXTENSION_PATH
├── .env.example
├── package.json
├── tsconfig.json
├── auth/
│   ├── setup-auth.ts                 # Manual login → save auth state
│   └── storage-state.json            # (gitignored)
├── fixtures/
│   └── extension.ts                  # Custom fixture: persistent context + extension + auth
├── helpers/
│   └── bridge.ts                     # enableBridge(), bridgeCommand(), selectApp(), selectLocation()
├── tests/
│   ├── bridge-verification.spec.ts   # Generic bridge tests
│   └── [app-specific].spec.ts        # Future app-specific flows
```

### Dependencies

- `@playwright/test` — test runner
- `dotenv` — load `.env` config
- `iframe-bridge-extension` — loaded as unpacked extension via `EXTENSION_PATH`

## Auth Flow

1. Run `npx tsx auth/setup-auth.ts`
2. Chrome launches with extension (no auth state)
3. Navigates to `demo.saasmbs.com` → Azure AD login appears
4. User logs in manually
5. Script waits for redirect back to workspace
6. Saves cookies + localStorage to `auth/storage-state.json`
7. Browser closes

During test runs, `storage-state.json` is loaded into the persistent context. Re-run setup if auth expires.

## Test Lifecycle

```
1. Launch Chrome with extension + auth state
2. Navigate to BASE_URL
3. Select LOCATION_NAME from locations dropdown (top-right)
4. Open waffle menu (top-left) → click APP_NAME
5. Wait for URL change (app permalink) + iframe load
6. Navigate to extension popup → click "Enable Bridge"
7. Wait for bridge to report active
8. Run test actions via postMessage → bridge → iframe
9. Assertions on results
10. Teardown
```

## Bridge Interaction

Tests communicate with iframes through `postMessage`, the same mechanism MCP tools use:

```ts
const result = await page.evaluate(({ action, selector }) => {
  return new Promise(resolve => {
    window.addEventListener('message', function handler(e) {
      if (e.data?.type === 'BRIDGE_RESPONSE') {
        window.removeEventListener('message', handler);
        resolve(e.data);
      }
    });
    window.postMessage({
      type: 'BRIDGE_COMMAND',
      action,
      selector,
      targetFrame: 0
    }, '*');
  });
}, { action: 'getText', selector: 'body' });
```

### Helper Functions (`helpers/bridge.ts`)

- `bridgeCommand(page, action, params)` — send command, await response
- `enableBridge(page, extensionId)` — navigate to popup, click enable, navigate back
- `selectApp(page, appName)` — open waffle menu, click app tile
- `selectLocation(page, locationName)` — open locations dropdown, select by name
- `waitForBridge(page)` — poll until bridge reports active

## Extension Popup Interaction

Playwright navigates to `chrome-extension://<extension-id>/popup.html` as a regular page to interact with the popup. The extension ID is stable for unpacked extensions loaded from the same path.

## Test Layers

### Layer 1: Bridge Verification (generic)

Confirms the bridge works against whatever app is loaded:
- Bridge activates and reports iframes
- `click` — click element in iframe
- `getText` — read text from iframe DOM
- `type` — type into input inside iframe
- `querySelector` — query elements
- `evaluate` — execute JS in iframe context
- `snapshot` — DOM snapshot

### Layer 2: App-Specific Flows (future)

App-specific test suites added per application, importing the same fixtures and helpers.

## Configuration

Single target per run via `.env`:

```env
BASE_URL=https://demo.saasmbs.com
APP_NAME=MyApp
LOCATION_NAME=MyLocation
EXTENSION_PATH=~/projects/iframe-bridge-extension
```

## Technical Decisions

| Decision | Rationale |
|----------|-----------|
| Separate project | Extension E2E ≠ app E2E; different concerns |
| Playwright | Best extension support, built-in test runner, auth state mgmt |
| Persistent context | Required for loading unpacked Chrome extensions |
| Stored auth state | Avoids Azure AD login automation; reliable, fast |
| postMessage for bridge | Same mechanism MCP tools use; no internal coupling |
| Single target config | Simple; one app + location per run |
