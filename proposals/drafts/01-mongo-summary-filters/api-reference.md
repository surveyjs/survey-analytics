# API Reference Draft: Server-Side Summaries

Status: draft, waiting for approval. Replace "vX.Y.Z" with the release version.

## `IDashboardOptions` / `IVisualizationPanelOptions`

### `getResponseCount`

**Type**: `(params: { filter: Array<{ field: string, type: string, value: any }> }) => Promise<number>`

A function that returns the number of responses that match the active filters. Applies only if [`data`](#data) is a function that loads summaries from a server.

The Dashboard displays this number in the date panel and calls the function each time a filter or the date range changes. If the function isn't specified or its Promise is rejected, the date panel doesn't display a number.

```js
const dashboard = new Dashboard({
  // ...
  getResponseCount: ({ filter }) => post("/api/count", { filter })
});
```

Available since: vX.Y.Z

## `MongoDbAdapter`

Import this class from `survey-analytics/survey.analytics.mongo`. It works in Node.js only.

Filters apply to survey answers, which the adapter expects in the `json` property of each document. The `postid` property should contain the survey ID.

### `retrieveSummary()`

**Signature**: `retrieveSummary(collectionName, surveyId, questionId, questionType, visualizerType, filter, options?)`

**Return value**: `Promise<{ data: number[][], values: string[], series?: string[] }>`

Returns aggregated answers to one question.

| Parameter | Type | Description |
|---|---|---|
| `collectionName` | `string` | The name of the collection with responses. |
| `surveyId` | `string` | The survey ID. |
| `questionId` | `string` | The question name. Names with a dot aren't supported. |
| `questionType` | `string` | The question type, for example, `"radiogroup"`. |
| `visualizerType` | `string` | The visualizer type, for example, `"wordcloud"`. |
| `filter` | `Array<{ field, type?, value }>` | Active filters received from the Dashboard. |
| `options` | [`ISummaryRequestOptions`](#isummaryrequestoptions) | *(Optional)* Restrictions set by the server. |

The Promise is rejected if a filter is invalid or not allowed, or if no summary is available for the visualizer and question types.

*Changed in vX.Y.Z:* the method applies `filter`, accepts `options`, and rejects unsupported types.

### `retrieveCount()`

**Signature**: `retrieveCount(collectionName, surveyId, filter, options?)`

**Return value**: `Promise<number>`

Returns the number of responses that match the filters. The parameters are the same as in [`retrieveSummary()`](#retrievesummary).

Available since: vX.Y.Z

## `ISummaryRequestOptions`

### `allowedFilterFields`

**Type**: `string[]`

The names of fields that users can filter by. A request with any other field is rejected. If this option isn't specified, users can filter by all fields.

Available since: vX.Y.Z

### `requiredFilter`

**Type**: a MongoDB query condition

A condition that every counted response must meet, regardless of user filters. Unlike user filters, it applies to the entire document, not only to its `json` property.

> The adapter passes this condition to MongoDB unchanged. Create it on the server, and never build it from data sent by a browser.

```js
const options = { requiredFilter: { companyId: currentUser.companyId } };
```

Available since: vX.Y.Z
