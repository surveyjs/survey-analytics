# SurveyJS Dashboard: Proposed Improvements

This document describes proposed improvements to the summary (charts) part of SurveyJS Dashboard: what each one is, who it helps, and how it would feel to use. It does not cover the table view or implementation details.

Where an improvement needs settings, its description lists suggested options. Option names and defaults are suggestions, not a final design.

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

## Contents

A checked box means that the description has been reviewed and approved. It doesn't mean that the improvement is planned or built.

**Understanding the numbers**

- [x] 1. Sample size on every chart
- [x] 2. More ways to summarize numbers
- [x] 3. Richer filters and saved segments
- [x] 4. Response weighting

**Comparing and explaining**

- [x] 5. Compare by
- [x] 6. Significance markers
- [x] 7. Relate two questions
- [x] 8. Key drivers
- [x] 9. Automatic insights

**New visualizations**

- [x] 10. Diverging Likert bar
- [x] 11. Heatmap
- [x] 12. KPI card with trend
- [x] 13. Metric over time
- [x] 14. Box plot
- [x] 15. Completion funnel

**Ready-made dashboards**

- [x] 16. Dashboard templates
- [x] 17. Automatic layout

**Look and convenience**

- [x] 18. Drill-through to responses
- [x] 19. PDF and image export
- [x] 20. Flexible grid and sections
- [x] 21. Meaningful, consistent colors

**Working with any data**

- [x] 22. Filters that work with MongoDB summaries
- [x] 23. Dashboards for non-survey data
- [x] 24. Large datasets summarized in the database

**Optional AI features**

- [x] 25. Themes and sentiment in text answers
- [x] 26. Ask your data
- [x] 27. Written summaries

**Privacy**

- [x] 28. Anonymity threshold

---

## Understanding the numbers

### 1. Sample size on every chart

**In short:** every chart can say how many people its numbers are based on.

**The problem today.** The dashboard can show the total number of responses, but individual charts don't say how many people answered that particular question. The two can be very different, because questions may be optional or shown only to some people. "80% are satisfied" means one thing when 400 people answered and another when 5 did, yet both charts look equally convincing.

**What we propose.** Each chart shows a short, quiet line under its title:

> **How satisfied are you with our support?**
> 214 of 300 people answered

- The line updates when the user applies a filter, so it always matches what is on screen.
- For questions with several possible answers, it counts people, not selected answers. This explains why percentages can add up to more than 100%.
- When very few people answered, the line adds a gentle note, such as "Only 8 answers: treat with caution".

**Options.** Both can be set for the whole dashboard or for a single chart.

| Option | What it controls | Default |
|---|---|---|
| `showSampleSize` | Whether the line is shown | Off, so existing dashboards don't change |
| `smallSampleThreshold` | The number of answers below which the caution note appears; 0 turns the note off | 30 |

**Who benefits.** Anyone who makes decisions from the results or presents them to others, especially people without a research background.

**Example.** An HR manager filters the results to one department and sees that 90% are unhappy with their equipment. The line reads "9 of 11 people answered", so they talk to the team before ordering anything for the whole company.

**What it does not do.** It doesn't judge whether a difference between groups is real. That is covered by "Significance markers" (6).

### 2. More ways to summarize numbers

**In short:** choose the summary that fits the question: average, median, spread, share of total and more.

**The problem today.** For numeric answers, the dashboard offers the average, the lowest and highest values, and a count. When combining two questions in a pivot chart, it can only count or add up. An average alone can mislead: a few extreme answers pull it up or down, and it hides disagreement. Simple requests such as "average order value by region" can't be charted in a pivot at all.

**What we propose.** Add these summaries wherever numbers are shown, including pivot charts:

| Summary | The question it answers |
|---|---|
| Average | What is the overall level? (new in pivot charts) |
| Median | What does the person in the middle say? |
| Lowest and highest | What are the extremes? (new in pivot charts) |
| Percentile | What value are 90% of answers at or below? |
| Spread (standard deviation) | Do people agree, or are they divided? |
| Number of different values | How many different cities, products or customers are there? |
| Share of total | What part of the whole does each group make up? |

- Users switch between summaries from a menu on the chart, with no need to rebuild it.
- The chart always names the summary in use, such as "Median delivery time", so numbers aren't misread.
- Each summary has a one-sentence plain-language explanation on hover.

**Options.** These are set for a single chart. The list of choices can also be set for the whole dashboard.

| Option | What it controls | Default |
|---|---|---|
| `aggregation` | The summary shown first (already exists for pivot charts, with count and sum only) | As today |
| `availableAggregations` | Which summaries users can choose from | All that suit the data |
| `allowChangeAggregation` | Whether users can switch at all | Off, so existing dashboards don't change |
| `percentile` | Which percentile to show | 90 |

**Who benefits.** Analysts who now export data to a spreadsheet for these figures, and managers who need one fair number.

**Example.** A support team sees an average waiting time of 26 minutes and is alarmed. The median is 8 minutes. Most customers are served quickly, and a few very long waits distort the average, so the team investigates those cases instead of changing the whole process.

**What it does not do.** It doesn't support custom formulas that combine several questions, such as profit = price − cost. That could be a later addition.

### 3. Richer filters and saved segments

**In short:** describe exactly the group of people you want to look at, give it a name, and return to it in one click.

**The problem today.** Users filter the dashboard by clicking a chart, for example the "Germany" bar. This is quick, but limited: each question can be filtered by only one answer or one range at a time. "Germany or Austria", "everyone except students" and "comments that mention delivery" aren't possible. There is also no way to name a combination of filters and reuse it, so people rebuild it each time.

**What we propose.**

*Richer filters*

- **Several answers at once:** click "Germany", then "Austria", to see both.
- **Exclude:** everyone except a chosen answer.
- **Text search:** only responses containing a word or phrase.
- **Answered or skipped:** only people who did, or didn't, answer a question.
- **Any or all:** match every condition, or at least one of them.

*A filter bar* above the charts shows what is currently applied. Each condition can be removed on its own:

> Country: Germany, Austria ✕   Role: not Student ✕   **Clear all**   **Save as segment**

*Saved segments* are named sets of filters, such as "Unhappy customers in Europe". Users pick one from a list. A segment stores the conditions, not the people, so new responses that match are included automatically.

**Options.** These are set for the whole dashboard.

| Option | What it controls | Default |
|---|---|---|
| `showFilterBar` | Whether the filter bar is shown | Off, so existing dashboards don't change |
| `allowMultipleFilterValues` | Whether users can pick several answers to one question | Off, because it changes what a second click does |
| `filterFields` | Which questions can be used in the filter bar | All questions in the dashboard |
| `segments` | Ready-made segments supplied by whoever sets up the dashboard | None |
| `allowSaveSegments` | Whether users can create their own segments | Off |

The dashboard would pass user-created segments to the host application, which decides where to store them and who can see them.

**Who benefits.** Anyone who studies the same groups regularly, and teams who need everyone to use the same definition of a group.

**Example.** A product manager reviews "Business customers who scored us 6 or lower" every Monday. Today that takes several steps and can't be fully expressed. With a saved segment, they pick it from the list and the whole dashboard updates, including last week's new responses.

**What it does not do.** It shows one group at a time. Seeing groups side by side is covered by "Compare by" (5). Filters are also not a security feature: they don't prevent someone from accessing the hidden responses.

### 4. Response weighting

**In short:** correct the results when some groups answered more often than others, so the totals reflect the whole audience.

**The problem today.** The people who answer a survey rarely mirror the people it is about. One group may be keen to respond while another barely takes part. The dashboard counts every response equally, so the most active group dominates the totals. The only fix today is to adjust the data before it reaches the dashboard.

**What we propose.** Each response can count for a little more or a little less than one, to restore the right balance. There are two ways to set this up:

- **Use weights you already have.** Research agencies often supply a weight with each response. You tell the dashboard which field holds it.
- **Let the dashboard work them out.** You enter the real make-up of your audience, such as "50% office, 50% warehouse", and the dashboard calculates the weights.

Once set, weighting applies to every chart, average and score, so numbers don't contradict each other. To keep the results honest:

- A visible "Weighted" label appears whenever weighting is on.
- Users can switch between weighted and unweighted results to see the effect.
- The sample size line (1) always shows the real number of people, never a weighted one.
- A limit stops a few people from having an outsized influence, and the dashboard warns when that limit is reached.

**Options.** These are set for the whole dashboard, because weighting only some charts would be misleading.

| Option | What it controls | Default |
|---|---|---|
| `weightField` | The field that holds ready-made weights | None, so weighting is off |
| `weightTargets` | The real make-up of the audience, used to calculate weights; ignored if `weightField` is set | None |
| `maxWeight` | The most that one response can count for when the dashboard calculates weights | 5 |
| `allowToggleWeighting` | Whether users can switch to unweighted results | On when weighting is used |

**Who benefits.** Market researchers, HR teams, public organizations, and anyone who reports results on behalf of a larger population.

**Example.** A company has equal numbers of office and warehouse staff, but 240 office workers and only 60 warehouse workers respond. Satisfaction is 80% in the office and 40% in the warehouse. Without weighting, the dashboard reports 72% overall. With weighting, it reports 60%, which is a fairer picture of the company.

**What it does not do.** It can't speak for a group that didn't answer at all, and it can't fix a poorly designed survey. If only three people from a group responded, weighting makes those three voices louder, not more reliable.

## Comparing and explaining

### 5. Compare by

**In short:** pick one question, and the whole dashboard splits by its answers, so you can see how groups differ on everything at once.

**The problem today.** Most useful survey questions are comparisons. Do new customers feel differently from long-standing ones? Do managers and their teams see the same problems? Today users can filter to one group, remember the results, filter to another and compare from memory. A pivot chart can combine two questions, but it has to be set up separately for every pair. With 20 questions, that is a lot of work.

**What we propose.** A single "Compare by" menu at the top of the dashboard. The user picks a question, such as "Customer type", and every chart adapts at once:

```
Compare by: [ Customer type ▾ ]     ■ New (180)   ■ Long-standing (120)

Would you buy again?
  Yes      ■■■■■■■■■■■■■■■■  80%
           ■■■■■■■■■■■  55%
  Not sure ■■  10%
           ■■■■■  25%
  No       ■■  10%
           ■■■■  20%
```

- **Every chart uses its best form:** answers appear as side-by-side bars, scores as one card per group, trends as one line per group.
- **Fair comparison:** results are shown as percentages of each group, so a large group doesn't look more positive simply because it has more people.
- **Same colors everywhere:** each group keeps its color in every chart, with one shared legend at the top.
- **Compare with everyone:** an "All responses" group can be added as a reference.
- **Compare time periods** in the same way, such as this quarter and last quarter.
- **Compare saved segments** (3), such as "Unhappy customers in Europe" and "Everyone else".
- **Numbers and dates** are grouped into ranges, such as age 18–29 and 30–44.
- **One click to return** to the normal view.

Charts that can't be split sensibly, such as a word cloud, stay as they are and carry a small note saying so.

**Options.** These are set for the whole dashboard. A single chart can be excluded.

| Option | What it controls | Default |
|---|---|---|
| `allowCompare` | Whether the "Compare by" menu is shown | Off, so existing dashboards don't change |
| `compareBy` | The comparison applied when the dashboard opens | None |
| `compareFields` | Which questions users can compare by | Questions with a single choice, plus yes/no questions |
| `maxCompareGroups` | The most groups shown at once; the rest are combined as "Other" | 5 |
| `showCompareTotal` | Whether "All responses" is included as a reference | Off |
| `excludeFromCompare` | Keeps a single chart unsplit | Off |

**Who benefits.** Almost everyone who uses the dashboard: product, HR, marketing and research teams. It turns a question that needs an analyst into one click.

**Example.** A subscription company chooses "Compare by: Customer type". It sees that 80% of new customers would buy again, but only 55% of long-standing ones. Scrolling down, the same split shows that long-standing customers are much less happy with the price. In a minute, the team has both the problem and a likely reason, without building a single chart.

**What it does not do.** It splits by one question at a time, because more would make charts unreadable. It shows differences but doesn't say whether they could be chance. That is the next item, "Significance markers" (6).

### 6. Significance markers

**In short:** tells users whether a difference between groups is probably real or could easily be chance.

**The problem today.** Whenever you compare groups, the numbers almost never match exactly. If 62% of one team and 55% of another are satisfied, is that a real difference or luck of who happened to answer? With 45 and 40 answers, it could easily be luck. With several thousand, it would almost certainly be real. The charts look the same in both cases, so people act on differences that aren't there, or ignore ones that are.

**What we propose.** When the dashboard compares groups, it checks each difference in the background and marks the ones that are unlikely to be chance:

```
Would you buy again?            New (180)   Long-standing (120)
  Yes                             80% ▲            55% ▼
  Not sure                        10% ▼            25% ▲
  No                              10% ▼            20% ▲

▲ ▼  clearly higher or lower than the other group
```

- **Simple markers:** an arrow means "this difference is probably real". No arrow means "we can't be sure".
- **Plain explanations:** hovering shows a sentence such as "New customers chose Yes more often than long-standing customers. A difference this large would rarely appear by chance."
- **Details for experts:** the test used and its exact result are one click away, and never in the way.
- **Too few answers:** if a group is too small to judge, the dashboard says so instead of guessing.
- **Protection from false alarms:** checking dozens of differences at once always produces a few that look real by accident. The dashboard can apply a stricter standard to allow for this.
- **Works where groups are compared:** "Compare by" (5), heatmaps (11), pivot charts, and changes on KPI cards (12).

**Options.** These are set for the whole dashboard.

| Option | What it controls | Default |
|---|---|---|
| `showSignificance` | Whether markers are shown | Off, so existing dashboards don't change |
| `confidenceLevel` | How sure the dashboard must be: 90%, 95% or 99% | 95% |
| `minGroupSize` | The fewest answers a group needs to be tested | 30 |
| `compareAgainst` | Whether each group is tested against the other groups or against everyone else combined | Everyone else combined |
| `adjustForManyComparisons` | Whether the stricter standard is applied | On |
| `showTestDetails` | Whether expert details are available | On |

**Who benefits.** Managers get a safeguard against wrong conclusions. Researchers and analysts save the time they now spend exporting data to a statistics program.

**Example.** After a survey, two office locations show satisfaction of 62% and 55%, and the second office's manager is asked to explain. The dashboard shows no marker, and says that a gap this size could easily be chance with so few answers. The company avoids blaming someone for random variation and looks at the marked differences instead.

**What it does not do.** "Probably real" doesn't mean "important": with thousands of answers, even a one-point gap can be marked. It also says nothing about the cause. The results are most reliable when the people who answered fairly represent the whole group, which no calculation can guarantee.

### 7. Relate two questions

**In short:** choose any two questions, and the dashboard shows how they are connected and explains it in plain words.

**The problem today.** People often have a hunch: "I think customers who wait longer give lower ratings." To check it now, they need to know which chart suits those two questions, set up a pivot, and judge the result by eye. The dashboard can't say whether there is a connection, how strong it is, or whether it could be chance. Choosing the right statistical method takes training that most users don't have.

**What we propose.** A simple two-step view. The user picks two questions, and the dashboard picks a suitable chart and check for them:

| The two questions are… | Example | What the user sees |
|---|---|---|
| Two choices | Country and favorite product | A heatmap with the unusual combinations marked |
| A choice and a number | Branch and waiting time | A box plot or averages for each group |
| Two numbers or ratings | Waiting time and satisfaction | A dot for each response, with a line showing the general direction |

Above the chart is a short answer in everyday language:

> **There is a moderate connection.** People who waited longer tended to be less satisfied. This is unlikely to be chance (214 answers).

- **Strength in words:** none, weak, moderate or strong, with the exact figure available for experts.
- **"No connection" is an answer too:** the dashboard says so clearly, which saves people from chasing a false idea.
- **Suggestions:** for a chosen question, the dashboard can list the others most strongly connected to it.
- **Keep the result:** a useful view can be added to the dashboard as a regular chart.

**Options.** The first two are set for the whole dashboard, and the rest for a single "relate" chart, which would be called `relate`.

| Option | What it controls | Default |
|---|---|---|
| `allowRelate` | Whether users can open this view | Off |
| `relateFields` | Which questions can be chosen | All except free text |
| `fields` | The two questions shown in a prepared chart | None |
| `showExplanation` | Whether the plain-language answer is shown | On |
| `showTestDetails` | Whether expert details are available | On |
| `showSuggestions` | Whether strongly connected questions are suggested | On |

The confidence level and smallest group size come from "Significance markers" (6), so both features always agree.

**Who benefits.** Curious users without statistical training, and analysts who want a quick first look before deeper work.

**Example.** A training company believes that longer courses get better ratings. It picks "Course length" and "Overall rating", and the dashboard answers: "No clear connection." The suggestions show that "The trainer answered my questions" is strongly connected to the rating. The company invests in its trainers instead of longer courses.

**What it does not do.** A connection isn't proof that one thing causes another: both may depend on something else. The explanation text must never suggest otherwise. It also looks at only two questions at a time. Weighing many questions together is covered by "Key drivers" (8).

### 8. Key drivers

**In short:** shows which topics matter most for overall satisfaction and how well you do on each, so you know what to improve first.

**The problem today.** Many surveys ask for an overall score, then for ratings of separate topics such as price, quality, delivery and support. The dashboard shows how each topic scored, which tempts teams to fix the lowest score first. But the lowest score may belong to something customers hardly care about, while a slightly better score hides what really shapes their opinion.

**What we propose.** A map that places each topic by two things: how well you do (left to right) and how strongly it is linked to the overall score (bottom to top):

```
 Strong link ▲
             │  IMPROVE FIRST      │  KEEP IT UP
             │                     │
             │     ● Support       │        ● Quality
             │        ● Delivery   │
             │─────────────────────┼─────────────────────
             │  WATCH              │  MAINTAIN
             │                     │
             │  ● Packaging        │     ● Website
             │                     │             ● Design
  Weak link  └────────────────────────────────────────────►
               Low score                        High score
```

- **Clear priorities:** topics in the top left matter most and score poorly, so they come first.
- **Ranked list:** the same result is available as a simple list from strongest to weakest link.
- **One-sentence summary:** "Support is strongly linked to overall satisfaction and has one of your lowest scores."
- **Overlap handled fairly:** topics are often related, such as delivery and support. The method shares the credit between them instead of counting it twice.
- **Works with filters:** see whether different groups have different priorities.

**Options.** These are set for a single chart, which would be called `keydrivers`.

| Option | What it controls | Default |
|---|---|---|
| `outcomeField` | The overall score to explain, such as satisfaction or NPS | None; must be set |
| `driverFields` | The topics to include | None; must be set |
| `view` | Map or ranked list | Map |
| `scoreType` | Whether the score is an average or the share of positive answers | Average |
| `quadrantLines` | Where the dividing lines go: at the average or at fixed values | Average |
| `minResponses` | The fewest complete answers needed to show a result | 100, or 30 per topic if that is more |
| `showSummary` | Whether the one-sentence summary is shown | On |

**What it needs.** One overall question, several topic ratings, and enough people who answered all of them. With too few answers the result can be unstable, so the dashboard shows how many more are needed instead of an unreliable map.

**Who benefits.** Customer experience and HR teams, product managers, and anyone with a limited budget who must choose what to work on.

**Example.** An online shop's lowest score is for packaging, so the team plans to redesign it. The map shows that packaging has little connection with overall satisfaction. Support scores slightly better but has a much stronger link. The shop hires another support person and leaves the packaging as it is.

**What it does not do.** It shows which topics move together with the overall score. It doesn't prove that improving one will raise the other. The chart should say "linked to", never "causes". It also can't discover topics the survey didn't ask about.

### 9. Automatic insights

**In short:** the dashboard looks through the results for you and lists the findings most worth your attention.

**The problem today.** A survey with 30 questions produces 30 charts, and hundreds of possible comparisons between groups. Nobody checks them all. Users scroll through, notice whatever catches the eye, and may miss the most important result because it was in the 27th chart or appeared only when split by region. The dashboard shows everything with equal weight and never says "look here".

**What we propose.** An "Insights" panel with a short list of findings, ordered by importance and written as plain sentences:

> **What stands out** (last 30 days, 640 responses)
>
> 1. **Satisfaction with delivery fell** from 4.3 to 3.7 compared with the previous 30 days. *View chart*
> 2. **Long-standing customers are less loyal:** 55% would buy again, compared with 80% of new customers. *View chart*
> 3. **Opinions on price are divided:** most people chose either the lowest or the highest rating. *View chart*
> 4. **Many people skipped "Company size":** only 41% of those who saw it answered. *View chart*

- **Kinds of findings:** changes over time, differences between groups, strong connections between questions, divided opinions, unusual values, and questions that many people skip.
- **Every finding can be checked:** "View chart" opens the chart behind the sentence, with the right filters already applied.
- **Only solid findings:** the panel uses the same checks as "Significance markers" (6), so random differences are left out.
- **Nothing to report?** The panel says so, rather than filling the list with trivia.
- **User control:** a finding can be hidden if it isn't useful, or added to the dashboard as a chart.

This feature uses fixed rules and calculations, not artificial intelligence. The same data always gives the same findings, and no data leaves the application.

**Options.** These are set for the whole dashboard.

| Option | What it controls | Default |
|---|---|---|
| `showInsights` | Whether the panel is available | Off |
| `maxInsights` | The most findings listed | 5 |
| `insightTypes` | Which kinds of findings to look for | All |
| `insightFields` | Which questions to include | All except free text |
| `groupFields` | Which questions to use when looking for group differences | Same as in "Compare by" (5) |
| `minDifference` | The smallest difference worth mentioning | 10 percentage points for shares |

`groupFields` deserves attention: some comparisons, such as by gender or ethnicity, may be sensitive, so whoever sets up the dashboard should decide on them deliberately.

**Who benefits.** Busy managers who want the main points in a minute, and analysts who want a starting list for a closer look.

**Example.** An event organizer opens the results of a 25-question feedback form. Ratings look good overall. The first finding says that visitors on the second day were far less satisfied with the catering. The chart confirms it, and the organizer recalls that food ran out that afternoon. In the ordinary charts, the good first-day ratings had hidden the problem.

**What it does not do.** It finds patterns but doesn't know your business, so it can't tell which ones matter to you or why they happened. It also doesn't read free-text answers. That is covered by "Themes and sentiment in text answers" (25).

## New visualizations

### 10. Diverging Likert bar

**In short:** one compact chart for "agree or disagree" questions, showing at a glance which statements people support and which they reject.

**The problem today.** Rating statements on a scale from "Strongly disagree" to "Strongly agree" is one of the most common survey formats. The dashboard shows the results as grouped bars, stacked bars or pies. With several statements and five answers each, readers face dozens of colored pieces and have to work out for themselves whether the overall mood is good or bad.

**What we propose.** Each statement gets one bar around a shared center line. Negative answers extend to the left and positive answers to the right, so the further right a bar sits, the better the result:

```
             ▓ Disagree   ░ Neutral   █ Agree                   Agree  Net
Easy to use                  ▓▓▓▓▓▓░░░│░░░████████████████████████████ 70%   +55
Good value             ▓▓▓▓▓▓▓▓▓▓░░░░░│░░░░░████████████████████       50%   +25
Fast support ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░│░░░████████████                 30%   -25
```

- **Strength is visible:** in the real chart, "strongly" answers use a darker shade than milder ones.
- **Two simple figures** appear beside each bar: the share of positive answers, and the net score (positive minus negative).
- **Sorting:** statements can run from best to worst, so strengths and problems stand out.
- **"Not applicable" answers** are kept out of the bar and shown separately, so they don't distort the picture.

It suits matrix questions and single rating questions, as an extra choice in the chart type menu.

**Options.** These are set for a single chart. The chart type itself would be called `divergingbar`.

| Option | What it controls | Default |
|---|---|---|
| `neutralPosition` | Where neutral answers go: in the center, in a separate column, or hidden | Center |
| `showPositiveShare` | Whether the share of positive answers is shown | On |
| `showNetScore` | Whether the net score is shown | On |
| `positiveValues`, `negativeValues` | Which answers count as positive or negative | Upper and lower halves of the scale |
| `notApplicableValues` | Which answers to keep out of the bar | None |
| `sortStatements` | Survey order, best first or worst first | Survey order |

**Who benefits.** HR, customer experience, education and research teams, and anyone presenting results to people who have only a few seconds to look.

**Example.** An employee survey has 12 statements about working life. Sorted from worst to best, the chart puts "I have opportunities to grow" at the top with a net score of −25. The leadership team sees its first priority without studying 60 separate numbers.

**What it does not do.** It isn't meant for questions without a natural negative-to-positive order, such as "Which city do you live in?". It is also not the best way to compare groups of people on one statement, where a regular stacked bar is easier to read.

### 11. Heatmap

**In short:** a colored grid that shows where the high and low values are when there is too much data for bars.

**The problem today.** Some questions produce a lot of numbers. A matrix with 10 rows and 6 columns has 60 values, and combining two questions, such as department and satisfaction, can produce just as many. As bars, these become a crowded forest of thin columns with a long legend. A plain table is tidier, but readers have to check every number to find what stands out.

**What we propose.** Show the data as a grid where each cell has both a number and a background color. The stronger the color, the higher the value, so patterns appear before anyone reads a single figure:

| Satisfied with… | Sales | Support | Warehouse | IT |
|---|---|---|---|---|
| Pay | 62% | 58% | 41% | 71% |
| Manager | 81% | 77% | 74% | 80% |
| Equipment | 75% | 69% | **28%** | 88% |
| Work-life balance | 49% | 52% | 66% | 73% |

*In the real chart, "Equipment" in the warehouse would immediately stand out by color.*

- **Two typical uses:** a single matrix question, or any two questions combined in a pivot chart.
- **Choice of percentages:** share of the row, of the column or of everyone. The chart states which one is in use.
- **Averages too:** cells can show an average score instead of a share of people.
- **Click to filter:** clicking a cell filters the rest of the dashboard to those people.
- **Readable for everyone:** numbers stay visible, so nobody has to rely on color alone.
- **Large grids** scroll, while row and column titles stay in place.

**Options.** These are set for a single chart. The chart type itself would be called `heatmap`.

| Option | What it controls | Default |
|---|---|---|
| `cellValue` | What cells show: number of people, percentage or average | Percentage |
| `percentageBase` | What percentages are based on: row, column or everyone | Row |
| `colorScale` | One color from light to dark, or two colors around a midpoint | One color |
| `colorMidpoint` | The value where two colors meet, such as a target of 70% | Middle of the range |
| `showCellValues` | Whether numbers appear in the cells | On |
| `showTotals` | Whether row and column totals are shown | Off |

**Who benefits.** HR teams comparing departments, researchers working with crosstabs, and managers looking for problem areas across many teams or locations.

**Example.** An HR director reviews four topics across four departments. Instead of comparing 16 bars, they see one cell in a clearly different color: only 28% of warehouse staff are satisfied with their equipment. The problem belongs to one team and one topic, not the whole company.

**What it does not do.** It shows where values are high or low, not whether the differences are meaningful. That is covered by "Significance markers" (6). For small amounts of data, a simple bar chart is still clearer.

### 12. KPI card with trend

**In short:** one key number, with the context that tells you whether it's good news or bad.

**The problem today.** The dashboard has a card that shows a single large number, such as the total number of responses. But a number alone raises more questions than it answers. Is an average rating of 4.2 good? Is it better than last month? Are we close to our goal? To find out, users have to change the date range, remember the earlier number and compare the two themselves.

**What we propose.** Keep the large number and add a little context around it:

```
┌───────────────────────────────┐
│ Customer satisfaction         │
│                               │
│ 4.2       ▲ 0.3               │
│           vs previous 30 days │
│ ▁▂▂▃▃▅▄▆▇                     │
│ Target 4.5   ███████████░     │
└───────────────────────────────┘
```

- **Change:** how the number moved compared with an earlier period, shown with an arrow, a color and a figure.
- **Mini chart:** a small line showing how the number developed over time.
- **Target:** an optional goal and how close you are to it.
- **Good or bad:** for some measures, such as waiting time or complaints, lower is better. The card can be told this, so a fall appears as good news.
- **Any key measure:** average, median, number of responses, NPS, or the share of people who gave a certain answer, such as "% who would buy again".
- **Rows of cards:** several cards can sit side by side as a summary at the top of the dashboard.

The change follows the dashboard's date filter. If the user selects the last 7 days, the card compares them with the 7 days before.

**Options.** These are set for a single card. The change and mini chart need a date for each response, using the dashboard's existing `dateFieldName` setting.

| Option | What it controls | Default |
|---|---|---|
| `metric` | The measure shown on the card | Average for numbers, otherwise number of responses |
| `metricValues` | The answers to count when showing a share of people | None |
| `compareWith` | The previous period, the same period last year, or nothing | Nothing, so existing cards don't change |
| `showSparkline` | Whether the mini chart is shown | Off |
| `target` | The goal to compare with | None |
| `lowerIsBetter` | Whether a fall is good news | Off |
| `valueFormat` | How the number is written, such as 4.2, 84% or $1,200 | Based on the data |

**Who benefits.** Managers and executives who check results briefly and often, and anyone who opens a dashboard mainly to ask "Is everything all right?"

**Example.** A hotel manager opens the dashboard each Monday. Satisfaction is 4.2, up 0.3, with a target of 4.5. The card for "Average check-in time" shows 9 minutes, up 3, in red. In five seconds, the manager knows guests are happier overall and that check-in needs attention.

**What it does not do.** It shows that a number changed, not why. A small change may also be chance, especially with few responses, so the caution note from "Sample size on every chart" (1) applies here too.

### 13. Metric over time

**In short:** a line that shows whether a result is getting better or worse, week by week or month by month.

**The problem today.** The dashboard can show how many responses arrived over time, and it can add up a number per month or year. But it can't show how an *opinion* changed: the average rating per month, NPS per quarter, or the share of customers who would buy again. For surveys that run continuously, this is often the most important question. Users now answer it by changing the date range again and again and writing down the results. Weekly intervals aren't available either.

**What we propose.** A line chart that shows one chosen measure at regular intervals:

- **Choose the measure:** average, median, NPS, number of responses, or the share of people who gave a certain answer.
- **Choose the interval:** day, week, month, quarter or year, or let the dashboard decide.
- **Several lines:** split the result by a question, such as one line per country or product.
- **Smoothing:** an optional averaged line calms random ups and downs, so the general direction is easier to see.
- **Target line:** shows when results were above or below the goal.
- **Event notes:** mark important dates, such as "New website launched", to connect changes with their possible causes.

Two details keep the picture honest. The current, unfinished period is drawn as a dashed line, so half a month isn't mistaken for a sudden drop. Periods with very few responses are marked, and periods with none appear as gaps rather than zeros.

**Options.** These are set for a single chart, which would be called `trend`. It needs a date for each response.

| Option | What it controls | Default |
|---|---|---|
| `metric` | The measure shown | Average for numbers, otherwise number of responses |
| `metricValues` | The answers to count when showing a share of people | None |
| `dateField` | Which date to use | The dashboard's `dateFieldName` |
| `interval` | Day, week, month, quarter, year or automatic | Automatic |
| `weekStart` | Whether weeks start on Monday or Sunday | Monday |
| `splitBy` | The question used to draw several lines | None |
| `movingAverage` | How many periods to average for smoothing | Off |
| `target` | The goal line | None |
| `events` | Dates and labels to mark on the chart | None |

**Who benefits.** Customer experience teams, HR teams running regular pulse surveys, and anyone who needs to show whether a change worked.

**Example.** A software company redesigns its support page in March and marks the date on the chart. Average satisfaction stayed around 3.6 for months, then climbed to 4.1 by May. Split by customer type, the chart shows that new customers account for almost all of the improvement, so the team turns to long-standing customers next.

**What it does not do.** It doesn't predict future results or prove that an event caused a change. For a quick "up or down since last month", the KPI card (12) is simpler.

### 14. Box plot

**In short:** compares how numbers are spread across groups, and reveals differences that averages hide.

**The problem today.** To compare a number between groups, such as waiting time by branch, people usually look at one figure per group. But two groups can have almost the same typical value and very different experiences: one steady, the other a mix of excellent and terrible. The dashboard has a histogram that shows the spread, but comparing several histograms by eye is hard work.

**What we propose.** Each group gets one compact shape, all on the same scale:

```
Waiting time by branch

North       ├────████│█████────────┤
South      ├───███████│███████████████████─────────────────┤
       0         10        20        30        40        50        minutes
```

How to read it:

- **The line inside the box** is the middle person's answer (the median).
- **The box** covers the middle half of all answers. A short box means similar experiences, and a long box means varied ones.
- **The thin lines** reach out to the lowest and highest usual values.
- **Separate dots** mark unusually low or high answers.

Because many people have never seen this chart, it includes help:

- A small "How to read this chart" link opens a short explanation with a picture.
- Hovering over a group gives a sentence such as "Half of the people in South waited between 8 and 34 minutes."
- Groups can be sorted by their median or by how much they vary.
- Individual answers can be shown as dots, which is useful when groups are small.

**Options.** These are set for a single chart. The chart type itself would be called `boxplot`.

| Option | What it controls | Default |
|---|---|---|
| `groupBy` | The question that defines the groups | None, which shows one box for everyone |
| `showOutliers` | Whether unusual values appear as separate dots | On |
| `showMean` | Whether the average is marked as well | Off |
| `showPoints` | Whether individual answers are shown | Off |
| `sortGroups` | Survey order, by median or by spread | Survey order |
| `showReadingHelp` | Whether the "How to read this chart" link is shown | On |

**Who benefits.** Analysts, researchers and educators, and operations teams who care about consistent service as much as a good average.

**Example.** A clinic compares waiting times at two branches. The typical wait is almost the same: 14 minutes in North and 15 in South. The box plot shows that North is predictable, while a quarter of South's patients wait 34 minutes or more. Looking only at the typical wait, the clinic would have seen no problem.

**What it does not do.** It is for numbers with many possible values, such as time, money, age or test scores. For ratings from 1 to 5, the diverging Likert bar (10) or a regular bar chart is clearer. It is also not ideal for a general audience, so it would be an available choice and never the default chart.

### 15. Completion funnel

**In short:** shows how many people reach each step of a survey or form, and where they give up.

**The problem today.** The dashboard analyzes the answers people gave, but says nothing about the people who started and left. Losing half of the respondents on one confusing page is a serious problem: there is less data, and those who stay may differ from those who leave. For registration or order forms, every lost person is a lost customer. Today this problem isn't visible at all.

**What we propose.** A funnel with one bar per page, from "Started" to "Completed":

```
Started        ████████████████████████████████████████   1000  100%
1. About you   ██████████████████████████████████████      940   94%
2. Your order  ███████████████████████████████████         870   87%
3. Payment     █████████████████████                       520   52%   ◄ biggest loss
Completed      ███████████████████                         480   48%
```

*Each page's bar shows how many people finished that page.*

- **The biggest loss is highlighted,** so the problem page is obvious.
- **Zoom in:** clicking a page shows its questions, and which one people answered last before leaving.
- **Fair counting:** if a page is skipped on purpose because it doesn't apply to someone, that person isn't counted as lost.
- **Compare groups:** see the funnel for phones and computers, or for this month and last month.
- **Time (optional):** the typical time to complete the survey, shown as a median so that one person who left the page open overnight doesn't distort it.

**Options.** These are set for a single chart, which would be called `funnel`.

| Option | What it controls | Default |
|---|---|---|
| `completedField` | The field that says whether a response was finished | None; must be set |
| `lastPageField` | The field that holds the last page reached | None; estimated from the last answered question |
| `durationField` | The field that holds the time spent | None, so time isn't shown |
| `stepBy` | Whether steps are pages or questions | Pages |
| `highlightBiggestLoss` | Whether the largest loss is marked | On |
| `inactiveAfter` | How long someone must be inactive before they count as having left | 24 hours |

**What it needs.** This chart works only if the application saves unfinished responses, which many don't do today. Without them, everyone appears to have completed the survey. In that case, the dashboard should show a short explanation instead of a misleading perfect funnel. Applications that save partial answers must also make sure their privacy notice allows it.

**Who benefits.** Survey authors who want more complete responses, and teams responsible for registration, application or order forms.

**Example.** An online shop sees that 48% of people complete its order form. The funnel shows that 350 of the 520 people lost leave on the payment page. Zooming in, the team finds that most stop at "Company tax number", which private customers don't have. They make the question optional and watch the next month's funnel.

**What it does not do.** It shows where people leave, not why. It also doesn't count people who saw a link to the survey but never opened it.

## Ready-made dashboards

### 16. Dashboard templates

**In short:** ready-made dashboards for common kinds of surveys, so a useful result appears in minutes instead of hours.

**The problem today.** By default, the dashboard shows one chart per question in survey order. That is a fair start, but not a report. To build a good one, someone has to know which charts suit the survey, configure each one, and arrange them. Every customer repeats this work, even though most customer satisfaction or employee surveys need nearly the same dashboard. New users who see only the default view may never learn what the product can do.

**What we propose.** A set of templates, each designed around the questions its readers usually ask:

| Template | What it puts first |
|---|---|
| NPS | The score and its trend, promoters and detractors, reasons given by each group |
| Customer satisfaction | Satisfaction score, change over time, what matters most, comments |
| Employee engagement | Overall engagement, a statement-by-statement view, a comparison of departments |
| Event feedback | Overall rating, ratings by session or speaker, suggestions |
| Course evaluation | Course and teacher ratings, comparison with earlier courses, comments |
| Quiz results | Average score, spread of scores, hardest questions |
| Form performance | Completions, where people leave, typical time to finish |

- **Automatic matching:** the template finds suitable questions in the survey, such as a 0–10 rating for NPS. Whoever sets up the dashboard can correct a wrong match.
- **Nothing breaks when something is missing:** if a survey has no date or no comments, those parts are left out.
- **A starting point:** everything can be changed, moved or removed afterwards.
- **Your own templates:** a company can save its preferred layout and reuse it for all its surveys, which keeps reports consistent.
- **Matching survey and dashboard:** a survey template and its dashboard template could be offered together.

**Options.** These are set for the whole dashboard.

| Option | What it controls | Default |
|---|---|---|
| `template` | The template to use | None, which keeps the current view |
| `templateFields` | Which question plays which role, such as "this is the NPS question" | Matched automatically |
| `showUnusedQuestions` | Whether questions not used by the template appear below it | On |
| `allowChangeTemplate` | Whether users can switch templates themselves | Off |

A company's own templates would be registered once in the application, and then used by name like the built-in ones.

**Who benefits.** Developers who want a good result quickly, product teams evaluating SurveyJS, and companies that run the same kind of survey many times.

**Example.** A software company adds an NPS survey to its product. The developer chooses the NPS template and names no questions, because the 0–10 rating is recognized automatically. Management sees the score, its trend, and what unhappy customers wrote, on the first day. Later, the team adds a chart by country.

**What it does not do.** A template arranges and explains results, but it can't make up for questions that weren't asked. Some templates also depend on other items in this document, such as the trend chart (13) or completion funnel (15). They would start in a simpler form and improve as those features arrive.

### 17. Automatic layout

**In short:** the dashboard arranges itself sensibly for any survey: key numbers first, related questions together, and the right chart for each question.

**The problem today.** Without extra setup, charts appear in the order of the questions in the survey. But a good order for *asking* is rarely a good order for *reading*. Surveys often begin with simple facts such as age and country, and leave the overall opinion for the end, so the most important result sits at the bottom. A yes/no question gets as much attention as a key score. Templates (16) solve this for common survey types, but many surveys don't fit one.

**What we propose.** The dashboard looks at the survey and the answers, and builds an arrangement in four parts:

```
┌─────────┐ ┌─────────┐ ┌─────────┐
│   640   │ │   4.2   │ │   +38   │   1. Key numbers
│responses│ │ average │ │   NPS   │
└─────────┘ └─────────┘ └─────────┘
┌───────────────────────────────────┐
│ Satisfaction over time            │   2. Main results
└───────────────────────────────────┘
┌────────────────┐ ┌────────────────┐
│ Delivery       │ │ Support        │   3. Details, grouped
└────────────────┘ └────────────────┘      by survey page
┌───────────────────────────────────┐
│ Comments                          │   4. Text answers and
└───────────────────────────────────┘      background facts
```

- **A suitable chart for each question:** two or three choices become a doughnut, many choices become bars sorted by size, and agreement scales become the diverging bar (10).
- **A suitable size:** a yes/no question takes little space, and a large matrix gets the full width.
- **Survey pages become sections,** with their titles as headings, so related questions stay together.
- **Less clutter:** questions nobody has answered are collapsed at the end.
- **Steady behavior:** the arrangement is decided once and doesn't jump around as new responses arrive. "Arrange again" repeats it on request.
- **Your changes win:** anything a user moves or resizes stays where they put it.

**Options.** These are set for the whole dashboard, except the last one, which is set for a single chart.

| Option | What it controls | Default |
|---|---|---|
| `autoLayout` | Whether the dashboard arranges itself | Off, which keeps survey order |
| `autoChartType` | Whether chart types are chosen based on the data | On when `autoLayout` is on |
| `groupByPage` | Whether survey pages become sections | On when `autoLayout` is on |
| `collapseEmpty` | Whether unanswered questions are collapsed | On when `autoLayout` is on |
| `allowRearrange` | Whether users see the "Arrange again" button | Off |
| `importance` | Marks a question as high, normal or low priority | Decided automatically |

**Who benefits.** Applications where customers create their own surveys, because nobody can prepare a dashboard for each one by hand. Also anyone who wants a decent result with no setup.

**Example.** A platform lets thousands of teachers create their own surveys. One of them asks 18 questions and ends with "How would you rate this class overall?" In the ordinary view, that result would be the 18th chart. With automatic layout, the average rating appears at the top, comments are gathered at the bottom, and the teacher hasn't configured anything.

**What it does not do.** It follows general rules and can't know which question matters most to you. When it guesses wrong, `importance` corrects it. If the survey fits a template (16), the template will usually give a better result. The two shouldn't be used together, and if both are set, the template wins.

## Look and convenience

### 18. Drill-through to responses

**In short:** go from a number on a chart to the actual responses behind it.

**The problem today.** A chart says that 14 people rated the service "Very poor". The natural next question is: who are they, and what else did they say? Clicking the bar filters the other charts, but still shows only totals. To read those 14 responses, users have to leave the charts, open the table view if the application offers one, and find the same people again. Many give up at that point, even though individual responses often explain the number.

**What we propose.** Any part of a chart can open the list of responses it represents. A side panel appears, and the dashboard stays in place:

```
┌──────────────────────────────────────────────┐
│ Service rating: Very poor     14 responses ✕ │
├──────────────────────────────────────────────┤
│ 12 May   Germany   Rating 2                  │
│ "Waited 40 minutes and nobody explained why" │
│ ──────────────────────────────────────────── │
│ 11 May   Austria   Rating 3                  │
│ "The staff were kind, but there were too     │
│  few of them"                                │
├──────────────────────────────────────────────┤
│ ‹ 1 of 7 ›            Open full response     │
└──────────────────────────────────────────────┘
```

- **Easy to reach:** a click still filters, as today. "View responses" is offered next to the filter, and in a menu on the chart.
- **Respects filters:** the list always matches what the chart shows, and its number of responses equals the number on the chart.
- **Short summaries first:** each entry shows only a few chosen questions, with the full response one click away.
- **Works almost everywhere:** bars, heatmap cells, points on a trend line, words in a word cloud, and findings in "Automatic insights" (9).
- **Connects to your application:** instead of opening the panel, a click can lead to the application's own page, such as a customer record.

**Options.** These are set for the whole dashboard. The first two can also be set for a single chart.

| Option | What it controls | Default |
|---|---|---|
| `allowDrillThrough` | Whether users can open the responses | Off, because responses may contain personal data |
| `drillThroughFields` | Which questions appear in each entry | The clicked question, the date and any comments |
| `hiddenFields` | Questions that are never shown, such as name or email | None |
| `allowOpenResponse` | Whether the full response can be opened | On when `allowDrillThrough` is on |
| `responsesPerPage` | How many entries are shown at once | 10 |

The application can also decide what a click does, or supply the responses itself when the dashboard receives only totals from the server.

**Who benefits.** Support and customer experience teams who follow up with individuals, and anyone who needs to understand a number or defend it in a meeting.

**Example.** A clinic's dashboard shows a sudden rise in "Very poor" ratings. The manager opens the 14 responses and reads the comments. Eleven mention the same afternoon, when the booking system was down. The manager contacts those patients and doesn't spend a week looking for a problem with the staff.

**What it does not do.** It is for reading, not for editing or managing responses, and it doesn't replace the table view for working with many records. `hiddenFields` keeps questions off the screen, but the data may still reach the browser. Information that users must not see should be removed on the server. For anonymous surveys, this feature should stay off. See "Anonymity threshold" (28).

### 19. PDF and image export

**In short:** save the dashboard as a neat report, or a single chart as a picture, ready to send or present.

**The problem today.** Results are often shared with people who will never open the dashboard: executives, clients, or a meeting audience. The dashboard can't be saved as a document, which customers have asked for repeatedly. Downloading a single chart as a picture is possible with only one of the three supported chart libraries. So users take screenshots, which are blurry, cut off long charts, and leave out the date range and filters. A week later, nobody remembers which data the picture showed.

**What we propose.** Three ways to take results with you:

- **A PDF report** of the whole dashboard, with a cover, clean pages and page numbers. Charts are never cut in half between pages.
- **A picture of one chart,** sharp enough for a presentation. It can be saved or copied and pasted straight into a slide or email.
- **The numbers behind a chart,** saved as a small spreadsheet file for further work.

Every export explains itself. It carries the title, date range, active filters and number of responses:

> **Customer satisfaction, Q2**
> 1 April – 30 June · Country: Germany, Austria · 640 responses · Created 3 July

Before saving a PDF, users can choose which charts to include, select portrait or landscape, and add an introduction. The report uses a light, print-friendly look even if the dashboard is dark.

**Options.** These are set for the whole dashboard. A single chart can be excluded from exports.

| Option | What it controls | Default |
|---|---|---|
| `allowExportPdf` | Whether users can save a PDF report | Off, so existing dashboards don't change |
| `allowExportImage` | Whether users can save or copy a chart as a picture | Off |
| `allowExportData` | Whether users can save a chart's numbers | Off |
| `exportFileName` | The suggested file name | The survey title and date |
| `pdfPageSize`, `pdfOrientation` | A4 or Letter, portrait or landscape | A4, portrait |
| `pdfHeader`, `pdfFooter` | Company name, logo or a confidentiality notice | Title at the top, page number at the bottom |
| `excludeFromExport` | Leaves out a single chart | Off |

The application could also start an export itself, for example from its own button.

**Who benefits.** Everyone who reports to others: consultants, HR departments, schools, researchers and managers preparing for a meeting.

**Example.** A consultant sends a client the same satisfaction report every quarter. Today this means 12 screenshots pasted into a document, taking most of a morning. With export, the consultant selects the quarter, removes two internal charts, adds a short introduction, and sends a PDF with the client's logo a few minutes later.

**What it does not do.** A PDF is a snapshot: it can't be filtered and doesn't update. Long lists, such as hundreds of comments, are shortened with a note saying how many were left out. Sending reports automatically every month would need a server, so it isn't part of this proposal. Anyone who receives the file can read it, so exports of sensitive results deserve the same care as the data itself.

### 20. Flexible grid and sections

**In short:** give each chart the space it deserves, and organize the dashboard into titled sections.

**The problem today.** Users can drag charts to reorder them, and hide the ones they don't need. But all charts are the same width: one per row on smaller screens and two on large ones. A single number takes as much width as a detailed matrix, large monitors leave a lot of space unused, and important results can't be made to stand out. There are also no headings, so a long dashboard is one endless stream of charts.

**What we propose.**

*Sizes.* The dashboard becomes a grid of 12 narrow columns, and each chart takes as many as it needs. Four small cards fit in one row, and a wide chart can fill the whole row:

```
Overview ──────────────────────────────────────
┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐
│  Card   │ │  Card   │ │  Card   │ │  Card   │
└─────────┘ └─────────┘ └─────────┘ └─────────┘
┌─────────────────────────────┐ ┌─────────────┐
│ Trend                       │ │ Doughnut    │
└─────────────────────────────┘ └─────────────┘

Delivery ▾ ────────────────────────────────────
┌─────────────────────────────────────────────┐
│ Heatmap                                     │
└─────────────────────────────────────────────┘
```

- **Resize by dragging** a chart's edge. Its contents adapt: a small chart shows fewer labels, and a large one more detail.
- **Sections** have a title and can be collapsed. A whole section can be moved at once.
- **Text blocks** hold an introduction, an explanation or a conclusion between charts.
- **Full screen:** any chart can be enlarged for a closer look or a presentation.
- **Fits every screen:** on a phone, charts line up in one column in a sensible order.
- **Remembers the arrangement:** sizes and sections are saved together with the settings the dashboard already keeps.
- **Works without a mouse:** charts can be moved and resized with the keyboard too.

**Options.** The first four are set for the whole dashboard, and the rest for a single chart.

| Option | What it controls | Default |
|---|---|---|
| `layoutMode` | The current layout or the new grid | Current, so existing dashboards don't change |
| `allowResize` | Whether users can change chart sizes | On in the new grid |
| `sections` | The sections, their titles and what they contain | None |
| `allowEditSections` | Whether users can add, rename or remove sections and text blocks | Off |
| `width` | How many of the 12 columns the chart takes | 6, or half a row |
| `height` | Small, medium, large or automatic | Automatic |
| `allowFullScreen` | Whether the chart can be enlarged | On in the new grid |

**Who benefits.** Everyone who designs dashboards for others, users with large monitors, and readers of long surveys.

**Example.** An HR team has a 40-question survey. Its dashboard was a stream of 40 equal charts. With the new grid, four key numbers sit in the top row, followed by sections called "Workload", "Management" and "Growth". A short text block explains how to read the results. Department heads open only the section they need.

**What it does not do.** It arranges charts but doesn't decide what is important. That is the job of "Automatic layout" (17), which would use this grid. Very detailed charts have a smallest allowed size, so they can't be made unreadable. This is a page-like layout, not a free-form design tool: charts can't overlap.

### 21. Meaningful, consistent colors

**In short:** colors carry meaning: the same answer always has the same color, and good, neutral and bad look the part.

**The problem today.** The dashboard uses one list of ten colors and gives them out in order: the first answer gets the first color, the second gets the second, and so on. This looks lively, but the colors mean nothing:

- "Yes" can be blue in one chart, while blue means "Germany" in the next.
- A scale from "Very poor" to "Excellent" gets five unrelated colors, although the answers have a clear order.
- "Not satisfied" may appear in a cheerful green.
- After ten answers, the colors repeat, so two different answers look the same.

Readers have to check the legend of every single chart.

**What we propose.** The dashboard chooses colors by what the answers are:

| Kind of answers | Colors | Example |
|---|---|---|
| Unrelated choices | Clearly different colors | Countries, products |
| An order from low to high | One color from light to dark | Age groups, frequency |
| From negative to positive | Two colors with a neutral gray between | Agreement, satisfaction |
| Good, warning, bad | Fixed signal colors | NPS groups, changes on KPI cards |

- **One answer, one color:** "Germany" has the same color in every chart, and keeps it when the data is filtered or sorted.
- **Highlighting:** one important answer can be shown in color, with the rest in gray.
- **No repeats:** when there are too many answers for distinct colors, the smaller ones are combined as "Other", or all bars get a single color.
- **Readable for everyone:** the colors are chosen for people with color blindness, and patterns or labels can be added so that color is never the only clue.
- **Your brand:** companies can supply their own colors, and the dashboard warns when two are hard to tell apart.
- **Light and dark:** both looks get their own carefully adjusted colors.

**Options.** These are set for the whole dashboard, and can be changed for a single chart.

| Option | What it controls | Default |
|---|---|---|
| `colorMode` | Colors by position, as today, or by meaning | By position, so existing dashboards don't change |
| `colorScheme` | Which kind of coloring to use: different, ordered, negative-to-positive or single | Decided from the question |
| `valueColors` | Fixed colors for certain answers, such as "Yes" in green | None |
| `highlightValues` | Answers to show in color while the rest are gray | None |
| `usePatterns` | Whether patterns are added to colors | Off |
| `palette` | A company's own colors | From the current theme |

**Who benefits.** Every reader, because charts become quicker to understand. People with color blindness, about 1 in 12 men and 1 in 200 women, benefit most, along with companies that have strict brand rules.

**Example.** A hospital shows ratings for eight departments. Today each chart is a small rainbow. With colors by meaning, negative answers are orange and positive ones blue in all eight charts. Before reading a single number, the director notices that one department has far more orange than the others.

**What it does not do.** The dashboard can't always know what an answer means. "High" is good for quality but bad for noise. Whoever sets up the dashboard can correct this with `valueColors`. Red and green alone aren't used to show good and bad, because they are the hardest pair for many color-blind people to tell apart.

## Working with any data

### 22. Filters that work with MongoDB summaries

**In short:** when results are calculated in the database, filters and date ranges change the numbers, as users expect.

**The problem today.** For large surveys, an application can let its MongoDB database calculate the totals instead of loading every response into the browser. SurveyJS provides a ready-made component for this. But that component ignores filters. When a user clicks "Germany" or selects "Last 30 days", the dashboard passes the request on, and the database still returns totals for everyone.

This is worse than a missing feature, because nothing warns the user. The dashboard says that a filter is active, while the charts show unfiltered numbers. People may draw wrong conclusions without ever noticing.

**What we propose.** This is mainly a correction, and should come before new features:

- **Every filter counts:** clicking a chart, choosing a date range, and combining several filters all change the results.
- **Same numbers either way:** a survey shows identical results whether it is calculated in the browser or in the database. Automatic tests would compare the two for each kind of question.
- **Correct response count:** the total next to the date range also works when the database does the calculation, and reflects the filters.
- **No silent failures:** if a filter can't be applied, the user sees a clear message instead of unfiltered numbers.
- **Safe by design:** filter values come from the user's browser, so they are checked before they reach the database.
- **Ready for more:** the richer filters in item 3, such as "Germany or Austria", would use the same mechanism.

**Options.** Filtering itself needs none: it should simply work. Two settings are useful on the server side:

| Option | What it controls | Default |
|---|---|---|
| `allowedFilterFields` | Which questions may be used in filters, as a safety measure | All questions in the survey |
| `requiredFilter` | A condition that always applies and can't be removed by the user, such as "only this customer's data" | None |

**Who benefits.** Applications with large numbers of responses that use the MongoDB component, and everyone who relies on their dashboards.

**Example.** A retail chain has 500,000 responses in MongoDB. A regional manager selects "Region: North" and sees 78% satisfaction, but that is the figure for the whole country. The true result for the North is 64%. After the correction, the manager sees 64% and can act on it.

**What it does not do.** It covers only the MongoDB component supplied with the dashboard. Applications that calculate totals with their own code already receive the filters and must apply them themselves. Other databases are covered by "Large datasets summarized in the database" (24).

### 23. Dashboards for non-survey data

**In short:** use the same dashboard for any table of data, such as orders, support tickets or visits, with no survey needed.

**The problem today.** The dashboard learns everything from the survey: which questions exist, what they are called, what type they are, and which answers are possible. Without a survey, it is possible to add individual charts by naming a data field, but the person setting it up must describe each one by hand, and some features have little to work with. The usual workaround is to invent a fake survey that matches the data, which is awkward and hard to discover.

Yet applications that collect surveys nearly always have other data worth seeing, and the most interesting questions connect the two: do unhappy customers order less?

**What we propose.** Describe the data once, in a simple list, and get a full dashboard:

| Field | Type | Shown as |
|---|---|---|
| orderDate | Date | Order date |
| total | Number | Order total, in dollars |
| status | Choice | New, Paid, Shipped, Returned |
| country | Choice | Country |
| note | Text | Customer note |

- **Suitable charts automatically:** dates become trends, numbers become averages and spreads, and choices become bars, as with survey questions.
- **A head start:** the dashboard can look at some of the data and suggest this list. A person then checks and corrects it.
- **Everything else works too:** filters, "Compare by" (5), insights (9), layout and export don't depend on a survey.
- **Survey and other data together:** if both share something, such as a customer number, the application can combine them, and the dashboard shows them side by side.
- **Neutral wording:** the dashboard says "orders" or "tickets" instead of "responses".

**Options.** These are set for the whole dashboard.

| Option | What it controls | Default |
|---|---|---|
| `fields` | The list describing the data | None; taken from the survey if there is one |
| `detectFields` | Whether the dashboard suggests the list from the data | Off, so that a person decides |
| `recordName` | What one row is called, such as "order" and "orders" | "response" and "responses" |

Each field has a few settings of its own:

| Field setting | What it controls |
|---|---|
| `name`, `title` | The name in the data and the name people see |
| `type` | Number, date, choice, several choices, yes/no or text |
| `format` | How values are written, such as currency or percent |
| `choices` | Friendly names for coded values, such as 1 = New |
| `hidden` | Keeps a field out of the charts, such as an internal number |

**Who benefits.** Companies that already use the dashboard for surveys and want one consistent tool, and developers who would otherwise add a second chart product to their application.

**Example.** An online school uses the dashboard for course feedback. It adds a list describing its enrollment data and gets a second dashboard: enrollments per month, completion by course, and average payment. By combining the two sources, it sees that students who rated the first lesson poorly rarely finish the course, and it improves that lesson.

**What it does not do.** It doesn't connect to databases itself. The application supplies the data, as it does today. It also isn't a replacement for full business intelligence products, which join many sources and let users write their own queries. The aim is a dashboard that lives inside your application and needs only a few lines to set up.

### 24. Large datasets summarized in the database

**In short:** dashboards stay fast with millions of records, because the database does the counting and sends back only the results.

**The problem today.** Normally, the dashboard loads every response into the user's browser and calculates there. This works well for thousands of responses. With hundreds of thousands, the page becomes slow to open, uses a lot of memory, and sends far more personal data to the browser than the charts need. The dashboard can already ask a server for totals, but each application must work out for itself what every chart expects. The ready-made component supports only MongoDB, and only some kinds of charts.

**What we propose.** A clear, common way for the dashboard to ask questions and for a server to answer them. The dashboard's request, in words, looks like this:

> *Average order total, for each month, for each country, only for the last 12 months.*

The server replies with a small table of results. Because every chart asks in the same way, a server that understands the format once can serve all of them, including charts added later.

- **Ready-made components** for popular databases: MongoDB first, then the common SQL databases such as PostgreSQL, MySQL and SQL Server.
- **Open format:** the description is public, so developers can support any other database or programming language.
- **Fewer requests:** charts that need similar data share one request, and recent results are remembered for a short time.
- **Pleasant waiting:** each chart appears as soon as its numbers arrive, and one slow or failed chart doesn't block the others.
- **Test kit:** a set of sample questions and correct answers lets developers check that their server gives the same numbers as the browser.
- **Better privacy:** individual responses stay on the server unless someone opens them on purpose (18).

**Options.** The first three are set in the dashboard, and the rest on the server.

| Option | What it controls | Default |
|---|---|---|
| `dataSource` | Where results come from: data in the browser or a server | Data in the browser, as today |
| `cacheTime` | How long recent results are remembered | 1 minute |
| `refreshInterval` | How often charts update by themselves | Off |
| `allowedFields` | Which data the dashboard may ask about | Must be set |
| `maxGroups` | The most groups returned for one chart | 1,000 |
| `queryTimeLimit` | How long one calculation may run | 30 seconds |

**Who benefits.** Large organizations, applications with many customers, and mobile users with slow connections. Developers also save the work of writing a separate calculation for each chart.

**Example.** A city collects 2 million service reports in a SQL database. Loading them into a browser is impossible, so staff rely on a monthly spreadsheet. With the ready-made component, the dashboard opens in seconds because it receives a few hundred totals, not 2 million records. Staff can filter by district and see current numbers at any time.

**What it does not do.** It doesn't make a slow database fast: very large tables may need preparation by a database specialist. Some advanced features, such as "Key drivers" (8), are difficult to calculate inside a database. They may use a random sample, clearly labelled as such, or be unavailable at first.

**A note on timing.** The format should be agreed before "Compare by" (5) and the new summaries (2) are built. Otherwise those features may work only in the browser and need to be reworked for large datasets.

## Optional AI features

### 25. Themes and sentiment in text answers

**In short:** hundreds of comments become a clear list of topics, showing how often each one is mentioned and whether people are happy about it.

**The problem today.** Free-text answers often hold the most valuable feedback, but they are the hardest to use. The dashboard shows them as a table of comments or as a word cloud. Nobody reads 800 comments, and a word cloud shows only single words: "delivery" may be large because people love it or because they hate it. "Late", "slow" and "took forever" appear as separate things, although they mean the same.

**What we propose.** An AI service chosen by the company reads the comments and sorts them. The dashboard shows the result:

```
What people write about            412 comments

Delivery time   ████████████████  131    mostly negative
Staff           ███████████        94    mostly positive
Price           ████████           66    mixed
Website         █████              41    mostly negative
Other           ██████████         80
```

*One comment can mention several topics. Here, each is counted under its main one.*

- **Topics in plain words,** suggested by the AI or defined by the company.
- **Mood of each comment:** positive, neutral, negative or mixed.
- **Real quotes:** clicking a topic shows the actual comments, so users can judge for themselves.
- **Easy to correct:** users can rename or merge topics, or move a comment that was sorted wrongly.
- **Works like any other question:** after sorting, topics can be filtered, compared between groups, or followed over time.
- **Many languages:** comments in different languages can end up under the same topic.
- **Clearly labelled** as sorted by AI.

**Options.** These are set for a single text question. The connection to an AI service is set once for the whole dashboard.

| Option | What it controls | Default |
|---|---|---|
| `textAnalyzer` | The connection to the company's chosen AI service | None, so the feature is off |
| `topics` | A fixed list of topics | None; suggested by the AI |
| `maxTopics` | The most topics shown before the rest become "Other" | 10 |
| `showSentiment` | Whether the mood is shown | On |
| `allowEditTopics` | Whether users can correct the sorting | Off |
| `minComments` | The fewest comments needed | 20 |

**Privacy and cost.** SurveyJS would neither supply an AI service nor receive any data. The application decides which service to use, including one running on the company's own servers, and what is sent to it. Comments often contain names and personal details, so they should be cleaned first, and respondents should be informed where the law requires it. Results are saved, so the same comment isn't sent, or paid for, twice.

**Who benefits.** Anyone who collects open comments and can't read them all: customer service, HR, public bodies, event organizers and researchers.

**Example.** A hotel group receives 412 comments a month. Until now, a colleague read about 50 and wrote a summary. The sorted list shows that delivery of room service is the most common complaint, mainly in two hotels. The manager opens those comments, reads 20 of them, and knows exactly what to discuss with the two teams.

**What it does not do.** AI makes mistakes, especially with irony, slang and very short comments. The numbers are good estimates, not exact counts, and shouldn't be the only basis for decisions about individual people. Without an AI service, the table and word cloud continue to work as today.

### 26. Ask your data

**In short:** type a question in everyday language and get a chart as the answer.

**The problem today.** Users usually know what they want to find out, but not how to get it. "Are customers in Germany less happy than last year?" means choosing the right chart, setting a filter, selecting a date range and comparing. People who use the dashboard once a month don't remember these steps, so they ask a colleague, wait for an answer, or do without.

**What we propose.** A question box at the top of the dashboard. The answer is a real chart, with a line explaining how the question was understood:

> **You ask:** Are customers in Germany less happy than last year?
>
> **Understood as:** average of "Overall satisfaction" · Country: Germany · this year compared with last year · *Change*
>
> **3.9 this year, 4.2 last year** (318 and 295 answers) + chart

The most important rule is that **AI understands the question, but never calculates the answer.** It only translates the words into settings: which question, which filter, which chart. The dashboard then calculates the numbers as it always does. A misunderstanding is therefore visible and easy to correct, and numbers aren't invented.

- **Follow-up questions:** "And in Austria?" continues from the previous one.
- **Suggestions:** the box offers a few examples that suit the data, so nobody starts with an empty page.
- **Honest answers:** if the data can't answer a question, the dashboard says so and suggests something close.
- **Keep it:** a useful answer can be added to the dashboard as a chart.
- **A way to learn:** the settings behind each answer are visible, so users gradually learn to do it themselves.
- **Any language** that the chosen AI service understands.

**Options.** These are set for the whole dashboard.

| Option | What it controls | Default |
|---|---|---|
| `questionInterpreter` | The connection to the company's chosen AI service | None, so the feature is off |
| `askableFields` | Which survey questions can be asked about | All except hidden ones |
| `suggestedQuestions` | Example questions shown to users | Created from the survey |
| `showInterpretation` | Whether the "Understood as" line is shown | On; turning it off isn't recommended |
| `allowAddAnswer` | Whether an answer can be added to the dashboard | On |

**Privacy.** To understand a question, the AI service needs only the user's words and a description of the survey: question titles, types and possible answers. The responses themselves aren't sent. As with item 25, the application chooses the service, and SurveyJS receives nothing.

**Who benefits.** Occasional users, managers without training in data analysis, and support teams who answer the same requests for charts again and again.

**Example.** Before a meeting, a school principal types "Which subject do parents complain about most?" The dashboard answers with the share of low ratings by subject, and shows that it understood "complain" as "rating of 1 or 2". The principal changes this to "1 only", sees the same subject at the top, and adds the chart to the dashboard.

**What it does not do.** It answers "what" and "how many", but not "why" or "what should we do". It can misunderstand unclear questions, which is why its interpretation is always shown. It also can't combine data that the dashboard doesn't have.

### 27. Written summaries

**In short:** a short, readable report in plain sentences, based on the numbers in the dashboard.

**The problem today.** Charts show results, but reports are usually read as text. After every survey, someone writes the same kind of message: "We received 640 responses. Satisfaction rose slightly, but delivery remains a problem." It takes time, is often postponed, and depends on what the writer happened to notice. Readers who are not used to charts may miss the point without such a text.

**What we propose.** A "Write summary" button that creates a draft for a person to check and edit:

> **Customer survey, May: 640 responses**
>
> Overall satisfaction was 4.2 out of 5, slightly higher than in April (4.0) **[1]**. Staff received the best rating, 4.6 **[2]**. Delivery is the main concern: its rating fell from 4.3 to 3.7 **[3]**, and it was the most common topic in negative comments **[4]**.

- **Every number has a source:** clicking [3] opens the chart it comes from.
- **Numbers are calculated by the dashboard,** and the AI only puts them into words. Afterwards, the dashboard checks that each number in the text matches its source, and marks any that doesn't.
- **For different readers:** a few lines for executives, or a longer version for the team.
- **Adjustable:** choose the language and tone, and which parts of the dashboard to cover.
- **Always a draft:** the user edits and approves the text before it is shared, and it is labelled as written with AI.
- **Where to use it:** at the top of the dashboard, in the PDF report (19), or copied into an email.

It builds on "Automatic insights" (9), which picks the findings worth mentioning. Without an AI service, the dashboard can still show that list of findings as simple sentences.

**Options.** These are set for the whole dashboard.

| Option | What it controls | Default |
|---|---|---|
| `summaryWriter` | The connection to the company's chosen AI service | None, so the feature is off |
| `summaryLength` | Short, medium or long | Short |
| `summaryAudience` | A description of the reader, such as "store managers" | General reader |
| `summaryInstructions` | The company's own rules, such as preferred terms | None |
| `summaryFields` | Which questions may be mentioned | All except hidden ones |
| `includeQuotes` | Whether original comments may be quoted | Off, because they may identify people |

**Privacy.** The AI service receives totals and findings, not individual responses. Comments are sent only if quotes are switched on. As with the other AI features, the application chooses the service, and SurveyJS receives nothing.

**Who benefits.** Everyone who writes regular reports, and readers who prefer text, including people who use screen readers and can't see the charts.

**Example.** An HR specialist reports to eight department heads after each survey. Writing takes two days. Now the specialist selects a department, creates a draft, checks the marked sources, and adds a comment about a recent reorganization that the dashboard couldn't know about. All eight reports are ready the same afternoon.

**What it does not do.** It describes results but doesn't know the background, so it can't explain causes or decide what to do. The automatic check covers numbers, not wording: a sentence can still stress the wrong thing. That is why a person should always read the text before it is sent.

## Privacy

### 28. Anonymity threshold

**In short:** results for very small groups are hidden, so nobody can work out what an individual person answered.

**The problem today.** Companies often promise that a survey is anonymous. Leaving out names isn't enough to keep that promise. If a manager filters the results to "Marketing", then "over 50", then "part-time", only one person may remain, and every chart now shows exactly what that person thinks. The dashboard doesn't prevent this. When employees suspect it, they stop answering honestly, or stop answering at all.

**What we propose.** The dashboard hides results whenever fewer than a chosen number of people are behind them:

> **How do you rate your manager?**
> Too few answers to show results. At least 5 are needed to protect anonymity.

- **Applies everywhere:** filters, "Compare by" (5), heatmap cells, trends, exports, insights and AI features.
- **Stricter for comments:** written answers can reveal a person by their style or details, so they can have a higher limit.
- **No detective work:** if only one group is hidden, its result could be calculated from the total and the other groups. In that case, the dashboard hides a second group too. It also limits filter combinations that differ by only a few people.
- **Small groups combined:** where it makes sense, small groups appear together as "Other groups".
- **Individual responses blocked:** drill-through (18) is switched off when this protection is on.
- **Clear message:** users see why something is hidden, so it doesn't look like an error.

**Options.** These are set for the whole dashboard. The person who sets it up decides, and users can't change them.

| Option | What it controls | Default |
|---|---|---|
| `minAnonymousGroup` | The fewest people needed to show results | Off; 5 is recommended |
| `minAnonymousComments` | The fewest people needed to show comments | 10 when the protection is on |
| `smallGroups` | Whether small groups are hidden or combined | Hidden |
| `protectFromSubtraction` | Whether a second group is hidden when needed | On when the protection is on |
| `anonymityMessage` | The text shown instead of results | A standard message |

**An important condition.** Real protection must happen on the server. If all responses are loaded into the browser, a person with technical skills can read them there, whatever the charts hide. The protection should therefore work together with item 24, where the server sends only totals and applies the limit itself. In the browser alone, it prevents accidental disclosure but not a deliberate attempt, and the documentation must say so clearly.

**Who benefits.** Employees, patients, students and anyone who answers in confidence. Also HR departments, works councils and data protection officers, who often require such a rule before approving a survey.

**Example.** A company with 400 employees shares survey results with its team leaders. One leader has a team of four and tries to see how they rated management. The dashboard explains that at least five answers are needed and shows the results of the whole department instead. The four can answer honestly next time.

**What it does not do.** It reduces the risk but can't guarantee anonymity in every situation, for example if someone gives their name in a comment. It also isn't legal advice: how large a group must be, and what people must be told, depends on the country and the company.
