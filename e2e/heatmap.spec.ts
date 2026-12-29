import { test, expect, Page } from "@playwright/test";

const open = async (page: Page, width = 1400) => {
  await page.setViewportSize({ width, height: 1200 });
  await page.goto("http://localhost:8080/examples/heatmap.html");
  await expect(page.locator(".sa-heatmap")).toHaveCount(4);
};

// Returns the lowest contrast between the text of a cell and its color
const getLowestContrast = (page: Page) => page.evaluate(() => {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  // Draws colors over each other, so that the browser converts and mixes them
  const mix = (layers: Array<{ color: string, opacity?: number }>) => {
    context.clearRect(0, 0, 1, 1);
    layers.forEach(({ color, opacity = 1 }) => {
      context.globalAlpha = opacity;
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
    });
    return Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3);
  };
  const getLuminance = (color: Array<number>) => {
    const [r, g, b] = color.map(value => value / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  return Math.min(...Array.from(document.querySelectorAll<HTMLElement>(".sa-heatmap__cell")).map(cell => {
    const backgrounds: Array<{ color: string, opacity?: number }> = [];
    for(let element: HTMLElement | null = cell; element; element = element.parentElement) {
      backgrounds.unshift({ color: getComputedStyle(element).backgroundColor });
    }
    const layer = getComputedStyle(cell, "::before");
    const layers = [{ color: "#fff" }, ...backgrounds, { color: layer.backgroundColor, opacity: Number(layer.opacity) }];
    const [light, dark] = [mix(layers), mix([...layers, { color: getComputedStyle(cell.firstElementChild!).color }])].map(getLuminance).sort((a, b) => b - a);
    return (light + 0.05) / (dark + 0.05);
  }));
});

test.describe("Heatmap", () => {
  test("filters other charts with a mouse and a keyboard", async ({ page }) => {
    await open(page);
    const matrix = page.locator(".sa-question[data-question='satisfaction']");
    const pivot = page.locator(".sa-heatmap").nth(1);
    await expect(matrix.locator(".sa-heatmap__note")).toHaveText("Percentages of each row");
    await expect(pivot.locator("tbody tr")).toHaveCount(4);
    const before = await pivot.locator("tbody").textContent();
    const cell = matrix.locator("tbody tr").nth(2).locator(".sa-heatmap__value").nth(2);
    await cell.click();
    await expect(pivot.locator("tbody")).not.toHaveText(before as string);
    await expect(cell).toHaveText("100%");
    await page.evaluate("dashboard.resetFilter()");
    await expect(pivot.locator("tbody")).toHaveText(before as string);
    await cell.focus();
    await page.keyboard.press("Enter");
    await expect(pivot.locator("tbody")).not.toHaveText(before as string);
    await expect(cell).toBeFocused();
  });

  [1400, 400].forEach(width => {
    test("titles stay in place in a large grid at " + width + "px", async ({ page }) => {
      await open(page, width);
      const grid = page.locator(".sa-heatmap__grid").last();
      await expect(grid.locator("tbody tr")).toHaveCount(30);
      const boxes = await grid.evaluate(element => {
        element.scrollTo(element.scrollWidth, element.scrollHeight);
        const getBox = (target: Element) => { const { left, top, right, bottom } = target.getBoundingClientRect(); return { left, top, right, bottom }; };
        const cells = element.querySelectorAll("tbody td");
        const box = getBox(element);
        return {
          canScroll: element.scrollTop > 0,
          grid: { ...box, right: box.left + element.clientWidth, bottom: box.top + element.clientHeight },
          column: getBox(element.querySelector("thead th:last-child")!),
          row: getBox(element.querySelector("tbody tr:last-child th")!),
          cell: getBox(cells[cells.length - 1])
        };
      });
      expect(boxes.canScroll).toBe(true);
      expect(boxes.column.top).toBeCloseTo(boxes.grid.top, 0);
      expect(boxes.row.left).toBeCloseTo(boxes.grid.left, 0);
      expect(boxes.cell.left).toBeGreaterThanOrEqual(boxes.row.right - 1);
      expect(boxes.cell.right).toBeLessThanOrEqual(boxes.grid.right + 1);
      expect(boxes.cell.bottom).toBeLessThanOrEqual(boxes.grid.bottom + 1);
    });

    test("nothing is cut at " + width + "px", async ({ page }) => {
      await open(page, width);
      const wideCells = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".sa-heatmap th, .sa-heatmap td, .sa-heatmap__value"))
        .filter(cell => cell.scrollWidth > cell.clientWidth && getComputedStyle(cell).display !== "inline").map(cell => cell.textContent));
      expect(wideCells).toStrictEqual([]);
    });
  });

  test("text is readable on all colors in all themes", async ({ page }) => {
    await open(page);
    expect(await getLowestContrast(page)).toBeGreaterThanOrEqual(4.5);
    await page.addScriptTag({ url: "../node_modules/survey-core/themes/index.js" });
    const themes: Array<string> = await page.evaluate("Object.keys(SurveyTheme).filter(name => SurveyTheme[name].cssVariables)");
    expect(themes).toContain("DefaultDark");
    const contrasts: { [theme: string]: number } = {};
    for(const theme of themes) {
      await page.evaluate("dashboard.applyTheme(SurveyTheme." + theme + ")");
      await expect(page.locator(".sa-heatmap")).toHaveCount(4);
      contrasts[theme] = await getLowestContrast(page);
    }
    expect(Object.keys(contrasts).filter(theme => contrasts[theme] < 4.5)).toStrictEqual([]);
  });
});
