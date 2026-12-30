import { test, expect } from "@playwright/test";

test.describe("Sample size line", () => {
  test("shows a badge after a filter leaves a few answers", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    await page.goto("http://localhost:8080/examples/sample-size.html");
    const item = page.locator(".sa-question[data-question='equipment']");
    const count = item.locator(".sa-visualizer__sample-size > span:first-child");
    const badge = item.locator(".sa-visualizer__sample-size-badge");

    await expect(count).toHaveText("97 of 116 people answered");
    await expect(badge).toHaveCount(0);

    await page.evaluate("dashboard.setFilter('department', 'HR')");
    await expect(count).toHaveText("9 of 11 people answered");
    await expect(badge).toHaveText("Fewer than 30 answers. Interpret results with caution.");

    await page.evaluate("dashboard.setFilter('department', 'Support')");
    const rating = page.locator(".sa-question[data-question='recommend']");
    const ratingBadge = rating.locator(".sa-visualizer__sample-size-badge");
    await expect(rating.locator(".sa-visualizer__sample-size > span:first-child")).toHaveText("30 of 45 people answered");
    await expect(ratingBadge).toHaveText("Fewer than 50 answers. Interpret results with caution.");
    await expect(badge).toHaveCount(0);

    await page.evaluate("dashboard.resetFilter()");
    await expect(ratingBadge).toHaveCount(0);
  });

  test("the badge is aligned with the title when it wraps", async ({ page }) => {
    await page.setViewportSize({ width: 400, height: 900 });
    await page.goto("http://localhost:8080/examples/sample-size.html");
    await page.evaluate("dashboard.setFilter('department', 'HR')");
    const item = page.locator(".sa-question[data-question='equipment']");
    const title = await item.locator(".sa-question__title").boundingBox();
    const count = await item.locator(".sa-visualizer__sample-size > span:first-child").boundingBox();
    const badge = await item.locator(".sa-visualizer__sample-size-badge").boundingBox();

    expect(badge.y).toBeGreaterThan(count.y + count.height / 2);
    expect(count.x).toBeCloseTo(title.x, 0);
    expect(badge.x).toBeCloseTo(title.x, 0);
  });
});
