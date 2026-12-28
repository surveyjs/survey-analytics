/* eslint-disable surveyjs/eslint-plugin-i18n/only-english-or-code */
import type { Page } from "@playwright/test";
import { checkA11y, injectAxe } from "axe-playwright";
import { readFileSync } from "fs";
import { axeOptions } from "../../accessibilityTests/helper";
import { compareScreenshot, expect, getListItemByText, initDataGrid, test, url_datagrid } from "../helper";

const json = {
  elements: [
    { type: "text", name: "name", title: { default: "Name", ar: "الاسم" } },
    { type: "text", name: "age", title: { default: "Age", ar: "العمر" }, inputType: "number" },
    {
      type: "dropdown", name: "country", title: { default: "Country", ar: "البلد" },
      choices: [{ value: "de", text: { default: "Germany", ar: "ألمانيا" } }, { value: "fr", text: { default: "France", ar: "فرنسا" } }],
    },
    // shown in details
    {
      type: "matrixdynamic", name: "orders", title: "Orders",
      columns: [{ name: "product", title: "Product", cellType: "text" }, { name: "count", title: "Count", cellType: "text" }],
    },
  ],
};
const data = [
  { name: "Clara", age: 41, country: "de", orders: [{ product: "Chair", count: 4 }, { product: "Table", count: 1 }] },
  { name: "Anna", age: 25, country: "fr", orders: [{ product: "Lamp", count: 2 }] },
  { name: "Boris", age: 33, country: "de" },
  { name: "Elena", age: 58, country: "fr" },
  { name: "David", age: 19, country: "de" },
  { name: "Felix", age: 37, country: "fr" },
];
const options = { haveCommercialLicense: true };
const container = "#dataGridContainer";

const getNames = (page: Page) => page.locator(`${container} td[title="Name"]`);
const getButton = (page: Page, name: string) => page.locator(container).getByRole("button", { name, exact: true });
const getMenuItem = (page: Page, name: string) => page.getByRole("menuitemradio", { name, exact: true });

async function showOlderThan30(page: Page): Promise<void> {
  await getButton(page, "Age").click();
  await page.locator(".sd-filter-popup .sd-dropdown").click();
  await getListItemByText(page, "Greater than").click();
  await page.getByRole("spinbutton").fill("30");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(getNames(page)).toHaveText(["Clara", "Boris", "Elena", "Felix"]);
}

async function openDetails(page: Page): Promise<void> {
  await getButton(page, "Show Details").first().click();
  await expect(page.locator(container).getByText("Chair")).toBeVisible();
}

test.describe("datagrid", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(url_datagrid);
    await page.setViewportSize({ width: 1280, height: 1000 });
  });

  test("sort from the keyboard", async ({ page }) => {
    await initDataGrid(page, json, data, options);
    await getButton(page, "Sort by Name").focus();
    await page.keyboard.press("Enter");
    await expect(getNames(page)).toHaveText(["Anna", "Boris", "Clara", "David", "Elena", "Felix"]);
    await page.keyboard.press("Enter");
    await expect(getNames(page)).toHaveText(["Felix", "Elena", "David", "Clara", "Boris", "Anna"]);
  });

  test("hide a column from the menu", async ({ page }) => {
    await initDataGrid(page, json, data, options);
    await expect(getButton(page, "Sort by Age")).toBeVisible();
    await getButton(page, "Columns").click();
    await getMenuItem(page, "Age: Hidden").click();
    await expect(getButton(page, "Sort by Age")).toHaveCount(0);
    await expect(getButton(page, "Sort by Name")).toBeVisible();
    await expect(getButton(page, "Columns")).toBeFocused();
  });

  test("filter by a number", async ({ page }) => {
    await initDataGrid(page, json, data, options);
    await showOlderThan30(page);
  });

  test("remove a row with a custom button in details", async ({ page }) => {
    // the button is added in examples/datagrid.js
    await initDataGrid(page, json, data, options);
    await openDetails(page);
    await getButton(page, "Delete Result").click();
    await expect(getNames(page)).toHaveText(["Anna", "Boris", "Elena", "David", "Felix"]);
    await expect(page.locator(container).getByText("Chair")).toHaveCount(0);
    // the row doesn't come back when the matrix reads its records again
    await getButton(page, "Sort by Name").click();
    await expect(getNames(page)).toHaveText(["Anna", "Boris", "David", "Elena", "Felix"]);
  });

  test("download CSV", async ({ page }) => {
    await initDataGrid(page, json, data, options);
    await showOlderThan30(page);
    await getButton(page, "Sort by Name").click();
    await expect(getNames(page)).toHaveText(["Boris", "Clara", "Elena", "Felix"]);

    const downloadPromise = page.waitForEvent("download");
    await getButton(page, "Export as CSV").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("results.csv");
    const bytes = readFileSync(await download.path());
    // the byte order mark
    expect([...bytes.subarray(0, 3)]).toEqual([0xEF, 0xBB, 0xBF]);
    expect(bytes.subarray(3).toString("utf8").split("\r\n")).toEqual([
      '"Name","Age","Country"',
      '"Boris","33","Germany"',
      '"Clara","41","Germany"',
      '"Elena","58","France"',
      '"Felix","37","France"',
    ]);
  });

  test("server data: a failed page and a failed export", async ({ page }) => {
    await page.evaluate(({ json, data, options }) => {
      const win = window as any;
      win.dataGrid.destroy();
      win.isServerDown = false;
      win.readErrors = [];
      const dataSource = {
        capabilities: { paging: true, filtering: true, sorting: true },
        read: async ({ skip, take }: any) => {
          if(win.isServerDown) throw new Error("The server is down");
          return { records: data.slice(skip, take ? skip + take : undefined), total: data.length };
        },
      };
      win.dataGrid = new win.SurveyAnalyticsDataGrid.DataGrid(new win.Survey.SurveyModel(json), dataSource, { ...options, pageSize: 5 });
      win.dataGrid.gridSurvey.onDataSourceError.add((_: any, { error }: any) => win.readErrors.push(error.message));
      win.dataGrid.render("dataGridContainer");
    }, { json, data, options });
    const setServerDown = (isDown: boolean) => page.evaluate(isDown => { (window as any).isServerDown = isDown; }, isDown);
    await expect(getNames(page)).toHaveText(["Clara", "Anna", "Boris", "Elena", "David"]);

    await setServerDown(true);
    await getButton(page, "Next").click();
    await expect.poll(() => page.evaluate(() => (window as any).readErrors)).toEqual(["The server is down"]);
    await expect(page.getByText("Failed to load the data.")).toBeVisible();
    await expect(getNames(page)).toHaveText(["Clara", "Anna", "Boris", "Elena", "David"]);
    await setServerDown(false);
    await getButton(page, "Next").click();
    await expect(getNames(page)).toHaveText(["Felix"]);

    await setServerDown(true);
    let downloads = 0;
    page.on("download", () => downloads++);
    await getButton(page, "Export as CSV").click();
    await expect(page.getByText("The export failed.")).toBeVisible();
    expect(downloads).toBe(0);
  });

  test("no serious accessibility violations", async ({ page }) => {
    await initDataGrid(page, json, data, options);
    await injectAxe(page);
    const check = () => checkA11y(page, container, { axeOptions, includedImpacts: ["critical", "serious"] });
    await check();
    await openDetails(page);
    await check();
    await getButton(page, "Columns").click();
    await expect(getMenuItem(page, "Age: Hidden")).toBeVisible();
    await check();
  });

  test("license banner is visible if an application renders gridSurvey", async ({ page }) => {
    const renderGridSurvey = (licenseKey: string) => page.evaluate(([json, data, licenseKey]) => {
      const { Survey, SurveyUI, SurveyAnalyticsDataGrid } = window as any;
      Survey.setLicenseKey(licenseKey);
      const element = document.createElement("div");
      document.body.replaceChildren(element);
      SurveyUI.renderSurvey(new SurveyAnalyticsDataGrid.DataGrid(new Survey.Model(json), data).gridSurvey, element);
    }, [json, data, licenseKey] as any);
    // a click fails if something covers the element
    await renderGridSurvey("embedded-none");
    await page.locator(".sa-commercial").click({ trial: true, position: { x: 5, y: 5 } });

    await renderGridSurvey("embedded-wordpress");
    const closeButton = page.locator(".sa-embedded-banner__close");
    expect(await closeButton.locator("use").evaluate(icon => (icon as SVGUseElement).getBoundingClientRect().width)).toBeGreaterThan(0);
    await closeButton.click();
    await expect(page.locator(".sa-embedded-banner")).toHaveCount(0);
  });

  test("screenshot: default view", async ({ page }) => {
    await initDataGrid(page, json, data, options);
    await compareScreenshot(page, container, "datagrid-default.png");
  });

  test("screenshot: details with a nested matrix", async ({ page }) => {
    await initDataGrid(page, json, data, options);
    await openDetails(page);
    await compareScreenshot(page, container, "datagrid-details.png");
  });

  test("screenshot: active filter", async ({ page }) => {
    await initDataGrid(page, json, data, options);
    await showOlderThan30(page);
    await compareScreenshot(page, container, "datagrid-filter.png");
  });

  test("screenshot: dark theme", async ({ page }) => {
    await initDataGrid(page, json, data, options);
    await page.evaluate(() => (window as any).dataGrid.applyTheme((window as any).SurveyTheme.DefaultDark));
    await compareScreenshot(page, container, "datagrid-dark.png");
  });

  test("screenshot: Arabic", async ({ page }) => {
    await initDataGrid(page, { ...json, locale: "ar" }, data, options);
    await expect(page.locator(container).getByText("ألمانيا").first()).toBeVisible();
    await compareScreenshot(page, container, "datagrid-rtl-ar.png");
  });

  test("screenshot: phone", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await initDataGrid(page, json, data, options);
    await compareScreenshot(page, container, "datagrid-phone.png");
  });
});
