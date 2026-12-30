import { test, expect } from "@playwright/test";

test.describe("Diverging bar", () => {
  test("shows statements, filters other charts, and changes to another type", async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 1200 });
    await page.goto("http://localhost:8080/examples/diverging-bar.html");
    const engagement = page.locator(".sa-question[data-question='engagement']");
    const onboarding = page.locator(".sa-question[data-question='onboarding']");

    await expect(engagement.locator("tbody tr")).toHaveCount(12);
    await expect(engagement.locator(".sa-diverging-bar__legend li").first()).toHaveText("Strongly disagree");
    await expect(engagement.locator(".sa-diverging-bar__legend li")).toHaveCount(5); // Without "N/A"
    await expect(onboarding.locator("tbody tr")).toHaveCount(1);
    await expect(onboarding.locator(".sa-diverging-bar__bar")).toHaveCSS("display", "flex"); // The styles are in the bundle

    const share = onboarding.locator(".sa-diverging-bar__number").nth(2);
    const before = await onboarding.locator("tbody").textContent();
    await engagement.locator(".sa-diverging-bar__part").first().click();
    await expect(onboarding.locator("tbody")).not.toHaveText(before as string);
    await expect(share).toContainText("%");

    await page.evaluate("dashboard.items[1].type = 'bar'");
    await expect(onboarding.locator("canvas")).toHaveCount(1);
    await expect(onboarding.locator(".sa-diverging-bar")).toHaveCount(0);
  });

  [1400, 400].forEach(width => {
    test("nothing is cut at " + width + "px", async ({ page }) => {
      await page.setViewportSize({ width, height: 1200 });
      await page.goto("http://localhost:8080/examples/diverging-bar.html");
      await expect(page.locator(".sa-diverging-bar__part-text:visible").first()).toBeVisible();
      const cutTexts = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".sa-diverging-bar__part-text"))
        .filter(text => text.offsetWidth > 0 && text.offsetWidth > text.parentElement!.offsetWidth).map(text => text.textContent));
      expect(cutTexts).toStrictEqual([]);
      const wideCells = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".sa-diverging-bar th, .sa-diverging-bar td"))
        .filter(cell => cell.scrollWidth > cell.clientWidth).map(cell => cell.textContent));
      expect(wideCells).toStrictEqual([]);
    });
  });
});
