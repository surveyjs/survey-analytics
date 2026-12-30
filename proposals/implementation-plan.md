# Dashboard Improvements: Implementation Plan

This is the working plan for the features described in [dashboard-improvements.md](dashboard-improvements.md). Numbers in brackets, such as [22], are the feature numbers in that document.

We go through the steps in order. Each step can be released on its own. Before a step starts, it gets its own detailed plan in [plans/](plans/), because later plans depend on what earlier steps teach us.

## Progress

| Step | Features | Result | Status |
|---|---|---|---|
| **A. Foundation** | | | |
| 1 | [22] | Server summaries respect filters | In review: [#917](https://github.com/surveyjs/survey-analytics/pull/917) ([plan](plans/2026-12-24-mongo-summary-filters.md), [approved drafts](drafts/01-mongo-summary-filters/)) |
| 1a | [22] | Rating bars, histograms and NPS show server data correctly: today a rating of 4 appears under 1, rating bars show the average instead of counts, and number and date histograms fail. Decide how summaries treat question names with a dot (today: zeros). Also: an empty gap between chart rows after filtering server data | Not started |
| 2 | [24], part 1 | One common query format, with a browser implementation | Not started |
| **B. Quick wins** | | | |
| 3 | [2] | More summaries: average, median, percentile and others | Not started |
| 4 | [1] | Sample size line | Not started |
| 5 | [12] | KPI card with trend | Not started |
| 6 | [10] | Diverging Likert bar | Not started |
| 7 | [11] | Heatmap | Not started |
| **C. Main release** | | | |
| 8 | [3] | Richer filters and saved segments | Not started |
| 9 | [5] | Compare by | Not started |
| 10 | [6] | Significance markers | Not started |
| 11 | [13] | Metric over time | Not started |
| 12 | [18] | Drill-through to responses | Not started |
| 13 | [16] | Dashboard templates | Not started |
| **D. Reach and polish** | | | |
| 14 | [24], part 2 | MongoDB and SQL components for the query format | Not started |
| 15 | [23] | Dashboards for non-survey data | Not started |
| 16 | [28] | Anonymity threshold | Not started |
| 17 | [20] | Flexible grid and sections | Not started |
| 18 | [21] | Meaningful, consistent colors | Not started |
| 19 | [19] | PDF and image export | Not started |
| 20 | [17] | Automatic layout | Not started |
| **E. Advanced analysis** | | | |
| 21 | [7] | Relate two questions | Not started |
| 22 | [8] | Key drivers | Not started |
| 23 | [9] | Automatic insights | Not started |
| 24 | [14] | Box plot | Not started |
| 25 | [15] | Completion funnel | Not started |
| 26 | [4] | Response weighting | Not started |
| **F. Optional AI** | | | |
| 27 | [26] | Ask your data | Not started |
| 28 | [25] | Themes and sentiment | Not started |
| 29 | [27] | Written summaries | Not started |

## Mandatory working rules

These rules apply to every proposal, plan and step. A step isn't finished until all of them are met.

**Before writing code**

1. **Explain the business case.** Tell the product owner which business problem the improvement solves, who pays for that problem today, and what value the solution brings.
2. **Discuss every change that could affect existing users.** List breaking changes, possibly breaking changes and changes in behavior, each with its alternatives. Don't start until the product owner has decided on each one. If a new one appears during the work, stop and discuss it.

**While writing code**

3. **Use the minimum code** that solves the problem. Reuse what exists, and add no option, layer or dependency that the step doesn't need.
4. **Keep it simple for people to understand.** Prefer clear names and plain logic to clever solutions. If a part needs a long explanation, simplify it.

**After the feature works**

5. **Create two examples:** a local page in `examples/`, and a website demo in the `surveyjs-site-data` repository under `ExamplesV2/Dashboard/<example-name>/`.
6. **Write two drafts:** the API reference and a documentation article.
7. **Propose a blog post draft** if the feature is noticeable to users. If it isn't, say so and explain why.

## How we do each step

1. **Discuss.** Explain the business case, and go through all breaking, possibly breaking and behavioral changes. The table "Business case and possible changes" below is the starting point. Wait for a decision on each change.
2. **Issue.** For new public API, open an issue and agree on names, as the contribution policy requires.
3. **Detailed plan.** Write it in `proposals/plans/`, including the mandatory rules and the decisions from point 1. Get it approved before coding.
4. **Branch and tests first.** Every behavior starts with a failing test.
5. **Build** the first version with the minimum code and only the options listed for the step.
6. **Simplify.** Read the finished change once more, and remove whatever isn't needed or is hard to follow.
7. **Check:** unit tests, lint, build, and Playwright screenshots for anything visible.
8. **Examples:** a local page in `examples/`, and a website demo (see below).
9. **Drafts:** API reference, documentation article, and a blog post for noticeable features.
10. **Finish:** open a pull request, and update the progress table above.

### Where examples and drafts go

| Item | Place |
|---|---|
| Local example | `examples/<name>.html` and `examples/<name>.js` |
| Website demo | `surveyjs-site-data/ExamplesV2/Dashboard/<name>/` with `index.json`, `documentation.md`, `options.js`, `survey.json` and `customfile_surveydata.js`, plus an entry in `ExamplesV2/Dashboard/sidebar.json` |
| API reference draft | `proposals/drafts/<step>/api-reference.md`, in the format of `docs/api-reference/`. The final reference is generated, and `AGENTS.md` doesn't allow agents to write `/** */` comments, so a person transfers the approved text. |
| Documentation article draft | `proposals/drafts/<step>/article.md`; moved to the documentation after approval |
| Blog post draft | `proposals/drafts/<step>/blog-post.md`; after approval, moved to `surveyjs-site-data/StayUpdated/blog/articles/<name>/<name>.md` with an entry in `StayUpdated/blog/list.json` |

`surveyjs-site-data` is a separate repository, so its changes need their own branch and pull request. A demo can be published only after the release that contains the feature.

## Technical rules for every step

- Existing dashboards must look and behave the same unless a new option is set. New chart types appear only when listed in `availableTypes`.
- A new chart works with Chart.js, Plotly and ApexCharts, or is drawn as plain HTML/SVG so that the engine doesn't matter.
- New state is saved and restored through `getState()` / `setState()`.
- New texts go to `src/analytics-localization/english.ts`.
- New calculations are separate functions without any drawing code. From step 2 on, they go through the common query format.
- Code has no `/** */` API comments, as required by `AGENTS.md`.
- Anything clickable also works with the keyboard and has an accessible name.

## Business case and possible changes

A first view for the discussion that opens each step. "None expected" is an assumption to check in that discussion, not a decision.

| Step | Business case | Breaking or behavioral changes known so far | Blog post |
|---|---|---|---|
| 1 [22] | Managers can trust filtered numbers from large databases, and customers' data isn't exposed | **Yes:** filtered numbers change, and unsupported chart types cause an error | No, release note |
| 2 [24] | None directly; it lowers the cost of all later steps | None expected; internal only | No |
| 3 [2] | Reports that now need a spreadsheet can be made in the product | **Yes:** the numeric count stops including people who didn't answer | Short |
| 4 [1] | Fewer wrong decisions based on a handful of answers | None expected; off by default | With step 3 |
| 5 [12] | Executives get the answer in seconds, which makes the product easier to sell to them | Possible: size and look of the existing card | Yes |
| 6 [10] | Meets a standard expectation of HR and research customers | Possible: a new type in chart menus | Yes, with step 7 |
| 7 [11] | Large matrices and department comparisons become readable | Possible: a new type in chart menus | Yes, with step 6 |
| 8 [3] | Teams reuse the same audience definitions and save time each week | Possible: format of filters in saved states and server functions | Yes |
| 9 [5] | The strongest selling point: comparisons without an analyst | Possible: colors and legends while comparing | **Yes, headline** |
| 10 [6] | Puts the product closer to paid research tools | None expected; off by default | **Yes, with step 9** |
| 11 [13] | Shows whether investments improved results, so customers keep using the product | None expected; new type | Yes |
| 12 [18] | Teams can act on individual feedback, and win back customers | Possible: what a click on a chart does | Yes |
| 13 [16] | Faster evaluation and first success for new customers | None expected; off by default | Yes |
| 14 [24] | Opens the product to organizations with large SQL databases | Possible: existing MongoDB component | Yes |
| 15 [23] | A larger market: dashboards for any application data | Possible: wording such as "responses" | **Yes, headline** |
| 16 [28] | Meets a frequent requirement of HR and legal departments before purchase | None expected; off by default | Yes |
| 17 [20] | Dashboards look professional enough to show to customers' own clients | Possible: saved layouts and custom styles | Yes |
| 18 [21] | Quicker reading, brand fit and accessibility requirements | Possible: colors, if the default ever changes | Yes |
| 19 [19] | A repeated customer request; saves hours of manual reporting | None expected; off by default | Yes |
| 20 [17] | Good dashboards for platforms where customers create their own surveys | None expected; off by default | With step 13 or 17 |
| 21 [7] | Answers everyday questions without a statistician | None expected; new | Yes |
| 22 [8] | Shows where to spend a limited budget first | None expected; new | Yes |
| 23 [9] | Important results aren't missed, and the product looks smart without AI costs | None expected; off by default | Yes |
| 24 [14] | Serves analysts and researchers | Possible: a new type in chart menus | No, release note |
| 25 [15] | Finds pages that lose customers in forms and orders | None expected; new | Yes |
| 26 [4] | Needed by market research and the public sector | None expected; off by default | Yes |
| 27 [26] | Occasional users get answers without training | None expected; needs a connected service | **Yes, headline** |
| 28 [25] | Replaces hours of reading comments | None expected; needs a connected service | Yes |
| 29 [27] | Reports are written in minutes instead of days | None expected; needs a connected service | Yes, with step 28 |

## Decisions taken from the review

These settle the points in [dashboard-improvements-review.md](dashboard-improvements-review.md):

- The pair of questions in [7] is called `relatedPair`. `fields` is only the data description in [23].
- `aggregation` summarizes a number. `metric` also covers NPS and "% who answered X".
- `hiddenFields` and a field's `hidden` setting mean the same everywhere, including exports and AI.
- `allowedFields` is the main list on the server. Filters can use only fields in it.
- The anonymity protection also hides the sample size line.

---

## A. Foundation

### Step 1. Filters in server summaries [22]

- **Build:** translate dashboard filters into MongoDB conditions, add a response count from the server, refuse chart types that have no prepared query, show an error when loading fails, and ignore outdated answers.
- **Why first:** wrong numbers are shown today, and unsupported chart types return raw responses from all surveys.
- **Options:** `allowedFilterFields`, `requiredFilter`, `getResponseCount`.
- **Done when:** the same filters give the same number of responses in the browser and in MongoDB.
- **Detailed plan:** [plans/2026-12-24-mongo-summary-filters.md](plans/2026-12-24-mongo-summary-filters.md)

### Step 2. Common query format [24, part 1]

- **Build:** a new folder, `src/query/`, with the format and a function that answers queries from data in the browser. No visible change.
- **Proposed shape,** to be settled in the detailed plan:

  ```ts
  interface IDataQuery {
    dimensions: Array<{ field: string, interval?: "day" | "week" | "month" | "quarter" | "year" }>;
    measures: Array<{ name: string, type: string, field?: string, values?: any[], percentile?: number }>;
    filter: IFilterGroup; // conditions joined by "and" / "or"
    weightField?: string; // reserved for step 26
    limit?: number;
  }
  interface IDataQueryResult {
    rows: Array<{ [name: string]: any }>;
    respondents: number; // people behind the result, needed by steps 4, 10 and 16
  }
  ```

- **Must cover from the start:** questions with several answers, matrices, dynamic panels, missing answers.
- **Done when:** the format reproduces today's results for choice, number, date, matrix and pivot charts in tests. Existing charts are moved to it only when a later step needs it.

## B. Quick wins

### Step 3. More summaries [2]

- **Build:** average, median, min, max, percentile, standard deviation, distinct count and share of total. Offer them in pivot charts and number visualizers.
- **First options:** `aggregation` (extended), `availableAggregations`.
- **Main files:** `src/query/`, `src/pivot.ts`, `src/number.ts`.
- **Also fix:** the numeric `count` includes people who didn't answer, unlike the MongoDB version. Fixing it changes a visible number, so it needs a release note.
- **Depends on:** 2.
- **Done when:** a pivot can show "median order value by region", and the summary's name appears in the chart.

### Step 4. Sample size line [1]

- **Build:** the "214 of 300 people answered" line under chart titles, with the caution note.
- **First options:** `showSampleSize`, `smallSampleThreshold`.
- **Main files:** `src/visualizerBase.ts`, its styles, and `src/query/`.
- **Depends on:** 2.
- **Done when:** the line is correct for optional, multi-answer, matrix and dynamic panel questions, and after filtering.

### Step 5. KPI card [12]

- **Build:** change, mini chart and target on the existing card. Drawn as HTML and SVG.
- **First options:** `metric`, `metricValues`, `compareWith`, `target`. `showSparkline` and `lowerIsBetter` follow in the same step if they stay small.
- **Main files:** `src/card.ts`, `src/card.scss`, a shared "metric" module that step 11 reuses.
- **Depends on:** 2, 3.
- **Done when:** the comparison follows the dashboard's date range, and a missing previous period shows no arrow.

### Step 6. Diverging Likert bar [10]

- **Build:** chart type `divergingbar` for matrix and rating questions, as stacked bars with negative values to the left.
- **First options:** `positiveValues` / `negativeValues`, `showNetScore`, `sortStatements`.
- **Main files:** `src/matrix.ts`, `src/selectBase.ts`, and the `setup.ts` and `chart-adapter.ts` files of all three engines.
- **Done when:** scales with odd and even numbers of answers, reversed scales and "Not applicable" are correct in all three engines, and clicking still filters.

### Step 7. Heatmap [11]

- **Build:** chart type `heatmap` for matrix and pivot. Drawn as an HTML table, because Chart.js has no built-in heatmap, and a table is easier to read with a screen reader.
- **First options:** `cellValue`, `percentageBase`, `colorScale`.
- **Main files:** new `src/heatmap.ts` and `src/heatmap.scss`.
- **Depends on:** 2, 3 for averages in cells.
- **Done when:** a 30 × 12 grid scrolls with fixed titles, and text stays readable on every cell color.

**Release after step 7.**

## C. Main release

### Step 8. Richer filters and segments [3]

- **Build, in two parts:** first the filter logic (several values, exclude, contains, answered or skipped, any or all), then the filter bar and segments.
- **First options:** `showFilterBar`, `allowMultipleFilterValues`, `segments`, `allowSaveSegments`.
- **Main files:** `src/dataProvider.ts`, `src/mongo/filters.ts`, a new filter bar widget.
- **Take care:** existing `setFilter` calls, saved states and server functions must keep working.
- **Depends on:** 1, 2.
- **Done when:** "Business customers who scored 6 or lower" can be saved, reloaded and applied, with equal results in the browser and in MongoDB.

### Step 9. Compare by [5]

- **Build:** the menu, the shared legend, and splitting for each kind of chart. Start with choice questions and numbers, then matrices, cards and trends. Other charts show a "not split" note.
- **First options:** `allowCompare`, `compareBy`, `compareFields`.
- **Main files:** `src/dashboard.ts`, `src/visualizerBase.ts`, `src/selectBase.ts`, `src/number.ts`, `src/matrix.ts`.
- **Depends on:** 2, 8 for comparing segments.
- **Done when:** one selection splits the whole dashboard, percentages are per group, and each group keeps its color.

### Step 10. Significance markers [6]

- **Build:** a small statistics module, `src/statistics/`, with tests for shares and averages and a correction for many comparisons. Then show markers in compared charts, heatmaps and cards.
- **First options:** `showSignificance`, `confidenceLevel`, `minGroupSize`.
- **Depends on:** 2, 9.
- **Done when:** results match published reference values or an established statistics package, and the texts never claim a cause.

### Step 11. Metric over time [13]

- **Build:** chart type `trend`, as a line in all three engines, with weekly intervals.
- **First options:** `metric`, `interval`, `splitBy`, `target`.
- **Depends on:** 5 for the metric module.
- **Done when:** empty periods are gaps, the unfinished period is dashed, and time zones don't move responses to another day.

### Step 12. Drill-through [18]

- **Build:** a side panel with the responses behind a bar, cell or point.
- **First options:** `allowDrillThrough`, `drillThroughFields`, `hiddenFields`, plus a function that supplies responses when the server provides only totals.
- **Main files:** a new response panel, and click handling in the three chart adapters.
- **Depends on:** 8.
- **Done when:** the number of listed responses always equals the number on the chart.

### Step 13. Templates [16]

- **Build:** template registration and question matching, with three templates first: NPS, customer satisfaction and employee engagement.
- **First options:** `template`, `templateFields`.
- **Depends on:** 5, 6, 9, 11.
- **Done when:** a typical NPS survey gets a good dashboard with a single option, and missing questions leave no empty tiles.

**Main release after step 13.**

## D. Reach and polish

### Step 14. Database components [24, part 2]

- **Build:** the MongoDB component for the query format, then one SQL component, starting with PostgreSQL. Add a test kit that runs the same queries in the browser and in each database.
- **First options:** `dataSource`, `allowedFields`, `maxGroups`.
- **Take care:** SQL values are always passed as parameters, and field names only come from `allowedFields`.
- **Depends on:** 1, 2, 8.
- **Done when:** the test kit passes for both databases.

### Step 15. Non-survey data [23]

- **Build:** the `fields` description, which creates the question-like objects that visualizers need. Then neutral wording.
- **First options:** `fields`, `recordName`.
- **Main files:** `src/dashboard.ts`, `src/dashboard-item.ts`.
- **Done when:** an order table gets a full dashboard without a survey, including filters and "Compare by".

### Step 16. Anonymity threshold [28]

- **Build:** the check on the server first, then the same behavior in the browser.
- **First options:** `minAnonymousGroup`, `minAnonymousComments`.
- **Covers:** all charts, sample size, comparisons, drill-through, and the later export and AI steps, which must include a test for it.
- **Depends on:** 14.
- **Done when:** tests that try to find a hidden group by subtraction fail to do so.

### Step 17. Flexible grid [20]

- **Build, in two parts:** sizes and resizing, then sections and text blocks.
- **First options:** `layoutMode`, `width`, `sections`.
- **Main files:** a new layout engine next to `src/muuri-layout-engine.ts`, `src/visualizationPanel.ts` and its styles.
- **Related issue:** #578.
- **Done when:** the layout is saved and restored, works with a keyboard, and becomes one column on a phone.

### Step 18. Colors [21]

- **Build:** a color module that chooses colors by the kind of answer and keeps them stable.
- **First options:** `colorMode`, `valueColors`.
- **Main files:** `src/theme.ts`, a new `src/colors.ts`, and the three engines' `setup.ts` files.
- **Done when:** an answer keeps its color after filtering and sorting, and the palettes pass a color blindness check in light and dark themes.

### Step 19. Export [19]

- **Build, in three parts:** one chart as an image, its numbers as CSV, then the PDF report. Choosing a PDF library is the first decision, and it should be an optional download.
- **First options:** `allowExportImage`, `allowExportData`, `allowExportPdf`.
- **Related issue:** #302.
- **Done when:** exports show the title, date range, filters and number of responses, no chart is cut between pages, and spreadsheets can't run formulas from responses.

### Step 20. Automatic layout [17]

- **Build:** rules that choose order, chart type and size.
- **First options:** `autoLayout`, `importance`.
- **Depends on:** 5, 6, 17.
- **Done when:** the rules give sensible results on the surveys in `examples/`, and changes made by users are kept.

## E. Advanced analysis

### Step 21. Relate two questions [7]

- **Build:** choose the check from the two data types, and add a dot chart for number pairs and the plain-language answer.
- **First options:** `allowRelate`, `relatedPair`. **Depends on:** 7, 10.
- **Done when:** all type combinations match reference values, and "no connection" is stated clearly.

### Step 22. Key drivers [8]

- **Build:** relative importance of topics, the map and the ranked list.
- **First options:** `outcomeField`, `driverFields`, `minResponses`. **Depends on:** 10.
- **Done when:** results match an established statistics package on a public dataset, and strongly overlapping topics don't break the calculation.

### Step 23. Automatic insights [9]

- **Build:** one finder per kind of finding, common ranking, and the panel.
- **First options:** `showInsights`, `groupFields`. **Depends on:** 10, 11.
- **Done when:** random test data produces almost no findings, and planted patterns are found.

### Step 24. Box plot [14]

- **Build:** chart type `boxplot`. Plotly and ApexCharts have it built in. For Chart.js, choose between an extra package and an SVG version.
- **First options:** `groupBy`, `showOutliers`. **Depends on:** 3.
- **Done when:** all three engines show the same quartiles.

### Step 25. Completion funnel [15]

- **Build:** steps by page, skipped pages, and the explanation shown when there are no unfinished responses.
- **First options:** `completedField`, `lastPageField`. **Depends on:** 2.
- **Done when:** pages hidden by survey logic aren't counted as losses.

### Step 26. Weighting [4]

- **Build:** ready-made weights first, then calculation from target shares.
- **First options:** `weightField`, `weightTargets`. **Depends on:** 2, 3, 10.
- **Done when:** every number on the dashboard is weighted consistently. A chart that can't be weighted says so.

## F. Optional AI

The dashboard includes no AI service. The application connects its own through a function. Each step uses a simulated service in tests.

### Step 27. Ask your data [26]

- **Build:** send the question and the survey description, receive a query in the format from step 2, check it, and run it.
- **First options:** `questionInterpreter`, `askableFields`. **Depends on:** 2, 8, 11.
- **Done when:** invalid or unexpected answers from the AI service are rejected with a clear message, and no responses are sent.

### Step 28. Themes and sentiment [25]

- **Build:** store topics and mood as additional fields, so that filters and comparisons work with them.
- **First options:** `textAnalyzer`, `topics`. **Depends on:** 8.
- **Done when:** a comment isn't analyzed twice, and AI output is displayed as plain text.

### Step 29. Written summaries [27]

- **Build:** a draft from the findings of step 23, with sources and a check of every number.
- **First options:** `summaryWriter`, `summaryLength`. **Depends on:** 23.
- **Done when:** a number that doesn't match its source is marked.
