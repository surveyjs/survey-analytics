# Step 1: Filters in Server Summaries – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Summaries calculated by MongoDB respect every dashboard filter, and never return data the user didn't ask for.

**Architecture:** A new module translates dashboard filters into MongoDB conditions. The adapter puts them into the first `$match` stage of each pipeline and uses the same conditions to count responses. In the browser, the dashboard gets the count through a new callback, ignores outdated answers, and shows a message when loading fails.

**Tech Stack:** TypeScript, mongodb 6, Vitest, mongodb-memory-server.

**Spec:** [../dashboard-improvements.md](../dashboard-improvements.md), feature 22.

## Confirmed defects

- `MongoDbAdapter.retrieveSummary` ignores its `filter` argument.
- For a type without a pipeline (for example `text` with `comment`), it runs an empty pipeline. This returns every raw document in the collection, including other surveys' responses.
- `DataProvider.getCount()` rejects when data comes from a function ("Cannot read properties of undefined").
- Found by reading: `getCalculatedValues()` lets a slow, outdated answer overwrite a newer one, and a failed request leaves no message for the user.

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

## Business case

- **Problem:** companies with many responses calculate totals in MongoDB. Their managers filter by region or period and get numbers for everyone, with no warning. Decisions are then based on wrong data.
- **Risk:** the adapter can return raw responses of other surveys. For a company that hosts surveys for several clients, this can become a data protection incident.
- **Value:** trustworthy numbers for the largest customers, less support work, and a safe base for selling the product to organizations with large datasets.

## Changes to discuss before starting

**Decision (2026-12-24):** the product owner told us to start step 1 with the proposals below, so all six apply as written in the "Proposal" column.

| # | Change | Kind | Proposal | Alternative |
|---|---|---|---|---|
| 1 | Filtered summaries show different numbers | Behavior | Apply filters always, because the old numbers are wrong | A switch to keep the old behavior |
| 2 | Chart types without a prepared query cause an error instead of returning raw documents | **Breaking** | Error, because raw documents of other surveys are exposed | Return only the documents of the requested survey |
| 3 | Filters that were ignored before can now be refused: unknown types, question names with a dot, operators in values | Possibly breaking | Refuse with a clear error | Ignore such filters and log a warning |
| 4 | `getCount()` can return `undefined` when the count is unknown; today it fails | Possibly breaking for TypeScript code | Return `undefined` | Keep failing, and handle it in the dashboard only |
| 5 | A chart shows a message when its data can't be loaded; today it shows none | Behavior | Show the message | Only report an event to the application |
| 6 | A cached result no longer sends another request | Behavior | Send one request | Leave as is |
| 7 | Charts match server counts to answers by value, not by position. Found during Task 7 and approved separately on 2026-12-24 for choice, Yes/No and matrix charts | Behavior, possibly breaking for custom servers | Match by value, and keep the position if no value is recognized | Leave as is: Yes and No can be swapped |

New names, which add to the API without breaking it: `getResponseCount`, `retrieveCount`, `allowedFilterFields`, `requiredFilter`.

## Global Constraints

- The browser's `DataProvider.filteredData` is the reference for what a filter means.
- Dashboards with in-memory data don't change.
- `createPipeline(surveyId, questionId, visualizerType, questionType)` keeps working without the new argument.
- No `/** */` comments for API members. Zero lint warnings.
- New texts go to `src/analytics-localization/english.ts` only.
- Minimum code: no new dependency, no options beyond the four listed in this plan.
- Don't start Task 1 until every row in "Changes to discuss before starting" has a decision. Update the tasks if a decision differs from the proposal.
- New public API needs an issue before the pull request: `getResponseCount`, `retrieveCount`, `allowedFilterFields`, `requiredFilter`.
- Work on a branch, `fix/mongo-summary-filters`. Leave the untracked `examples/pivot_*.js` files alone.

## Review Focus

1. "All time" arrives as `{}` after JSON removes undefined dates: it must mean "no restriction" (Task 1).
2. A filter value such as `{ "$ne": null }` sent by a browser must be refused, not run (Task 1).
3. Dates stored as text, and text that isn't a date, must behave as in the browser (Tasks 1 and 3).
4. A question name containing a dot must cause a clear error, not an unfiltered or empty result (Task 1).
5. Two quick clicks where the first answer arrives last must show the second result (Task 5).

**Known limit:** filters apply to fields inside a document's `json` property, where the adapter already looks. A date stored outside it, such as `createdAt`, can't be filtered by users in this step. Document this in Task 8.

---

### Task 1: Translate filters into MongoDB conditions

**Files:**
- Create: `src/mongo/filters.ts`
- Modify: `src/mongo/index.ts` (move `IFilterItem` to the new file, and re-export it)
- Test: `tests/mongo/filters.test.ts`

**Interfaces:**
- Produces:
  - `interface IFilterItem { field: string, value: any, type?: string }`
  - `createFilterConditions(filter: Array<IFilterItem>, allowedFields?: Array<string>): Array<Document>`

- [ ] **Step 1: Write the failing tests**

```ts
const f = (value: any, field = "q") => createFilterConditions([{ field, value }]);

test("simple value", () => {
  expect(f("a")).toStrictEqual([{ "json.q": { $eq: "a" } }]);
  expect(f(0)).toStrictEqual([{ "json.q": { $eq: 0 } }]);
  expect(f(false)).toStrictEqual([{ "json.q": { $eq: false } }]);
});
test("nothing to restrict", () => {
  expect(createFilterConditions(undefined)).toStrictEqual([]);
  expect(f(undefined)).toStrictEqual([]);
  expect(f({})).toStrictEqual([]);
  expect(f({ start: undefined, end: undefined })).toStrictEqual([]);
});
test("refuses unsafe or unsupported filters", () => {
  expect(() => f({ $ne: null })).toThrow("Invalid filter value");
  expect(() => f({ row: { $gt: "" } })).toThrow("Invalid filter value");
  expect(() => f("a", "$where")).toThrow("Invalid filter field");
  expect(() => f("a", "a.b")).toThrow("Invalid filter field");
  expect(() => createFilterConditions([{ field: "q", value: "a", type: ">" }])).toThrow("Unsupported filter type");
  expect(() => createFilterConditions([{ field: "x", value: "a" }], ["q"])).toThrow("is not allowed");
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/mongo/filters.test.ts`
Expected: FAIL, module `src/mongo/filters` not found.

- [ ] **Step 3: Implement `createFilterConditions`**

One condition per filter, all joined by AND by the caller. Rules by kind of value:

| Value | Condition |
|---|---|
| `undefined`, `{}`, or a range without numbers | none |
| string, number, boolean, null | `{ "json.<field>": { $eq: value } }`, which also matches arrays that contain the value |
| object with only `start` / `end`, each a number or undefined | range, see below |
| any other plain object | the answer, or one element of an array answer, has every given key with the given value |
| object with `__sa_series_name` (a row of a matrix with dropdowns) | the other keys, looked up under `json.<field>.<row>` |

For objects:
`{ $or: [ { $and: [ { "json.q": { $not: { $type: "array" } } }, { "json.q.key": { $eq: v } }, … ] }, { "json.q": { $elemMatch: { key: { $eq: v }, … } } } ] }`.
Refuse keys and row names that contain `.` or start with `$`, and refuse nested values that aren't a string, number, boolean or null. A missing `type` means `"="`.

A range is `start <= value < end`. This conversion was tried against numbers, dates and text:

```ts
const path = "$json." + field;
const convert = (to: string) => ({ $convert: { input: path, to, onError: null, onNull: null } });
const numeric = {
  $switch: {
    branches: [
      { case: { $isNumber: path }, then: path },
      { case: { $eq: [{ $type: path }, "date"] }, then: { $toLong: path } },
      { case: { $eq: [{ $type: path }, "string"] }, then: { $ifNull: [{ $toLong: convert("date") }, convert("double")] } }
    ],
    default: null
  }
};
// { $expr: { $and: [{ $ne: [numeric, null] }, { $gte: [numeric, start] }, { $lt: [numeric, end] }] } }
// Leave out the start or end part when it is undefined. The null check is required: null sorts below every number.
```

- [ ] **Step 4: Run the tests and see them pass**

Run: `npx vitest run tests/mongo/filters.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit** – `fix(mongo): translate dashboard filters into MongoDB conditions`

---

### Task 2: Apply filters to summaries and refuse unsupported types

**Files:**
- Modify: `src/mongo/pipelines.ts`, `src/mongo/index.ts` (`retrieveSummary`)
- Test: `tests/mongo/db-adapter.test.ts`

**Interfaces:**
- Consumes: `createFilterConditions` from Task 1.
- Produces:
  - `createPipeline(surveyId, questionId, visualizerType, questionType, conditions: Array<Document> = []): any[]`
  - `interface ISummaryRequestOptions { allowedFilterFields?: Array<string>, requiredFilter?: Document }`
  - `retrieveSummary(collectionName, surveyId, questionId, questionType, visualizerType, filter, options?: ISummaryRequestOptions)`
  - `createMatchStage(surveyId: string, conditions: Array<Document>): Document`, exported from `pipelines.ts`

`requiredFilter` is an ordinary MongoDB condition written by server code, such as `{ customerId: "c1" }`. It is trusted and must never be built from browser input without checks.

- [ ] **Step 1: Write the failing tests**

```ts
const rows = [
  { postid: "s1", customerId: "c1", json: { q1: "yes", country: "DE" } },
  { postid: "s1", customerId: "c1", json: { q1: "no", country: "AT" } },
  { postid: "s1", customerId: "c2", json: { q1: "yes", country: "DE" } },
  { postid: "s2", customerId: "c1", json: { q1: "yes", country: "DE" } }
];
const summary = (filter: any[], options?: any) =>
  adapter.retrieveSummary("test", "s1", "q1", "radiogroup", "radiogroup", filter, options);

test("retrieveSummary: applies the filter", async () => {
  await db.collection("test").insertMany(rows);
  expect(await summary([{ field: "country", type: "=", value: "DE" }])).toStrictEqual({ data: [[2]], values: ["yes"] });
  expect(await summary([])).toStrictEqual({ data: [[1, 2]], values: ["no", "yes"] });
});
test("retrieveSummary: the required filter always applies", async () => {
  await db.collection("test").insertMany(rows);
  expect(await summary([], { requiredFilter: { customerId: "c2" } })).toStrictEqual({ data: [[1]], values: ["yes"] });
});
test("retrieveSummary: rejects instead of returning unfiltered data", async () => {
  await expect(summary([{ field: "country", value: "DE" }], { allowedFilterFields: ["q1"] })).rejects.toThrow("is not allowed");
});
test("retrieveSummary: rejects types without a pipeline", async () => {
  await db.collection("test").insertMany(rows);
  await expect(adapter.retrieveSummary("test", "s1", "q1", "comment", "text", [])).rejects.toThrow("No summary is available");
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/mongo/db-adapter.test.ts`
Expected: the four new tests FAIL, and the 12 existing ones pass.

- [ ] **Step 3: Implement**

- `createMatchStage` returns `{ $match: { postid: surveyId } }` without conditions, and `{ $match: { $and: [{ postid: surveyId }, ...conditions] } }` with them. All seven pipelines use it instead of their own first stage.
- `createPipeline` throws `No summary is available for the "<visualizerType>" visualizer and the "<questionType>" question type` when there is no pipeline.
- `retrieveSummary` builds the conditions, adds `requiredFilter` when given, and rejects with the original `Error` if anything throws. Database errors keep today's `JSON.stringify(e)` form.

- [ ] **Step 4: Run the tests and see them pass**

Run: `npx vitest run tests/mongo`
Expected: PASS.

- [ ] **Step 5: Commit** – `fix(mongo): apply filters to summaries and reject unsupported types`

---

### Task 3: Count responses, and prove that both sides agree

**Files:**
- Modify: `src/mongo/index.ts`
- Test: `tests/mongo/filter-parity.test.ts`

**Interfaces:**
- Consumes: `createFilterConditions`, `createMatchStage`, `ISummaryRequestOptions`.
- Produces: `retrieveCount(collectionName: string, surveyId: string, filter: Array<IFilterItem>, options?: ISummaryRequestOptions): Promise<number>`

- [ ] **Step 1: Write the failing test**

Start `MongoMemoryServer` as in `db-adapter.test.ts`. Insert the rows once in `beforeAll`, each as `{ postid: "s", json: row }`.

```ts
const rows = [
  { choice: "a", tags: ["x", "y"], n: 5, d: "2024-05-01", m: { r1: 1, r2: 2 }, p: [{ k: "u", z: 1 }, { k: "v", z: 2 }] },
  { choice: "b", tags: ["y"], n: 10, d: "2024-06-01T10:00:00.000Z", m: { r1: 2, r2: 2 }, p: [{ k: "u", z: 2 }] },
  { choice: "a", tags: [], n: 0, d: "not a date" },
  { choice: "b", n: 7.5 },
  {}
];
const may = { start: Date.UTC(2024, 4, 1), end: Date.UTC(2024, 5, 1) };

test.each([
  ["no filter", {}, 5],
  ["choice", { choice: "a" }, 2],
  ["one of several answers", { tags: "y" }, 2],
  ["zero", { n: 0 }, 1],
  ["number range excludes its end", { n: { start: 5, end: 10 } }, 2],
  ["open range", { n: { start: 7, end: undefined } }, 2],
  ["empty range", { n: { start: undefined, end: undefined } }, 5],
  ["dates stored as text", { d: may }, 1],
  ["matrix row", { m: { r2: 2 } }, 2],
  ["same panel must match both", { p: { k: "u", z: 2 } }, 1],
  ["two filters", { choice: "b", tags: "y" }, 1],
])("same count in browser and database: %s", async (_name, filters, expected) => {
  const provider = new DataProvider(rows);
  Object.keys(filters).forEach(key => provider.setFilter(key, filters[key]));
  const sent = JSON.parse(JSON.stringify(provider.getFilters()));
  expect(provider.filteredData.length).toBe(expected);
  expect(await adapter.retrieveCount("test", "s", sent)).toBe(expected);
});
```

The JSON round trip is deliberate: it is what happens between browser and server.

If the first `expect` fails, the browser itself behaves differently from this table. Stop and report it. Don't change the expected number or the browser behavior on your own.

- [ ] **Step 2: Run it and see it fail**

Run: `npx vitest run tests/mongo/filter-parity.test.ts`
Expected: FAIL, `retrieveCount` is not a function.

- [ ] **Step 3: Implement `retrieveCount`**

Use `createMatchStage` followed by `{ $count: "count" }`. An empty result means 0. Handle errors as in `retrieveSummary`.

- [ ] **Step 4: Run the tests and see them pass**

Run: `npx vitest run tests/mongo`
Expected: PASS.

- [ ] **Step 5: Commit** – `feat(mongo): count filtered responses`

---

### Task 4: Show the server's response count

**Files:**
- Modify: `src/dataProvider.ts` (constructor, `getCount`), `src/visualizerBase.ts:284`, `src/visualizationPanel.ts` (options interface), `src/dashboard.ts:162,169`, `src/utils/dateRangeWidget.ts:269`
- Test: `tests/dataProvider.test.ts`, `tests/dashboard.test.ts`

**Interfaces:**
- Produces:
  - `type GetResponseCountFn = (params: { filter: Array<SummaryFilter> }) => Promise<number>`
  - `new DataProvider(data, getResponseCount?: GetResponseCountFn)`
  - `getCount(): Promise<number | undefined>`
  - option `getResponseCount?: GetResponseCountFn` on `IVisualizationPanelOptions`, inherited by `IDashboardOptions`
  - `DateRangeWidget.clearAnswersCount(): void`

- [ ] **Step 1: Write the failing tests**

```ts
test("getCount: asks the server when data is a function", async () => {
  const getResponseCount = vi.fn(() => Promise.resolve(42));
  const provider = new DataProvider((() => Promise.resolve([])) as any, getResponseCount);
  provider.setFilter("q", "a");
  expect(await provider.getCount()).toBe(42);
  expect(getResponseCount).toHaveBeenCalledWith({ filter: [{ field: "q", type: "=", value: "a" }] });
});
test("getCount: is unknown without a count function", async () => {
  const provider = new DataProvider((() => Promise.resolve([])) as any);
  expect(await provider.getCount()).toBe(undefined);
});
```

In `dashboard.test.ts`, create a dashboard with a `dateFieldName`, a data function and `getResponseCount`, and check the text of `.sa-count_text`:
- it shows `42 response(s)` after the count arrives;
- it is empty when `getResponseCount` rejects, even if an earlier count was shown;
- when the first of two requests finishes last, the second count stays.

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/dataProvider.test.ts tests/dashboard.test.ts`
Expected: the new tests FAIL, and the existing ones pass.

- [ ] **Step 3: Implement**

In `dashboard.ts`, replace both `getCount().then(…)` calls with one private method, `updateAnswersCount()`. It numbers its requests, ignores all but the latest, and calls `clearAnswersCount()` when the count is undefined or the request fails.

- [ ] **Step 4: Run the tests and see them pass**

Run the command from step 2. Expected: PASS.

- [ ] **Step 5: Commit** – `feat: show the response count for server-side data`

---

### Task 5: Ignore outdated answers and report failures

**Files:**
- Modify: `src/visualizerBase.ts` (`getCalculatedValues` at 1098, `renderContent` at 768), `src/analytics-localization/english.ts`
- Test: `tests/visualizerBase.test.ts`

**Interfaces:**
- Produces: text `dataLoadingError: "Couldn't load the data. Please try again."` and CSS class `sa-visualizer__error`

- [ ] **Step 1: Write the failing tests**

```ts
test("an outdated answer doesn't replace a newer one", async () => {
  const resolvers: Array<(data: any) => void> = [];
  const dataFn: any = () => new Promise(resolve => resolvers.push(resolve));
  const visualizer = new VisualizerBase(new QuestionTextModel("q"), dataFn);
  const first = visualizer.getCalculatedValues();
  visualizer["dataProvider"].setFilter("q", "a");
  const second = visualizer.getCalculatedValues();
  const oldData = { data: [[1]], values: ["old"] };
  const newData = { data: [[2]], values: ["new"] };
  resolvers.slice(1).forEach(resolve => resolve(newData));
  await second;
  resolvers[0](oldData);
  expect(await first).toStrictEqual(newData);
  expect(await second).toStrictEqual(newData);
  expect(visualizer["_calculationsCache"]).toStrictEqual(newData);
});
```

Add two rendering tests with a data function that rejects:
- the content shows one `.sa-visualizer__error` element with the new text and `role="alert"`, and no loading indicator;
- after the filter changes and the next request succeeds, the error is gone.

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/visualizerBase.test.ts`
Expected: the new tests FAIL.

- [ ] **Step 3: Implement**

- Remember the promise of the latest request. When an older request succeeds or fails, resolve it with the latest promise, without touching the cache or `loadingData`.
- `onDataChanged` also forgets the current request.
- Return right after resolving from the cache. Today, a cached result still sends another request.
- In `renderContent`, catch a failed `renderContentAsync` only when `dataProvider.dataFn` is set, and show the message. Errors with in-memory data stay visible to developers, as today.

- [ ] **Step 4: Run all unit tests**

Run: `npx vitest run`
Expected: PASS. If an existing test counted the repeated requests for cached results, report it before changing that test.

- [ ] **Step 5: Commit** – `fix: ignore outdated server answers and show loading errors`

---

### Task 6: Simplify and check everything

- [ ] **Step 1: Simplify.** Read the whole branch diff. Remove code that no test or requirement needs, and rewrite parts that are hard to follow.
- [ ] **Step 2: Check.**

Run: `npx vitest run && npm run lint && npm run build`
Expected: all succeed with zero warnings.

- [ ] **Step 3: Commit** if anything changed – `refactor: simplify server-side filtering`

---

### Task 7: Create the examples

**Files:**
- Modify: `examples/summary-remote.js`, `examples/summary-remote.html`
- Create in the `surveyjs-site-data` repository: `ExamplesV2/Dashboard/server-side-survey-data-aggregation/` with `index.json`, `documentation.md`, `options.js`, `survey.json`, `customfile_surveydata.js`
- Modify there: `ExamplesV2/Dashboard/sidebar.json`

- [ ] **Step 1: Local example.** Extend the existing remote example: its simulated server applies the filters it receives and supplies the response count. Add a date range.
- [ ] **Step 2: Check it in a browser** (`npm run start`): clicking a bar and changing the date range change both the charts and the count.
- [ ] **Step 3: Website demo.** Website demos run without a database, so simulate the server in the page. In `documentation.md`, show the real `retrieveSummary` and `retrieveCount` calls. Follow the files of `household-income-analysis-pivot-chart`.
- [ ] **Step 4: Commit separately** in each repository. In `surveyjs-site-data`, use a new branch, and leave its currently checked-out branch untouched. Publish only after the release.

---

### Task 8: Write the drafts

**Files:**
- Create: `proposals/drafts/01-mongo-summary-filters/api-reference.md`, `proposals/drafts/01-mongo-summary-filters/article.md`

- [ ] **Step 1: API reference draft** for `getResponseCount`, `retrieveSummary`, `retrieveCount`, `allowedFilterFields` and `requiredFilter`, in the format of `docs/api-reference/`. Don't add `/** */` comments to the code.
- [ ] **Step 2: Documentation article draft,** "Server-side summaries". Cover: connecting a dashboard to the adapter with a short example, `allowedFilterFields`, `requiredFilter` with the warning about browser input, supported chart types, the error for other types, and the known limit about fields outside `json`. Mention that MongoDB reads a date and time without a time zone as UTC, while browsers read it as local time.
- [ ] **Step 3: Release note draft** at the end of the article draft. List every confirmed change from "Changes to discuss before starting".
- [ ] **Step 4: Blog post.** Proposal: none, because this is a correction and not a noticeable feature. A security-related release note fits better. The product owner decides.
- [ ] **Step 5: Hand over all drafts for approval,** and update the status of step 1 in [../implementation-plan.md](../implementation-plan.md).
