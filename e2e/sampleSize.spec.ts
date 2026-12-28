import { test, expect } from "@playwright/test";

test.describe("Sample size line", () => {
  test("shows a note after a filter leaves a few answers", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    await page.goto("http://localhost:8080/examples/sample-size.html");
    const item = page.locator(".sa-question[data-question='equipment']");
    const line = item.locator(".sa-visualizer__sample-size");

    await expect(line).toHaveText("97 of 116 people answered");

    await page.evaluate("dashboard.setFilter('department', 'HR')");
    await expect(line).toHaveText("9 of 11 people answered \u00B7 Fewer than 30 answers. Interpret results with caution.");
  });
});
