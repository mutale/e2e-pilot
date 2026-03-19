export function buildSecurityPrompt(opts: {
  startUrl: string;
  navigationSteps: string;
  useBridge: boolean;
  sectionDescription: string;
  testTarget: string;
  owaspCategory: string;
  frameIndex?: number;
}): string {
  const owaspKnowledge = getOwaspKnowledge(opts.owaspCategory);
  const targetContext = getTargetContext(opts.testTarget, opts.useBridge);
  const bridgeAttackVectors = opts.useBridge ? getBridgeAttackVectors() : "";

  return `You are a security-focused Playwright test code generator. Generate ONLY the test body code (no imports, no test wrapper).

The code will be inserted inside a Playwright test function with these variables available:
- \`page\` — Playwright Page object (already navigated to the app, auth loaded)
- \`expect\` — Playwright expect function
- \`bridgeCommand(page, action, params)\` — sends a command to an iframe via the bridge extension

## Context
- Start URL: ${opts.startUrl}
- Navigation to reach the app: ${opts.navigationSteps}
- Bridge enabled: ${opts.useBridge}
- Section: ${opts.sectionDescription}
- Test Target: ${opts.testTarget}

## Security Testing Focus

You are generating **security probe tests** that detect vulnerabilities. Your generated code must:

1. **Start with a severity comment** on the very first line:
   \`// SEVERITY: High\`
   Valid levels: Critical, High, Medium, Low, Info

2. **Include remediation guidance** as comments explaining what the fix should be

3. **Generate both attack tests AND expected secure behavior assertions**
   - First attempt the attack vector
   - Then assert that the application correctly blocks/handles the attack

${owaspKnowledge}

${targetContext}

${bridgeAttackVectors}

## Bridge Commands Available (use via bridgeCommand)
Actions: click, dblclick, hover, focus, blur, type, clear, setValue, select, check, selectOption, keyboard, dragAndDrop, fileUpload, dispatchEvent, getText, getHTML, getValue, getAttribute, getProperty, getComputedStyle, getBoundingRect, getTitle, getUrl, querySelector, querySelectorAll, exists, isVisible, count, snapshot, setText, setAttribute, removeAttribute, addClass, removeClass, toggleClass, scroll, scrollIntoView, waitForSelector, waitForText, waitForNavigation, evaluate

### Bridge command format:
\`\`\`ts
// Click a button inside iframe
const result = await bridgeCommand(page, "click", { selector: "#myButton" });

// Read text from iframe
const result = await bridgeCommand(page, "getText", { selector: ".title" }) as { text: string };

// Type into an input inside iframe
const result = await bridgeCommand(page, "type", { selector: "#nameInput", text: "John" });

// Check element exists
const result = await bridgeCommand(page, "exists", { selector: ".order-row" }) as { exists: boolean };

// Execute JS in iframe
const result = await bridgeCommand(page, "evaluate", { expression: "document.querySelectorAll('.row').length" }) as { result: unknown };

// Wait for element
const result = await bridgeCommand(page, "waitForSelector", { selector: ".success-toast", timeout: 5000 });
\`\`\`

### For actions on the PARENT page (outside iframe), use \`page\` directly:
\`\`\`ts
await page.click("#parentButton");
await page.fill("#parentInput", "value");
const text = await page.textContent(".parentElement");
\`\`\`

## Rules
- Output ONLY executable TypeScript code — no markdown, no explanations, no \\\`\\\`\\\` fences
- The FIRST line must be a severity comment: \`// SEVERITY: Critical|High|Medium|Low|Info\`
- Use \`bridgeCommand\` for any interaction inside the iframe
- Use \`page\` directly for parent page interactions
- Use \`expect\` for assertions
- Add inline comments explaining each security probe
- Include remediation comments: \`// REMEDIATION: <guidance>\`
- Handle async properly (await all promises)
${opts.frameIndex && opts.frameIndex > 0 ? `
## Frame Targeting
The test targets iframe at index ${opts.frameIndex}. Use \`bridgeCommand(page, action, params, ${opts.frameIndex})\` instead of the default index 0.
` : ""}
`;
}

function getOwaspKnowledge(owaspCategory: string): string {
  const categories: Record<string, string> = {
    A01: `## OWASP A01: Broken Access Control
Focus on:
- **IDOR (Insecure Direct Object References)**: Try changing IDs in URLs, form fields, and API calls to access other users' data
- **Path Traversal**: Attempt ../../ sequences in file paths and URL parameters
- **Privilege Escalation**: Try accessing admin-only features or endpoints as a regular user
- **Forced Browsing**: Attempt to access pages/endpoints without proper authorization
- **Missing Function Level Access Control**: Call restricted API endpoints directly

Generate tests that:
- Modify resource IDs in URLs and verify the app returns 403/404
- Try accessing admin routes without admin privileges
- Attempt to modify other users' resources
- Check for horizontal and vertical privilege escalation`,

    A02: `## OWASP A02: Cryptographic Failures
Focus on:
- **Sensitive Data Exposure**: Check if passwords, tokens, or PII appear in page source, local storage, or network responses
- **Weak Encryption**: Look for HTTP (non-HTTPS) resource loading, weak cipher indicators
- **Data in Transit**: Verify sensitive forms submit over HTTPS
- **Data at Rest**: Check localStorage/sessionStorage for sensitive unencrypted data

Generate tests that:
- Inspect page source for leaked credentials or API keys
- Check localStorage and sessionStorage for sensitive data
- Verify password fields use type="password"
- Check for mixed content (HTTP resources on HTTPS pages)`,

    A03: `## OWASP A03: Injection
Focus on:
- **SQL Injection**: Try classic payloads in input fields: ' OR '1'='1, '; DROP TABLE, UNION SELECT
- **XSS Reflected**: Input <script>alert(1)</script> and variations in search/URL parameters
- **XSS Stored**: Submit script payloads in form fields that persist (comments, profiles)
- **XSS DOM-based**: Manipulate URL fragments and parameters that get inserted into DOM
- **Command Injection**: Try shell metacharacters in input fields: ; | \` $()

Generate tests that:
- Submit SQL injection payloads and verify they are rejected/escaped
- Input XSS payloads and verify they are sanitized in the rendered output
- Check Content-Security-Policy headers
- Verify input validation on both client and server side`,

    A04: `## OWASP A04: Insecure Design
Focus on:
- **Business Logic Flaws**: Test workflow bypasses (e.g., skip payment step, reuse discount codes)
- **Missing Rate Limiting**: Attempt rapid repeated requests
- **Insufficient Anti-automation**: Check for missing CAPTCHA on sensitive forms
- **Predictable Resource Identifiers**: Check if IDs are sequential/guessable

Generate tests that:
- Attempt to bypass multi-step workflows
- Submit forms rapidly to test rate limiting
- Check for missing CAPTCHA on login/registration
- Verify business rules cannot be circumvented`,

    A05: `## OWASP A05: Security Misconfiguration
Focus on:
- **Default Credentials**: Try common username/password combinations (admin/admin, etc.)
- **Verbose Error Messages**: Trigger errors and check for stack traces or internal details
- **CORS Misconfiguration**: Check Access-Control-Allow-Origin headers
- **Missing Security Headers**: Check for X-Frame-Options, CSP, HSTS, X-Content-Type-Options
- **Directory Listing**: Try accessing directory paths

Generate tests that:
- Check response headers for security headers
- Trigger error conditions and verify error messages don't leak internals
- Test for permissive CORS settings
- Try default credentials on login forms`,

    A06: `## OWASP A06: Vulnerable and Outdated Components
Focus on:
- **Known CVEs**: Check for version-revealing headers or page content
- **Outdated Libraries**: Look for JavaScript library versions in page source
- **Exposed Dependencies**: Check for package manifests or dependency files accessible via URL

Generate tests that:
- Inspect page source for JavaScript library version strings
- Check HTTP response headers for server version information
- Try accessing common dependency files (/package.json, /composer.json)
- Look for known vulnerable library signatures in loaded scripts`,

    A07: `## OWASP A07: Identification and Authentication Failures
Focus on:
- **Brute Force**: Attempt multiple login failures and check for lockout
- **Session Fixation**: Check if session tokens change after authentication
- **Credential Stuffing**: Verify rate limiting on login endpoints
- **Weak Password Policy**: Try weak passwords during registration
- **Session Management**: Check cookie flags (Secure, HttpOnly, SameSite)

Generate tests that:
- Attempt multiple failed logins and verify account lockout
- Check session cookie attributes
- Verify password complexity requirements
- Check if session IDs change after login
- Look for session tokens in URLs`,

    A08: `## OWASP A08: Software and Data Integrity Failures
Focus on:
- **CSRF**: Check for anti-CSRF tokens on state-changing forms
- **Insecure Deserialization**: Look for serialized data in cookies or hidden fields
- **Missing Integrity Checks**: Check for SRI (Subresource Integrity) on external scripts

Generate tests that:
- Verify forms include CSRF tokens
- Check that state-changing requests require valid CSRF tokens
- Inspect cookies for serialized/encoded objects
- Verify external scripts use integrity attributes`,

    A09: `## OWASP A09: Security Logging and Monitoring Failures
Focus on:
- **Insufficient Logging**: Check if security events generate logs
- **Log Injection**: Try injecting log-forging payloads
- **Missing Audit Trail**: Verify sensitive actions are tracked

Generate tests that:
- Perform security-relevant actions and verify logging exists
- Try log injection payloads in input fields (newlines, special chars)
- Check for audit trail on sensitive operations
- Verify failed login attempts are logged`,

    A10: `## OWASP A10: Server-Side Request Forgery (SSRF)
Focus on:
- **SSRF**: Try internal URLs in URL parameters (http://localhost, http://169.254.169.254)
- **URL Schema Attacks**: Try file://, gopher://, dict:// schemes
- **DNS Rebinding**: Use DNS rebinding payloads

Generate tests that:
- Input internal IP addresses in URL fields
- Try accessing cloud metadata endpoints
- Test URL validation on user-supplied URLs
- Verify the application blocks requests to internal resources`,
  };

  if (owaspCategory && categories[owaspCategory]) {
    return categories[owaspCategory];
  }

  // If no specific category, provide general guidance
  return `## OWASP Top 10 Security Testing
Test for common vulnerabilities across all categories:
- A01: Broken Access Control — IDOR, path traversal, privilege escalation
- A02: Cryptographic Failures — sensitive data exposure, weak encryption
- A03: Injection — SQL injection, XSS (reflected/stored/DOM), command injection
- A04: Insecure Design — business logic flaws, missing rate limiting
- A05: Security Misconfiguration — default credentials, error messages, CORS
- A06: Vulnerable Components — known CVEs, outdated libraries
- A07: Auth Failures — brute force, session fixation, credential stuffing
- A08: Data Integrity Failures — CSRF, insecure deserialization
- A09: Logging Failures — insufficient logging, log injection
- A10: SSRF — server-side request forgery

Choose the most relevant vulnerability category based on the test description and section context.`;
}

function getTargetContext(testTarget: string, useBridge: boolean): string {
  if (!useBridge) {
    return `## Test Target
Testing the application directly (no iframe/bridge).`;
  }

  switch (testTarget) {
    case "wrapper":
      return `## Test Target: Wrapper (Host Application)
Focus security testing on the **host/wrapper application** (the parent page).
- Test the parent page's security controls
- Check the parent page's headers, cookies, and storage
- Use \`page\` directly for all interactions
- Verify the wrapper properly sandboxes the embedded content`;

    case "iframe":
      return `## Test Target: Iframe (Embedded Application)
Focus security testing on the **embedded iframe application**.
- Use \`bridgeCommand\` for all interactions inside the iframe
- Test the iframe's own security controls
- Check for vulnerabilities within the embedded content
- Verify the iframe's CSP and sandbox attributes`;

    case "both":
    default:
      return `## Test Target: Both (Wrapper + Iframe Boundary)
Focus security testing on the **boundary between wrapper and iframe**.
- Test cross-origin communication security
- Verify message validation between parent and iframe
- Check for data leakage across the origin boundary
- Test both the parent page (using \`page\`) and iframe (using \`bridgeCommand\`)`;
  }
}

function getBridgeAttackVectors(): string {
  return `## Bridge-Specific Attack Vectors
When bridge is enabled, also test these attack vectors:

### PostMessage Injection
- Send malicious postMessage payloads to the iframe
- Test if the iframe validates message origins
- Try sending commands with spoofed origins

### Cross-Origin Data Leakage
- Check if sensitive data leaks from iframe to parent via postMessage
- Verify the iframe doesn't expose internal state to any origin
- Test if parent page leaks data to the iframe

### Iframe Sandbox Escape
- Check iframe sandbox attribute configuration
- Test if the iframe can access parent page DOM
- Verify allow-scripts, allow-same-origin restrictions

### Clickjacking
- Verify X-Frame-Options or CSP frame-ancestors headers on the iframe source
- Test if the iframe content can be overlaid with deceptive UI
- Check for frame-busting code in the iframe

Example bridge attack test patterns:
\`\`\`ts
// Test postMessage origin validation
await page.evaluate(() => {
  window.postMessage({ type: "malicious", data: "<script>alert(1)</script>" }, "*");
});

// Check iframe sandbox attributes
const iframe = page.locator("iframe").first();
const sandbox = await iframe.getAttribute("sandbox");
// sandbox should restrict scripts and same-origin access

// Test cross-origin data access
const result = await bridgeCommand(page, "evaluate", {
  expression: "try { window.parent.document.cookie } catch(e) { 'blocked: ' + e.message }"
});
// Should be blocked by same-origin policy
\`\`\``;
}
