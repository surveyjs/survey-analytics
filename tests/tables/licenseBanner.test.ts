import { SurveyModel, setLicenseKey } from "survey-core";
import { vi } from "vitest";
// eslint-disable-next-line surveyjs/no-imports-from-entries
import { Tabulator } from "../../src/entries/tabulator-umd";
// eslint-disable-next-line surveyjs/no-imports-from-entries
import { DataGrid } from "../../src/entries/datagrid.fontless";
import { renderSurvey, unmountComponentAtNode } from "survey-js-ui";

vi.mock("tabulator-tables", async () => {
  const tabulatorModule = await vi.importActual<any>("tabulator-tables");
  return { default: tabulatorModule.TabulatorFull || tabulatorModule.Tabulator };
});

const json = { elements: [{ type: "dropdown", name: "q1", choices: ["a", "b"] }] };
const data = [{ q1: "a" }, { q1: "b" }];

// jsdom doesn't have it, and survey-core needs it for a survey on a page
window.ResizeObserver = window.ResizeObserver || <any> class { observe() {} unobserve() {} disconnect() {} };

afterEach(() => {
  // "embedded-none" is not a known integration, so it resets the marker
  setLicenseKey("embedded-none");
});

test("Tabulator shows the regular banner without the embedded marker", () => {
  const survey = new SurveyModel(json);
  const tabulator = new Tabulator(survey, data, null);
  const container = document.createElement("div");
  tabulator.render(container);
  expect(container.querySelectorAll(".sa-commercial").length).toBe(1);
  expect(container.querySelectorAll(".sa-embedded-banner-host").length).toBe(0);
  tabulator.destroy();
});

test("Tabulator shows the embedded card after the table, and closing it survives re-render", () => {
  setLicenseKey("embedded-wordpress");
  const survey = new SurveyModel(json);
  const tabulator = new Tabulator(survey, data, null);
  const container = document.createElement("div");
  tabulator.render(container);
  expect(container.querySelectorAll(".sa-commercial").length).toBe(0);
  expect(container.lastElementChild.className).toBe("sa-embedded-banner-host");
  expect(container.querySelector(".sa-tabulator__wrapper").nextElementSibling.className).toBe("sa-embedded-banner-host");
  expect((container.querySelector(".sa-embedded-banner__link") as HTMLAnchorElement).getAttribute("href")).toBe("https://surveyjs.io/wordpress#white-label");

  (container.querySelector(".sa-embedded-banner__close") as HTMLButtonElement).click();
  expect(container.querySelectorAll(".sa-embedded-banner-host").length).toBe(0);
  tabulator.render(container);
  expect(container.querySelectorAll(".sa-embedded-banner-host").length).toBe(0);
  tabulator.destroy();
});

const bannerSelector = ".sa-commercial, .sa-embedded-banner-host";
const createContainer = () => document.body.appendChild(document.createElement("div"));

test("DataGrid shows one banner, above the survey", () => {
  const grid = new DataGrid(new SurveyModel(json), data);
  const container = createContainer();
  grid.render(container);
  expect(container.querySelectorAll(bannerSelector).length).toBe(1);
  expect(container.firstElementChild.className).toBe("sa-commercial");
  grid.destroy();
  container.remove();
});

test("DataGrid shows the banner if an application renders gridSurvey", () => {
  const grid = new DataGrid(new SurveyModel(json), data);
  const container = createContainer();
  renderSurvey(grid.gridSurvey, container);
  const root = container.firstElementChild as HTMLElement;
  expect(container.querySelectorAll(bannerSelector).length).toBe(1);
  expect(root.firstElementChild.className).toBe("sa-commercial");

  // a UI package can report the same element again
  grid.gridSurvey.afterRenderSurvey(root);
  expect(container.querySelectorAll(bannerSelector).length).toBe(1);

  unmountComponentAtNode(container);
  renderSurvey(grid.gridSurvey, container);
  expect(container.querySelectorAll(bannerSelector).length).toBe(1);
  unmountComponentAtNode(container);
  container.remove();
});

test("DataGrid doesn't show the banner in gridSurvey with a license", () => {
  const grid = new DataGrid(new SurveyModel(json), data, { haveCommercialLicense: true });
  const container = createContainer();
  renderSurvey(grid.gridSurvey, container);
  expect(container.querySelectorAll(bannerSelector).length).toBe(0);
  unmountComponentAtNode(container);
  container.remove();
});

test("DataGrid shows the embedded card last in gridSurvey, and it stays closed", () => {
  setLicenseKey("embedded-wordpress");
  const grid = new DataGrid(new SurveyModel(json), data);
  const container = createContainer();
  renderSurvey(grid.gridSurvey, container);
  expect(container.querySelectorAll(bannerSelector).length).toBe(1);
  expect(container.firstElementChild.lastElementChild.className).toBe("sa-embedded-banner-host");

  (container.querySelector(".sa-embedded-banner__close") as HTMLButtonElement).click();
  unmountComponentAtNode(container);
  renderSurvey(grid.gridSurvey, container);
  expect(container.querySelectorAll(bannerSelector).length).toBe(0);
  unmountComponentAtNode(container);
  container.remove();
});
