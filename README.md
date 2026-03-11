# saasmbs E2E Tests

Playwright E2E tests for the saasmbs workspace application using [iframe-bridge-extension](../iframe-bridge-extension) for cross-origin iframe interaction.

## Setup

1. Install dependencies:
   ```bash
   npm install
   npx playwright install chromium
   ```

2. Copy `.env.example` to `.env` and fill in your values.

3. Run auth setup (one-time, or when session expires):
   ```bash
   npm run auth:setup
   ```
   Log in via Azure AD in the browser window, then press Enter in the terminal.

## Running Tests

```bash
# Headed (visible browser)
npm run test:headed

# Default
npm test
```

## Adding App-Specific Tests

Create a new file in `tests/` importing from the shared fixtures:

```ts
import { test, expect } from "../fixtures/extension";
import { bridgeCommand } from "../helpers/bridge";

test("my app-specific flow", async ({ page }) => {
  // ...
});
```
