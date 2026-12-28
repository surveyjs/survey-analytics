import { test, expect } from "@playwright/test";

test.describe("KPI card", () => {
  test("shows a change, a mini chart, and a target", async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 1200 });
    await page.goto("http://localhost:8080/examples/kpi-card.html");
    const satisfaction = page.locator(".sa-question[data-question='satisfaction'] .sa-visualizer-card");
    const guests = page.locator(".sa-question[data-question='guests'] .sa-visualizer-card");

    await expect(satisfaction).toContainText("vs previous period");
    await expect(satisfaction.locator("polyline")).toHaveCount(1);
    await expect(guests).toContainText("150"); // November has 30 days
    await expect(guests).toContainText("\u25BC 5");

    // September is the first month, so there is nothing to compare with
    await page.evaluate("dashboard._dateRangeModel.setFilter(new Date(2026, 8, 1).getTime(), new Date(2026, 9, 1).getTime() - 1, true)");
    await expect(guests).not.toContainText("vs previous period");
    await expect(guests).toContainText("150");
  });
});
