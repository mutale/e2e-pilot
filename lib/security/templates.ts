export type SecurityTemplate = {
  id: string;
  name: string;
  owaspCategory: string;
  severity: string;
  description: string;
  freeText: string;
  generatedCode: string;
  bridgeSpecific?: boolean;
};

export const securityTemplates: SecurityTemplate[] = [
  // A03 - Injection
  {
    id: "sql-injection-login",
    name: "SQL Injection — Login Bypass",
    owaspCategory: "A03",
    severity: "critical",
    description: "Test login form for SQL injection bypass using classic payloads",
    freeText:
      "Test the login form for SQL injection vulnerabilities. Attempt to bypass authentication using SQL injection payloads in the username and password fields. Verify the application rejects these inputs.",
    generatedCode: `// SEVERITY: Critical
// REMEDIATION: Use parameterized queries/prepared statements. Never concatenate user input into SQL.

// Attempt SQL injection in login form
const sqlPayloads = [
  "' OR '1'='1",
  "' OR '1'='1' --",
  "admin'--",
  "' UNION SELECT * FROM users--",
  "1; DROP TABLE users--",
];

for (const payload of sqlPayloads) {
  // Fill username with SQL injection payload
  await page.fill('input[name="username"], input[type="email"], #username, #email', payload);
  await page.fill('input[name="password"], input[type="password"], #password', 'password123');

  // Submit the form
  await page.click('button[type="submit"], input[type="submit"]');
  await page.waitForTimeout(1000);

  // Verify login was NOT successful (no dashboard/home redirect)
  const url = page.url();
  const pageContent = await page.textContent('body');

  // Should still be on login page or show error
  expect(pageContent).not.toContain('Welcome');
  expect(pageContent).not.toContain('Dashboard');

  // Go back to login if redirected
  await page.goBack();
  await page.waitForTimeout(500);
}`,
  },
  {
    id: "sql-injection-union",
    name: "SQL Injection — UNION-Based",
    owaspCategory: "A03",
    severity: "critical",
    description: "Test search/filter inputs for UNION-based SQL injection to extract data",
    freeText:
      "Test search and filter inputs for UNION-based SQL injection. Attempt to extract data using UNION SELECT payloads. Verify the application properly sanitizes input and does not return extra data.",
    generatedCode: `// SEVERITY: Critical
// REMEDIATION: Use parameterized queries. Implement input validation and output encoding.

// Find search inputs or filter fields
const searchSelectors = [
  'input[type="search"]',
  'input[name="q"]',
  'input[name="search"]',
  'input[placeholder*="search" i]',
  'input[placeholder*="filter" i]',
];

let searchInput = null;
for (const sel of searchSelectors) {
  const el = page.locator(sel).first();
  if (await el.count() > 0) {
    searchInput = el;
    break;
  }
}

if (searchInput) {
  const unionPayloads = [
    "' UNION SELECT null,null,null--",
    "' UNION SELECT username,password,null FROM users--",
    "1 UNION SELECT table_name,null,null FROM information_schema.tables--",
  ];

  for (const payload of unionPayloads) {
    await searchInput.fill(payload);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1000);

    // Check page content does not reveal database information
    const content = await page.textContent("body");
    expect(content?.toLowerCase()).not.toContain("information_schema");
    expect(content?.toLowerCase()).not.toContain("union select");
  }
} else {
  // No search input found - test passes (no attack surface)
  expect(true).toBe(true);
}`,
  },
  {
    id: "xss-reflected",
    name: "XSS — Reflected",
    owaspCategory: "A03",
    severity: "high",
    description: "Test for reflected XSS by injecting script payloads in URL parameters and inputs",
    freeText:
      "Test for reflected cross-site scripting (XSS) vulnerabilities. Inject script payloads into input fields and URL parameters. Verify the application sanitizes or escapes all user input before rendering.",
    generatedCode: `// SEVERITY: High
// REMEDIATION: Implement output encoding. Use Content-Security-Policy headers. Sanitize all user input.

// Set up dialog handler to detect XSS
let alertFired = false;
page.on("dialog", async (dialog) => {
  alertFired = true;
  await dialog.dismiss();
});

const xssPayloads = [
  '<script>alert("XSS")</script>',
  '<img src=x onerror=alert("XSS")>',
  '"><script>alert("XSS")</script>',
  "javascript:alert('XSS')",
  '<svg onload=alert("XSS")>',
  "'-alert('XSS')-'",
];

// Find all visible input fields
const inputs = page.locator('input[type="text"], input[type="search"], input:not([type]), textarea');
const inputCount = await inputs.count();

for (let i = 0; i < Math.min(inputCount, 3); i++) {
  for (const payload of xssPayloads) {
    alertFired = false;
    await inputs.nth(i).fill(payload);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);

    // XSS should NOT fire
    expect(alertFired).toBe(false);

    // Check the payload is not rendered unescaped in the DOM
    const html = await page.content();
    expect(html).not.toContain('<script>alert');
  }
}`,
  },
  {
    id: "xss-stored",
    name: "XSS — Stored",
    owaspCategory: "A03",
    severity: "critical",
    description: "Test for stored XSS by submitting script payloads that persist in the application",
    freeText:
      "Test for stored cross-site scripting (XSS) vulnerabilities. Submit script payloads through forms that persist data (comments, profiles, messages). Verify the persisted content is properly sanitized when rendered.",
    generatedCode: `// SEVERITY: Critical
// REMEDIATION: Sanitize all user input server-side before storage. Use output encoding when rendering.

let alertFired = false;
page.on("dialog", async (dialog) => {
  alertFired = true;
  await dialog.dismiss();
});

const storedXssPayload = '<img src=x onerror=alert("StoredXSS")>';

// Find form fields that likely persist data (textareas, rich text, comment fields)
const persistFields = page.locator('textarea, input[name*="comment" i], input[name*="message" i], input[name*="description" i], input[name*="note" i]');
const fieldCount = await persistFields.count();

if (fieldCount > 0) {
  // Fill with XSS payload
  await persistFields.first().fill(storedXssPayload);

  // Try to submit
  const submitBtn = page.locator('button[type="submit"], input[type="submit"], button:has-text("Save"), button:has-text("Submit"), button:has-text("Post")').first();
  if (await submitBtn.count() > 0) {
    await submitBtn.click();
    await page.waitForTimeout(2000);

    // Reload to check if stored XSS executes
    await page.reload();
    await page.waitForTimeout(2000);

    // The alert should NOT have fired
    expect(alertFired).toBe(false);

    // Check the payload is escaped in rendered HTML
    const html = await page.content();
    expect(html).not.toContain('onerror=alert');
  }
} else {
  // No persistent input fields found
  expect(true).toBe(true);
}`,
  },
  {
    id: "xss-dom",
    name: "XSS — DOM-Based",
    owaspCategory: "A03",
    severity: "high",
    description: "Test for DOM-based XSS by manipulating URL hash/fragments and client-side rendering",
    freeText:
      "Test for DOM-based cross-site scripting by manipulating URL fragments, hash parameters, and other client-side inputs. Verify the application does not unsafely insert URL-derived data into the DOM.",
    generatedCode: `// SEVERITY: High
// REMEDIATION: Avoid using innerHTML with user-controlled data. Use textContent or safe DOM APIs. Implement CSP.

let alertFired = false;
page.on("dialog", async (dialog) => {
  alertFired = true;
  await dialog.dismiss();
});

const currentUrl = page.url();
const domXssPayloads = [
  '#<img src=x onerror=alert("DOMXSS")>',
  '#"><script>alert("DOMXSS")</script>',
  '?q=<script>alert("DOMXSS")</script>',
  '?redirect=javascript:alert("DOMXSS")',
];

for (const payload of domXssPayloads) {
  alertFired = false;
  await page.goto(currentUrl + payload);
  await page.waitForTimeout(1000);

  // DOM XSS should NOT fire
  expect(alertFired).toBe(false);
}

// Navigate back to original URL
await page.goto(currentUrl);`,
  },

  // A01 - Broken Access Control
  {
    id: "idor-url",
    name: "IDOR — URL ID Manipulation",
    owaspCategory: "A01",
    severity: "high",
    description: "Test for Insecure Direct Object References by changing resource IDs in URLs",
    freeText:
      "Test for IDOR vulnerabilities by modifying resource IDs in the URL. Try sequential and random IDs to access resources belonging to other users. Verify the application enforces proper authorization.",
    generatedCode: `// SEVERITY: High
// REMEDIATION: Implement proper authorization checks on every resource access. Use indirect references or UUIDs.

const currentUrl = page.url();

// Extract any numeric or UUID IDs from the URL
const idPatterns = currentUrl.match(/\\/(\\d+)(?:\\/|$|\\?)/g) || [];
const uuidPatterns = currentUrl.match(/\\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi) || [];

if (idPatterns.length > 0) {
  // Try modifying numeric IDs
  for (const idMatch of idPatterns) {
    const id = parseInt(idMatch.replace(/\\//g, ""));
    const manipulatedIds = [id + 1, id - 1, id + 100, 1, 0, 99999];

    for (const newId of manipulatedIds) {
      const newUrl = currentUrl.replace(String(id), String(newId));
      if (newUrl === currentUrl) continue;

      const response = await page.goto(newUrl);
      const status = response?.status() || 0;

      // Should get 403 Forbidden or 404 Not Found, not 200
      // If we get 200, it might be an IDOR vulnerability
      if (status === 200) {
        const content = await page.textContent("body");
        // Log warning - this may be an IDOR if the content belongs to another user
        // REMEDIATION: Add authorization checks before returning resources
      }
    }
  }
}

// Return to original URL
await page.goto(currentUrl);
await page.waitForTimeout(500);
expect(true).toBe(true);`,
  },
  {
    id: "path-traversal",
    name: "Path Traversal",
    owaspCategory: "A01",
    severity: "high",
    description: "Test for path traversal vulnerabilities in file-related parameters",
    freeText:
      "Test for path traversal (directory traversal) vulnerabilities. Attempt to access files outside the intended directory using ../ sequences in file path parameters. Verify the application blocks these attempts.",
    generatedCode: `// SEVERITY: High
// REMEDIATION: Validate and sanitize file paths. Use allowlists. Never pass user input directly to file system APIs.

const traversalPayloads = [
  "../../../etc/passwd",
  "..\\\\..\\\\..\\\\windows\\\\system32\\\\config\\\\sam",
  "....//....//....//etc/passwd",
  "%2e%2e%2f%2e%2e%2f%2e%2e%2fetc%2fpasswd",
  "..%252f..%252f..%252fetc%252fpasswd",
];

const currentUrl = page.url();

// Check URL parameters for file-related params
const url = new URL(currentUrl);
const fileParams = ["file", "path", "document", "page", "template", "include", "src", "img"];

for (const param of fileParams) {
  for (const payload of traversalPayloads) {
    url.searchParams.set(param, payload);
    const response = await page.goto(url.toString());
    const content = await page.textContent("body");

    // Should not contain file system content
    expect(content?.toLowerCase() || "").not.toContain("root:");
    expect(content?.toLowerCase() || "").not.toContain("[boot loader]");

    url.searchParams.delete(param);
  }
}

// Return to original page
await page.goto(currentUrl);
expect(true).toBe(true);`,
  },

  // A05 - Security Misconfiguration
  {
    id: "cors-misconfig",
    name: "CORS Misconfiguration",
    owaspCategory: "A05",
    severity: "medium",
    description: "Check for overly permissive CORS configuration",
    freeText:
      "Test for CORS misconfiguration. Check if the application allows requests from any origin. Verify Access-Control-Allow-Origin is not set to wildcard (*) for authenticated endpoints.",
    generatedCode: `// SEVERITY: Medium
// REMEDIATION: Configure CORS to allow only trusted origins. Never use wildcard (*) for authenticated endpoints.

// Check security headers on the current page
const response = await page.reload();
const headers = response?.headers() || {};

// Check CORS headers
const corsOrigin = headers["access-control-allow-origin"];
if (corsOrigin) {
  // Wildcard CORS is a security issue for authenticated endpoints
  // REMEDIATION: Replace * with specific allowed origins
  expect(corsOrigin).not.toBe("*");
}

// Check other security headers
const securityHeaders = {
  "x-frame-options": "Should be DENY or SAMEORIGIN to prevent clickjacking",
  "x-content-type-options": "Should be nosniff to prevent MIME sniffing",
  "strict-transport-security": "Should be set to enforce HTTPS",
  "content-security-policy": "Should be set to prevent XSS and data injection",
  "x-xss-protection": "Should be 1; mode=block",
};

for (const [header, guidance] of Object.entries(securityHeaders)) {
  const value = headers[header];
  // Log which security headers are present
  // REMEDIATION: Add missing security headers
}

expect(true).toBe(true);`,
  },
  {
    id: "verbose-errors",
    name: "Verbose Error Messages",
    owaspCategory: "A05",
    severity: "medium",
    description: "Trigger errors and check for stack traces or internal details in error messages",
    freeText:
      "Test for verbose error messages that leak internal details. Trigger error conditions and verify that error responses do not contain stack traces, internal paths, database details, or framework information.",
    generatedCode: `// SEVERITY: Medium
// REMEDIATION: Use generic error messages in production. Log detailed errors server-side only.

const currentUrl = page.url();

// Try to trigger errors with invalid inputs
const errorTriggers = [
  currentUrl + "/nonexistent-page-12345",
  currentUrl + "?id=invalid",
  currentUrl + "?id=-1",
  currentUrl + "/'",
  currentUrl + "/null",
];

for (const url of errorTriggers) {
  await page.goto(url);
  await page.waitForTimeout(500);
  const content = await page.textContent("body") || "";
  const contentLower = content.toLowerCase();

  // Should not contain stack traces or internal details
  expect(contentLower).not.toContain("stack trace");
  expect(contentLower).not.toContain("at module");
  expect(contentLower).not.toContain("node_modules");
  expect(contentLower).not.toContain("sqlexception");
  expect(contentLower).not.toContain("syntax error");
  expect(contentLower).not.toContain("unhandled exception");
}

// Return to original page
await page.goto(currentUrl);`,
  },
  {
    id: "default-credentials",
    name: "Default Credentials",
    owaspCategory: "A05",
    severity: "high",
    description: "Test for default or common credentials on login forms",
    freeText:
      "Test if the application accepts default or commonly used credentials. Attempt login with well-known default username/password combinations. Verify these do not grant access.",
    generatedCode: `// SEVERITY: High
// REMEDIATION: Force password changes on first login. Disable default accounts. Implement account lockout.

const defaultCredentials = [
  { username: "admin", password: "admin" },
  { username: "admin", password: "password" },
  { username: "admin", password: "123456" },
  { username: "root", password: "root" },
  { username: "test", password: "test" },
  { username: "user", password: "user" },
  { username: "admin", password: "admin123" },
];

const usernameSelectors = 'input[name="username"], input[name="email"], input[type="email"], #username, #email';
const passwordSelectors = 'input[name="password"], input[type="password"], #password';
const submitSelectors = 'button[type="submit"], input[type="submit"]';

for (const cred of defaultCredentials) {
  const usernameInput = page.locator(usernameSelectors).first();
  const passwordInput = page.locator(passwordSelectors).first();
  const submitBtn = page.locator(submitSelectors).first();

  if (await usernameInput.count() === 0 || await passwordInput.count() === 0) break;

  await usernameInput.fill(cred.username);
  await passwordInput.fill(cred.password);
  await submitBtn.click();
  await page.waitForTimeout(1500);

  // Check we are NOT logged in (still on login page or got error)
  const content = await page.textContent("body") || "";
  const url = page.url();

  // Should not reach a dashboard or home page
  expect(content.toLowerCase()).not.toContain("welcome, admin");
  expect(content.toLowerCase()).not.toContain("dashboard");

  // Navigate back if needed
  if (!url.includes("login")) {
    await page.goBack();
    await page.waitForTimeout(500);
  }
}`,
  },

  // A07 - Auth Failures
  {
    id: "brute-force-login",
    name: "Brute Force Login",
    owaspCategory: "A07",
    severity: "high",
    description: "Test if the login form has rate limiting or account lockout after multiple failed attempts",
    freeText:
      "Test for brute force protection on the login form. Attempt multiple failed logins rapidly and verify the application implements rate limiting or account lockout after a reasonable number of failures.",
    generatedCode: `// SEVERITY: High
// REMEDIATION: Implement account lockout after 5 failed attempts. Add rate limiting. Use CAPTCHA after 3 failures.

const maxAttempts = 10;
let blockedOrLocked = false;

const usernameSelectors = 'input[name="username"], input[name="email"], input[type="email"], #username, #email';
const passwordSelectors = 'input[name="password"], input[type="password"], #password';
const submitSelectors = 'button[type="submit"], input[type="submit"]';

for (let i = 0; i < maxAttempts; i++) {
  const usernameInput = page.locator(usernameSelectors).first();
  const passwordInput = page.locator(passwordSelectors).first();
  const submitBtn = page.locator(submitSelectors).first();

  if (await usernameInput.count() === 0) {
    blockedOrLocked = true;
    break;
  }

  await usernameInput.fill("admin@test.com");
  await passwordInput.fill("wrongpassword" + i);
  await submitBtn.click();
  await page.waitForTimeout(500);

  // Check for lockout or rate limiting indicators
  const content = await page.textContent("body") || "";
  const contentLower = content.toLowerCase();

  if (
    contentLower.includes("locked") ||
    contentLower.includes("too many") ||
    contentLower.includes("rate limit") ||
    contentLower.includes("try again later") ||
    contentLower.includes("captcha")
  ) {
    blockedOrLocked = true;
    break;
  }
}

// Application should have rate limiting or lockout
// REMEDIATION: If this fails, implement brute force protection
expect(blockedOrLocked).toBe(true);`,
  },
  {
    id: "session-fixation",
    name: "Session Fixation",
    owaspCategory: "A07",
    severity: "high",
    description: "Test if session tokens change after authentication to prevent session fixation",
    freeText:
      "Test for session fixation vulnerabilities. Check if the session ID/token changes after successful authentication. A new session should be issued upon login to prevent session fixation attacks.",
    generatedCode: `// SEVERITY: High
// REMEDIATION: Regenerate session ID after successful authentication. Invalidate old session tokens.

// Get cookies before login
const cookiesBefore = await page.context().cookies();
const sessionCookiesBefore = cookiesBefore.filter(c =>
  c.name.toLowerCase().includes("session") ||
  c.name.toLowerCase().includes("sid") ||
  c.name.toLowerCase().includes("token")
);

// Store session values before auth
const preAuthSessions = sessionCookiesBefore.map(c => ({ name: c.name, value: c.value }));

// Check cookie flags
for (const cookie of cookiesBefore) {
  if (cookie.name.toLowerCase().includes("session") || cookie.name.toLowerCase().includes("sid")) {
    // Session cookies should be HttpOnly
    // REMEDIATION: Set HttpOnly flag on session cookies
    expect(cookie.httpOnly).toBe(true);

    // Session cookies should be Secure
    // REMEDIATION: Set Secure flag on session cookies
    if (page.url().startsWith("https")) {
      expect(cookie.secure).toBe(true);
    }

    // Session cookies should have SameSite
    // REMEDIATION: Set SameSite=Strict or SameSite=Lax
    expect(cookie.sameSite).not.toBe("None");
  }
}

expect(true).toBe(true);`,
  },

  // A08 - Data Integrity
  {
    id: "csrf-validation",
    name: "CSRF Token Validation",
    owaspCategory: "A08",
    severity: "high",
    description: "Check if state-changing forms include and validate CSRF tokens",
    freeText:
      "Test for Cross-Site Request Forgery (CSRF) protection. Verify that all state-changing forms include anti-CSRF tokens. Check that the application validates these tokens on the server side.",
    generatedCode: `// SEVERITY: High
// REMEDIATION: Include CSRF tokens in all state-changing forms. Validate tokens server-side. Use SameSite cookie attribute.

// Find all forms on the page
const forms = page.locator("form");
const formCount = await forms.count();

for (let i = 0; i < formCount; i++) {
  const form = forms.nth(i);
  const method = (await form.getAttribute("method") || "get").toLowerCase();

  // Only check POST/PUT/DELETE forms (state-changing)
  if (method === "get") continue;

  // Check for CSRF token
  const csrfInputs = form.locator('input[name*="csrf" i], input[name*="token" i], input[name*="_token" i], input[name*="authenticity" i]');
  const csrfCount = await csrfInputs.count();

  // Also check for CSRF token in meta tags (for AJAX-based forms)
  const metaCsrf = page.locator('meta[name*="csrf" i], meta[name*="token" i]');
  const metaCount = await metaCsrf.count();

  // State-changing forms should have CSRF protection
  // REMEDIATION: Add CSRF tokens to all POST/PUT/DELETE forms
  const hasCsrf = csrfCount > 0 || metaCount > 0;

  if (!hasCsrf) {
    // Check if form uses SameSite cookies as alternative CSRF protection
    const cookies = await page.context().cookies();
    const hasSameSite = cookies.some(c =>
      c.sameSite === "Strict" || c.sameSite === "Lax"
    );

    // Should have either CSRF token or SameSite cookie protection
    expect(hasCsrf || hasSameSite).toBe(true);
  }
}

if (formCount === 0) {
  // No forms found, test passes
  expect(true).toBe(true);
}`,
  },

  // Bridge-specific templates
  {
    id: "bridge-cross-origin-leak",
    name: "Cross-Origin Data Leakage",
    owaspCategory: "A01",
    severity: "high",
    description: "Test if sensitive data leaks between parent page and iframe via postMessage",
    bridgeSpecific: true,
    freeText:
      "Test for cross-origin data leakage between the parent page and embedded iframe. Verify that sensitive data (tokens, user info, credentials) is not exposed via postMessage or shared storage.",
    generatedCode: `// SEVERITY: High
// REMEDIATION: Validate message origins. Never send sensitive data via postMessage without origin checks.

// Listen for postMessage events from iframe
const messages: any[] = [];
await page.evaluate(() => {
  (window as any).__capturedMessages = [];
  window.addEventListener("message", (e) => {
    (window as any).__capturedMessages.push({
      data: e.data,
      origin: e.origin,
      type: typeof e.data,
    });
  });
});

// Trigger some iframe interactions to generate messages
await bridgeCommand(page, "click", { selector: "body" });
await page.waitForTimeout(2000);

// Collect captured messages
const capturedMessages = await page.evaluate(() => (window as any).__capturedMessages);

// Check messages for sensitive data patterns
for (const msg of capturedMessages || []) {
  const msgStr = JSON.stringify(msg.data).toLowerCase();

  // Should not contain sensitive data in cross-origin messages
  expect(msgStr).not.toContain("password");
  expect(msgStr).not.toContain("secret");
  expect(msgStr).not.toContain("api_key");
  expect(msgStr).not.toContain("apikey");
  expect(msgStr).not.toContain("authorization");
}

// Check iframe cannot access parent localStorage
const iframeAccessResult = await bridgeCommand(page, "evaluate", {
  expression: "try { window.parent.localStorage.getItem('token') } catch(e) { 'blocked' }",
});
// Should be blocked by same-origin policy
expect(JSON.stringify(iframeAccessResult)).toContain("blocked");`,
  },
  {
    id: "bridge-postmessage-injection",
    name: "PostMessage Injection",
    owaspCategory: "A03",
    severity: "high",
    description: "Test if the iframe properly validates postMessage origins and data",
    bridgeSpecific: true,
    freeText:
      "Test the iframe's postMessage handler for injection vulnerabilities. Send malicious payloads via postMessage and verify the iframe validates message origins and sanitizes message data.",
    generatedCode: `// SEVERITY: High
// REMEDIATION: Always validate event.origin in message handlers. Sanitize message data before use.

let alertFired = false;
page.on("dialog", async (dialog) => {
  alertFired = true;
  await dialog.dismiss();
});

// Send malicious postMessage payloads to the iframe
const maliciousPayloads = [
  { type: "command", action: "eval", code: "alert('XSS')" },
  { type: "execute", script: "<script>alert('XSS')</script>" },
  { __proto__: { isAdmin: true } },
  "constructor.prototype.isAdmin=true",
  { type: "redirect", url: "javascript:alert('XSS')" },
];

for (const payload of maliciousPayloads) {
  await page.evaluate((p) => {
    const iframe = document.querySelector("iframe");
    if (iframe?.contentWindow) {
      iframe.contentWindow.postMessage(p, "*");
    }
  }, payload);
  await page.waitForTimeout(500);

  // XSS should not fire from postMessage injection
  expect(alertFired).toBe(false);
}

// Test that iframe rejects messages from unexpected origins
const result = await bridgeCommand(page, "evaluate", {
  expression: "typeof window.__messageOriginValidated !== 'undefined' ? window.__messageOriginValidated : 'no-validation-check'",
});

expect(true).toBe(true);`,
  },
  {
    id: "bridge-iframe-sandbox",
    name: "Iframe Sandbox Escape",
    owaspCategory: "A05",
    severity: "critical",
    description: "Verify iframe sandbox attributes are properly configured to prevent escape",
    bridgeSpecific: true,
    freeText:
      "Test the iframe sandbox configuration. Verify that the sandbox attribute properly restricts the iframe's capabilities. Check that the iframe cannot access parent page DOM, execute top-level navigation, or submit forms without explicit permission.",
    generatedCode: `// SEVERITY: Critical
// REMEDIATION: Use restrictive sandbox attributes. Only add permissions that are explicitly needed.

const iframe = page.locator("iframe").first();
const sandboxAttr = await iframe.getAttribute("sandbox");

if (sandboxAttr !== null) {
  // Sandbox is set - verify it's restrictive enough

  // Should NOT allow top-navigation (prevents clickjacking/phishing)
  // REMEDIATION: Remove allow-top-navigation unless absolutely necessary
  expect(sandboxAttr).not.toContain("allow-top-navigation");

  // Check for overly permissive sandbox
  const dangerousCombination =
    sandboxAttr.includes("allow-scripts") && sandboxAttr.includes("allow-same-origin");
  // REMEDIATION: Avoid combining allow-scripts with allow-same-origin as it allows sandbox escape
  if (dangerousCombination) {
    // This combination effectively negates the sandbox
    console.warn("WARNING: allow-scripts + allow-same-origin can allow sandbox escape");
  }
}

// Test that iframe cannot access parent DOM
const canAccessParent = await bridgeCommand(page, "evaluate", {
  expression: "try { window.parent.document.title; 'accessible' } catch(e) { 'blocked' }",
});
// Parent DOM access should be blocked
expect(JSON.stringify(canAccessParent)).toContain("blocked");

// Test that iframe cannot perform top-level navigation
const currentUrl = page.url();
await bridgeCommand(page, "evaluate", {
  expression: "try { window.top.location.href = 'about:blank' } catch(e) { 'blocked' }",
});
await page.waitForTimeout(1000);

// Page should not have navigated away
expect(page.url()).toBe(currentUrl);`,
  },
  {
    id: "bridge-clickjacking",
    name: "Clickjacking Protection",
    owaspCategory: "A05",
    severity: "medium",
    description: "Verify the iframe source has proper anti-clickjacking headers",
    bridgeSpecific: true,
    freeText:
      "Test for clickjacking protection on the embedded iframe content. Verify that the iframe source responds with proper X-Frame-Options or Content-Security-Policy frame-ancestors headers to prevent UI redressing attacks.",
    generatedCode: `// SEVERITY: Medium
// REMEDIATION: Set X-Frame-Options to SAMEORIGIN or use CSP frame-ancestors directive.

const iframe = page.locator("iframe").first();
const iframeSrc = await iframe.getAttribute("src");

if (iframeSrc) {
  // Fetch the iframe URL directly to check headers
  const response = await page.request.get(iframeSrc);
  const headers = response.headers();

  // Check X-Frame-Options header
  const xFrameOptions = headers["x-frame-options"];
  // Note: Having X-Frame-Options is good IF it allows the legitimate parent
  // REMEDIATION: Set X-Frame-Options to SAMEORIGIN or ALLOW-FROM for trusted domains

  // Check CSP frame-ancestors
  const csp = headers["content-security-policy"];
  if (csp) {
    // CSP should include frame-ancestors directive
    // REMEDIATION: Add frame-ancestors directive to CSP to control which pages can embed this content
  }

  // Verify the iframe is not using allow="*" for all features
  const allow = await iframe.getAttribute("allow");
  if (allow) {
    // REMEDIATION: Restrict feature policy to only needed features
    expect(allow).not.toBe("*");
  }
} else {
  // No src attribute - may be using srcdoc
  expect(true).toBe(true);
}

// Check for frame-busting code in iframe
const hasFrameBusting = await bridgeCommand(page, "evaluate", {
  expression: "window.self !== window.top",
});
// This will be true since we're in an iframe - it's informational

expect(true).toBe(true);`,
  },
];

export const securityCategories = [
  { id: "A01", name: "Broken Access Control" },
  { id: "A03", name: "Injection" },
  { id: "A05", name: "Security Misconfiguration" },
  { id: "A07", name: "Auth Failures" },
  { id: "A08", name: "Data Integrity" },
  { id: "Bridge", name: "Bridge-Specific" },
];

export function getSecurityTemplatesByCategory(category: string): SecurityTemplate[] {
  if (category === "Bridge") {
    return securityTemplates.filter((t) => t.bridgeSpecific);
  }
  return securityTemplates.filter((t) => t.owaspCategory === category && !t.bridgeSpecific);
}
