export type BridgeTemplate = {
  id: string;
  name: string;
  category: string;
  description: string;
  freeText: string;
  generatedCode: string;
};

export const bridgeTemplates: BridgeTemplate[] = [
  {
    id: "iframe-load",
    name: "Iframe Content Loads",
    category: "Basic",
    description: "Verify that the iframe content loads successfully",
    freeText:
      "Verify that the main iframe loads its content and is visible on the page. The iframe should be present and its content should be accessible via the bridge.",
    generatedCode: `// Wait for iframe to be present
const iframe = page.locator("iframe").first();
await expect(iframe).toBeVisible({ timeout: 15000 });

// Use bridge to verify iframe content is accessible
const result = await bridgeCommand(page, "getTitle", {}, 0);
expect(result).toBeTruthy();`,
  },
  {
    id: "iframe-click",
    name: "Click Element in Iframe",
    category: "Interaction",
    description: "Click a button or link inside the iframe using bridge commands",
    freeText:
      "Click a specific element inside the iframe. The bridge should be used to interact with elements that are not accessible via standard Playwright selectors due to cross-origin restrictions.",
    generatedCode: `// Click an element inside the iframe via bridge
await bridgeCommand(page, "click", { selector: "button.primary-action" }, 0);

// Wait for any resulting changes
await page.waitForTimeout(1000);

// Verify the action had an effect
const result = await bridgeCommand(page, "getText", { selector: ".result-message" }, 0);
expect(result).toBeTruthy();`,
  },
  {
    id: "iframe-form",
    name: "Fill Form in Iframe",
    category: "Interaction",
    description: "Fill out a form inside the iframe using bridge commands",
    freeText:
      "Fill out a form inside the embedded iframe. Use the bridge to type into input fields and submit the form, then verify the submission was successful.",
    generatedCode: `// Fill form fields via bridge
await bridgeCommand(page, "fill", { selector: "input[name='email']", value: "test@example.com" }, 0);
await bridgeCommand(page, "fill", { selector: "input[name='name']", value: "Test User" }, 0);

// Submit the form
await bridgeCommand(page, "click", { selector: "button[type='submit']" }, 0);

// Verify success
await page.waitForTimeout(2000);
const result = await bridgeCommand(page, "getText", { selector: ".success-message" }, 0);
expect(result).toContain("success");`,
  },
  {
    id: "iframe-text-content",
    name: "Read Text from Iframe",
    category: "Assertion",
    description: "Extract and verify text content from inside the iframe",
    freeText:
      "Read text content from a specific element inside the iframe and verify it matches expected values. Use the bridge to access text that is inside a cross-origin iframe.",
    generatedCode: `// Read text from iframe element
const heading = await bridgeCommand(page, "getText", { selector: "h1" }, 0);
expect(heading).toBeTruthy();

// Read multiple elements
const items = await bridgeCommand(page, "getTexts", { selector: ".list-item" }, 0);
expect(Array.isArray(items)).toBe(true);`,
  },
  {
    id: "iframe-navigation",
    name: "Navigate Within Iframe",
    category: "Navigation",
    description: "Trigger navigation inside the iframe and verify the new page",
    freeText:
      "Navigate to a different page within the embedded iframe by clicking a navigation link. Verify the iframe navigated to the expected page by checking the resulting content.",
    generatedCode: `// Click navigation link inside iframe
await bridgeCommand(page, "click", { selector: "a.nav-link" }, 0);

// Wait for iframe to navigate
await page.waitForTimeout(2000);

// Verify new page loaded in iframe
const newTitle = await bridgeCommand(page, "getTitle", {}, 0);
expect(newTitle).toBeTruthy();`,
  },
  {
    id: "multi-iframe",
    name: "Interact with Multiple Iframes",
    category: "Advanced",
    description: "Test interactions across multiple iframes on the same page",
    freeText:
      "Test a page with multiple iframes. Use the bridge with different frame indices to interact with each iframe independently and verify their content.",
    generatedCode: `// Interact with first iframe (index 0)
const firstTitle = await bridgeCommand(page, "getTitle", {}, 0);
expect(firstTitle).toBeTruthy();

// Interact with second iframe (index 1)
const secondTitle = await bridgeCommand(page, "getTitle", {}, 1);
expect(secondTitle).toBeTruthy();

// Verify they are different iframes
expect(firstTitle).not.toBe(secondTitle);`,
  },
  {
    id: "iframe-wait",
    name: "Wait for Iframe Element",
    category: "Basic",
    description: "Wait for a specific element to appear inside the iframe",
    freeText:
      "Wait for a dynamically loaded element to appear inside the iframe before interacting with it. This is useful for SPAs that render content asynchronously inside iframes.",
    generatedCode: `// Wait for element to appear in iframe
let found = false;
for (let i = 0; i < 10; i++) {
  const result = await bridgeCommand(page, "exists", { selector: ".dynamic-content" }, 0);
  if (result) { found = true; break; }
  await page.waitForTimeout(1000);
}
expect(found).toBe(true);

// Now interact with the element
const text = await bridgeCommand(page, "getText", { selector: ".dynamic-content" }, 0);
expect(text).toBeTruthy();`,
  },
  {
    id: "iframe-screenshot",
    name: "Screenshot Iframe Content",
    category: "Debug",
    description: "Take a screenshot of the iframe content for debugging",
    freeText:
      "Take a screenshot to capture the current state of the iframe content. Useful for debugging test failures involving iframe content that isn't directly visible in the page screenshot.",
    generatedCode: `// Take full page screenshot (includes iframe area)
await page.screenshot({ path: "iframe-debug.png", fullPage: true });

// Get iframe dimensions for targeted screenshot
const iframe = page.locator("iframe").first();
await iframe.screenshot({ path: "iframe-content.png" });`,
  },
];

export const templateCategories = [...new Set(bridgeTemplates.map((t) => t.category))];
