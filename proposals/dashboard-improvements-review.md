# Dashboard Improvements: Open Corrections

This file lists inconsistencies found while reviewing [dashboard-improvements.md](dashboard-improvements.md), with a suggested fix for each. None of these fixes has been applied to that document yet. Item numbers refer to its descriptions.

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

## Corrections

### 1. `fields` has two meanings

- **Where:** Relate two questions (7), Dashboards for non-survey data (23)
- **Problem:** In 7, `fields` is the pair of questions to relate. In 23, it is the list that describes the data.
- **Suggested fix:** Rename the option in 7 to `relatedPair`.

### 2. `aggregation` and `metric` look like the same thing

- **Where:** More ways to summarize numbers (2), KPI card with trend (12), Metric over time (13)
- **Problem:** Item 2 uses `aggregation` to choose a summary, while 12 and 13 use `metric`. The document doesn't explain why.
- **Suggested fix:** Explain the difference. `aggregation` summarizes a number, such as its average or median. `metric` also covers measures such as NPS and "% of people who gave a certain answer".

### 3. Two ways to hide a question

- **Where:** Drill-through to responses (18), Dashboards for non-survey data (23), Ask your data (26), Written summaries (27)
- **Problem:** Item 18 has `hiddenFields`, and 23 has a `hidden` setting for each field. The AI features say "all except hidden ones" without saying which setting they mean.
- **Suggested fix:** State that both settings have the same effect everywhere: a hidden question never appears in charts, response lists or exports, and is never sent to an AI service.

### 4. Two lists of allowed fields

- **Where:** Filters that work with MongoDB summaries (22), Large datasets summarized in the database (24)
- **Problem:** `allowedFilterFields` and `allowedFields` overlap, and it is unclear which one wins.
- **Suggested fix:** State that `allowedFields` is the main list, and that filters can use only fields that are also in it.

### 5. The sample size line can reveal small groups

- **Where:** Sample size on every chart (1), Anonymity threshold (28)
- **Problem:** When results are hidden to protect anonymity, a line such as "3 of 4 people answered" could still reveal something about a very small group.
- **Suggested fix:** State in 28 that the sample size line is hidden together with the results.

### 6. New chart types would change existing dashboards

- **Where:** Diverging Likert bar (10), Heatmap (11), Box plot (14)
- **Problem:** New chart types would appear in the chart menus of existing dashboards. Other items promise that existing dashboards don't change.
- **Suggested fix:** Offer the new types only when they are listed in the existing `availableTypes` setting.

## Number of options

The document suggests about 150 options in total. Each is reasonable alone, but together they are a lot to document, test and support.

**Suggestion:** start each feature with its two or three most important options, and add the others when customers ask for them.
