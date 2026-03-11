# E2E Pilot

AI-powered E2E test management system with a web UI. Define tests in natural language, let AI generate Playwright scripts, run and monitor them — all from a modern dashboard.

Supports cross-origin iframe testing via [iframe-bridge-extension](../iframe-bridge-extension).

## Setup

1. Install dependencies:
   ```bash
   npm install
   npx playwright install chromium
   ```

2. Copy `.env.example` to `.env` and fill in your values.

3. Start the UI:
   ```bash
   npm run dev
   ```

4. Open http://localhost:3000 and configure your AI provider in Settings.

## Quick Start

1. Create a **Test Block** (target website + auth config)
2. Add a **Scope** (specific app/page to test)
3. Add a **Section** (feature area)
4. Add **Test Cases** with free-text descriptions
5. Click **Generate Code** — AI creates Playwright scripts
6. Click **Run** — watch results in real-time

## Auth Setup

For sites requiring authentication, run the auth setup from the block detail page. This opens a browser for manual login and saves the session for test reuse.
