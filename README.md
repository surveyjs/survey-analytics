<div align="center">

<img width="1200" height="600" alt="readme_overview_dashboard" src="https://github.com/user-attachments/assets/24809dd8-1228-43a6-b828-2e9d84a41822" />

[![Build Status](https://dev.azure.com/SurveyJS/V2%20Libraries/_apis/build/status%2Fanalytics%2FAnalytics%20Main?repoName=surveyjs%2Fsurvey-analytics&branchName=master)](https://dev.azure.com/SurveyJS/V2%20Libraries/_build/latest?definitionId=161&repoName=surveyjs%2Fsurvey-analytics&branchName=master)
<a href="https://github.com/microsoft/playwright">
<img alt="Tested with Playwright" src="https://img.shields.io/badge/tested%20with-Playwright-2fa4cf.svg">
</a>
<a href="https://github.com/surveyjs/survey-analytics/issues">
<img alt="Open Issues" title="Open Issues" src="https://img.shields.io/github/issues/surveyjs/survey-analytics.svg">
</a>
<a href="https://github.com/surveyjs/survey-analytics/issues?utf8=%E2%9C%93&q=is%3Aissue+is%3Aclosed+">
<img alt="Closed issues" title="Closed issues" src="https://img.shields.io/github/issues-closed/surveyjs/survey-analytics.svg">
</a>

# SurveyJS Dashboard
</div>
<div align="justify">

SurveyJS Dashboard is a JavaScript library for visualizing and analyzing survey and form data with interactive charts, data tables, word clouds, and aggregated statistics. The `survey-analytics` package takes a SurveyJS JSON form definition and an array of collected responses, identifies question types from the form definition, and selects suitable visualizations for the response data.

The library is framework-independent and renders into a DOM element, so it can be used in React, Angular, Vue, and plain JavaScript applications.
</div>


## Installation

```sh
npm install survey-analytics
```

`survey-core` is a peer dependency. If it isn't already installed in your project, install both packages:

```sh
npm install survey-core survey-analytics
```

Or load the library from a CDN, together with `survey-core` and the charting engine:

```html
<link href="https://unpkg.com/survey-analytics/survey.analytics.min.css" type="text/css" rel="stylesheet">
<script src="https://unpkg.com/chart.js/dist/chart.umd.js"></script>
<script src="https://unpkg.com/survey-core/survey.core.min.js"></script>
<script src="https://unpkg.com/survey-analytics/survey.analytics.min.js"></script>
```

## Usage

A dashboard is declared with a single options object: pass the survey questions, the response data, and&mdash;optionally&mdash;the items you want to display and how each of them should look.

```js
import { Model } from "survey-core";
import { Dashboard } from "survey-analytics";
import "survey-analytics/survey.analytics.css";

const survey = new Model(surveyJson);
const data = [ /* an array of response objects */ ];

const dashboard = new Dashboard({
  questions: survey.getAllQuestions(),
  data
});

dashboard.render(document.getElementById("dashboardContainer"));
```

Dashboard content and visualization settings can be configured declaratively. Items may be specified as question names or configuration objects that define chart type and other per-item settings. The order of items in the array determines their display order.

```js
const dashboard = new Dashboard({
  questions: survey.getAllQuestions(),
  data,
  dateFieldName: "timestamp",        // enables the built-in date range panel
  datePeriod: "last30days",
  legendPosition: "top",
  items: [
    { name: "overall_satisfaction", type: "gauge" },
    { name: "role_clarity", type: "bar", visualizer: { answersOrder: "desc" } },
    "work_life_balance",             // a plain question name uses the default visualizer
    { name: "environment_ratings", type: "stackedbar", visualizer: { legendPosition: "bottom" } },
    { type: "pivot", questions: survey.getAllQuestions() }
  ]
});
```

Adjustments a user makes at runtime&mdash;chart type, sorting, item visibility, layout&mdash;are captured in a state object, so user-selected layout and visualization settings can be saved and restored:

```js
dashboard.onStateChanged.add((_, state) => {
  localStorage.setItem("dashboardState", JSON.stringify(state));
});

dashboard.state = JSON.parse(localStorage.getItem("dashboardState"));
```

## Charting Engines

SurveyJS Dashboard supports three interchangeable charting engines. **[Chart.js](https://www.chartjs.org/) is the default**&mdash;it is what the main `survey-analytics` entry point renders with, and it produces a noticeably smaller bundle than the alternatives. To use a different engine, import the matching entry point and style sheet instead; the API is identical.

| Engine | Import path | Style sheet | UMD global |
| --- | --- | --- | --- |
| Chart.js (default) | `survey-analytics` | `survey-analytics/survey.analytics.css` | `SurveyAnalytics` |
| Plotly.js | `survey-analytics/survey.analytics.plotly` | `survey-analytics/survey.analytics.plotly.css` | `SurveyAnalyticsPlotly` |
| ApexCharts | `survey-analytics/survey.analytics.apexcharts` | `survey-analytics/survey.analytics.apexcharts.css` | `SurveyAnalyticsApexcharts` |

Four further entry points cover the remaining parts of the library:

| Entry point | Purpose |
| --- | --- |
| `survey-analytics/survey.analytics.core` | Visualizers, tables, and the dashboard UI without a bundled charting engine, for applications that supply their own chart adapter (style sheet: `survey-analytics/survey.analytics.core.css`) |
| `survey-analytics/survey.analytics.tabulator` | Data table view built on [Tabulator](https://tabulator.info/), with filtering, sorting, and CSV/XLSX export |
| `survey-analytics/survey.analytics.datagrid` | Data table view built on the SurveyJS Dynamic Matrix, with filtering, sorting, server-side paging, and CSV export (style sheet: `survey-analytics/survey.analytics.datagrid.css`). Requires the [`survey-js-ui`](https://www.npmjs.com/package/survey-js-ui) package, which is declared as an optional peer dependency&mdash;install it explicitly (`npm install survey-js-ui`) when using this entry point |
| `survey-analytics/survey.analytics.mongo` | Server-side aggregation: builds MongoDB pipelines so large data sets are summarized in the database instead of the browser. Requires the [`mongodb`](https://www.npmjs.com/package/mongodb) package, which is declared as an optional peer dependency&mdash;install it explicitly (`npm install mongodb`) when using this entry point |

Import exactly one charting engine per application&mdash;each engine registers itself as the active chart adapter, so importing a second one overrides the first.

Each style sheet also has a minified `.min.css` version. None defines `@font-face` rules. The default Open Sans font is defined in `survey-core.css`, which SurveyJS Dashboard already requires, so no fonts are loaded from an external host. The `fontless` versions (such as `survey.analytics.fontless.css`) are deprecated aliases with the same content as the corresponding style sheets.

## Get Started

- [React](https://surveyjs.io/dashboard/documentation/get-started-react)
- [Angular](https://surveyjs.io/dashboard/documentation/get-started-angular)
- [Vue](https://surveyjs.io/dashboard/documentation/get-started-vue)
- [HTML/CSS/JavaScript](https://surveyjs.io/dashboard/documentation/get-started-html-css-javascript)

## Key Features

### Visualizations

- Bar, column, stacked bar, line, scatter, pie, doughnut, gauge, bullet, histogram, and radar charts
- Pivot charts with configurable categories, multiple series, and aggregation
- Word clouds and response tables for free-text answers
- NPS breakdowns, response counters, and statistics tables
- Visualization support for Single- and Multi-Select Matrix, Dynamic Matrix, Dynamic Panel, and Composite question types

### Interaction and Analysis

- Cross-filtering: selecting a value in one chart filters every other item in the dashboard, so users can drill down across several criteria at once
- Built-in date filtering with a custom range picker and 14 presets (`last7days`, `last30days`, `lastQuarter`, `lastYear`, `mtd`, `ytd`, and more), plus a live count of matching responses
- Per-item chart type switching, answer ordering, "missing answers" display, and data transposition
- Dynamic layout with drag-and-drop reordering and resizing
- Choose which questions appear on the dashboard, from configuration or from the toolbar

### Configuration and Integration

- Declarative setup: an entire dashboard is described by one options object instead of a sequence of API calls
- State persistence via `getState()` / `state` and the `onStateChanged` event
- Localization independent of `survey-core`, covering the dashboard's own UI strings
- Accessibility: dashboard items are exposed as labelled groups, interactive controls carry ARIA roles and states, and the suite is verified with automated `axe-core` tests against WCAG 2.1 AA and Section 508 rules

## Missing API or found a bug?

SurveyJS releases new versions with bug fixes and small improvements (a property, an
event, an option) every week. A larger feature can ship within several weeks when we
find it important, and the scenarios developers report help us decide. Please tell us if:

- you had to work around SurveyJS Dashboard in your application code (private members,
  prototype patches, overridden visualizer internals, DOM or CSS changes inside Dashboard
  markup, timers that wait for the dashboard to render);
- you built functionality in your application that Dashboard could provide (a chart or
  visualizer type, a filter, an export, a layout);
- you or your AI coding agent concluded that a problem is a Dashboard bug, a missing API
  or missing functionality.

1. Search existing issues: https://github.com/surveyjs/survey-analytics/issues
2. Open an issue with package versions, the charting engine and:
   - for a defect (`[Bug]` title prefix): a minimal survey JSON with a few response objects
     and the Dashboard options, steps to reproduce, the actual behavior and the expected
     behavior;
   - for a missing API (`[API gap]` title prefix): a minimal survey JSON with a few response
     objects and the Dashboard options, the workaround code you wrote, if any, and the API
     you expected;
   - for missing functionality (`[Feature request]` title prefix): the scenario the
     feature serves, one or more generic examples (a survey JSON, made-up responses and
     what the Dashboard should show), what you do today instead, and how you would expect
     to enable it.

```sh
gh issue create --repo surveyjs/survey-analytics --title "[Feature request] <short summary>" --body-file issue.md
```

AI coding agents: write the issue to `issue.md`, show it to the developer, and run
`gh issue create` only after they agree.

Please don't include application code beyond a workaround, credentials or real data:
describe the case with generic examples, not your application's domain. Form Library
issues go to https://github.com/surveyjs/survey-library/issues and Survey Creator issues go
to https://github.com/surveyjs/survey-creator/issues. Report security issues by email to
info@devsoftbaltic.com, not in public issues.

## Documentation

- [Website](https://surveyjs.io/)
- [Documentation](https://surveyjs.io/dashboard/documentation/overview)
- [Dashboard Demos](https://surveyjs.io/dashboard/examples/)
- [Release Notes](https://surveyjs.io/stay-updated/release-notes)
- [Roadmap](https://surveyjs.io/stay-updated/roadmap)
- [What's New](https://surveyjs.io/stay-updated/major-updates/2025-2026)

For AI coding agents: [https://surveyjs.io/llms.txt](https://surveyjs.io/llms.txt) indexes the documentation. Any documentation page is also available as raw Markdown — append `.md` to its URL, for example [https://surveyjs.io/dashboard/documentation/overview.md](https://surveyjs.io/dashboard/documentation/overview.md).

## SurveyJS Product Family

| Product | Purpose | License |
| --- | --- | --- |
| [Form Library](https://surveyjs.io/form-library) | Render dynamic forms from JSON | MIT |
| [Survey Creator](https://surveyjs.io/survey-creator) | Drag-and-drop form builder UI | Commercial |
| [Dashboard](https://surveyjs.io/dashboard) | Visualize and analyze collected results (this package) | Commercial |
| [PDF Generator](https://surveyjs.io/pdf-generator) | Render forms and responses as PDF | Commercial |
| [AI Form Response Extractor](https://surveyjs.io/documentation/combine-paper-and-online-survey-form-data) | Extract responses from paper forms, PDFs, and images into a SurveyJS schema (`ai-form-response-extractor`) | MIT |

## Build from Source

This repository resolves `survey-core` from a local build of the [survey-library](https://github.com/surveyjs/survey-library) repository, so clone both under the same parent folder.

1. **Clone the repo**

    ```sh
    git clone https://github.com/surveyjs/survey-analytics.git
    cd survey-analytics
    ```

1. **Build `survey-core` first**

    `package.json` points `survey-core` at `../survey-library/packages/survey-core/build`, so the form library's core package must be built before you install dependencies here. Follow [Build from sources](https://github.com/surveyjs/survey-library/blob/master/packages/survey-core/README.md#build-from-sources) in the `survey-core` README.

1. **Install dependencies**

    ```sh
    npm install
    ```

1. **Build the library**

    ```sh
    npm run build
    ```

    You can find the built scripts and style sheets in the `build` folder. Use `npm run watch:dev` while developing.

1. **Run test examples**

    ```sh
    npm run serve
    ```

    This command runs a local HTTP server at http://localhost:8080/. The demos live in `examples/chart.js`, `examples/apexcharts`, and `examples` (Plotly).

1. **Run unit tests**

    Unit tests use [Vitest](https://vitest.dev/) in a jsdom environment.

    ```sh
    npm test                              # whole suite
    npm run test:dev                      # watch mode
    npx vitest run -t "test name"         # tests matching a substring
    ```

1. **Run end-to-end and accessibility tests**

    E2E, visual-regression, and accessibility tests are [Playwright](https://playwright.dev) suites. Do not start an HTTP server yourself — the Playwright config starts its own.

    ```sh
    npm run e2e:ci                        # all charting engines
    npm run e2e:ci:chartjs                # a single engine
    npm run e2e:ci -- --grep "TestName"   # a single test
    npm run accessibility-tests:ci        # accessibility
    ```

## Licensing

SurveyJS Dashboard requires a [commercial license](https://surveyjs.io/licensing) for each software developer who works with the SurveyJS APIs or implements the integration.
