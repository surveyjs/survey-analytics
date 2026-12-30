---
title: Server-Side Survey Data Aggregation in SurveyJS Dashboard
description: Aggregate survey responses on a server and send only summaries to SurveyJS Dashboard. Learn how to connect a dashboard to MongoDB, apply filters, and restrict access to data.
---

# Server-Side Summaries

When a dashboard receives all survey responses, its loading time grows with their number. If you have many responses, aggregate them on a server and send only the results to the browser. The dashboard then requests one summary per chart and repeats the requests when a user changes a filter.

This topic explains how to connect a dashboard to a server and how to aggregate responses stored in MongoDB.

## Connect a Dashboard to a Server

Assign a function to the Dashboard's `data` option. The dashboard calls it for each chart and passes the chart's visualizer and active filters. To display the number of responses in the date panel, implement the `getResponseCount` function.

```js
import { Dashboard } from "survey-analytics";

async function post(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if(!response.ok) throw new Error("Request failed: " + response.status);
  return response.json();
}

const dashboard = new Dashboard({
  questions: survey.getAllQuestions(),
  data: ({ visualizer, filter }) => post("/api/summary", {
    questionName: visualizer.name,
    questionType: visualizer.question.getType(),
    visualizerType: visualizer.type,
    filter
  }),
  getResponseCount: ({ filter }) => post("/api/count", { filter }),
  dateFieldName: "submitted"
});
```

If a request fails, the chart displays an error message. If a user changes filters quickly, the dashboard ignores outdated answers.

## Aggregate Responses in MongoDB

`MongoDbAdapter` builds the required MongoDB queries. It expects documents with the survey ID in the `postid` property and answers in the `json` property:

```js
{ postid: "customer-survey", companyId: "c1", json: { region: "Asia", submitted: "2026-12-01T10:15:00.000Z" } }
```

The following code handles both requests on a Node.js server:

```js
import express from "express";
import { MongoClient } from "mongodb";
import { randomUUID } from "crypto";
import { MongoDbAdapter } from "survey-analytics/survey.analytics.mongo";

const client = await MongoClient.connect(process.env.MONGO_URL);
const adapter = new MongoDbAdapter(client.db("surveys"), randomUUID);
const surveyId = "customer-survey";
const questionNames = ["region", "recommend"]; // Questions that users can see
const options = { allowedFilterFields: ["region", "submitted"] };

const app = express();
app.use(express.json());

app.post("/api/summary", async (req, res) => {
  const { questionName, questionType, visualizerType, filter } = req.body;
  if(!questionNames.includes(questionName)) return res.sendStatus(400);
  try {
    res.json(await adapter.retrieveSummary("results", surveyId, questionName, questionType, visualizerType, filter, options));
  } catch {
    res.sendStatus(400);
  }
});

app.post("/api/count", async (req, res) => {
  try {
    res.json(await adapter.retrieveCount("results", surveyId, req.body.filter, options));
  } catch {
    res.sendStatus(400);
  }
});

app.listen(3000);
```

## Restrict Access to Data

The adapter doesn't check who sends a request. Authenticate users and check their rights before you call it:

- Check the question name against a list, as shown above. Otherwise, a user can request answers to questions that your dashboard doesn't show, such as an email address.
- Define the survey ID on the server, or check that the user can access the requested survey.

Then use the following options:

- `allowedFilterFields`       
Lists fields that users can filter by. Without this list, a user can filter by any answer, including those that your dashboard doesn't show.

- `requiredFilter`       
A MongoDB condition that applies to every request. Use it, for example, to show each company only its own responses: `{ companyId: currentUser.companyId }`.

> Create `requiredFilter` on the server. Never build it from data sent by a browser, because MongoDB runs it unchanged.

## Return Summaries from Another Data Source

You can use any database if your server returns summaries in the following format:

```js
{ data: [[24, 12]], values: ["Asia", "Americas"] }
```

The dashboard matches counts to answers by value, so their order doesn't matter, and displays zeros for missing answers. If a result has no `values`, or none of them match the question's answers, counts should follow the order of `visualizer.getValues()`. For a matrix, add the `series` array with row values. In this case, `data` contains one array of counts for each row.

## Supported Charts and Limitations

`MongoDbAdapter` prepares summaries for the following charts:

- Bar, pie, and similar charts for Yes/No (Boolean), Radio Button Group, Dropdown, Checkboxes, and Multi-Select Dropdown questions
- Single-choice matrix charts
- Word clouds
- Average, minimum, and maximum values of rating questions

Note the following limitations:

- Other charts of rating questions (bar charts, histograms, and NPS), and histograms for number and date questions don't yet display MongoDB data correctly.
- For most other question types, such as Ranking and Image Picker, `retrieveSummary()` returns an error.
- Users can filter only by fields inside the `json` property. If you store a date outside it, for example, in `createdAt`, copy the date to `json`.
- A field name can't contain a dot or start with `$`. A summary for a question with a dot in its name is empty.
- Store dates with a time zone, for example, `2026-12-01T10:15:00.000Z`. MongoDB reads a date and time without a time zone as UTC, while browsers read it as local time, so the results can differ.

---

# Release Note Draft

Not a part of the article.

**MongoDB summaries respect dashboard filters**

Dashboards that load summaries through `MongoDbAdapter` now show correct numbers when a user applies a filter or a date range. Review the following changes before you upgrade:

1. **Filters are applied.** `retrieveSummary()` ignored them, so filtered charts showed the numbers for all responses. These numbers will change.
2. **Counts appear under the correct labels.** The dashboard matched counts to answers by position, which could swap Yes and No or shift choices. Charts affected by this will change. If your own server returns `values`, make sure they contain answer values.
3. **Breaking: unsupported chart types return an error.** `retrieveSummary()` returned all documents in the collection, including responses to other surveys. We recommend upgrading if your server passes chart types received from a browser to this method.
4. **Invalid filters return an error.** This includes unknown filter types, field names with a dot, and values with MongoDB operators.
5. **The response count can be unknown.** `DataProvider.getCount()` returns `undefined` if data comes from a server and `getResponseCount` isn't specified. It failed before.
6. **Charts display a message if data can't be loaded.**
7. **Fewer requests.** A dashboard no longer requests a summary that it has already loaded.

New API: `getResponseCount`, `retrieveCount()`, `allowedFilterFields`, `requiredFilter`.
