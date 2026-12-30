// @vitest-environment jsdom
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient } from "mongodb";
import { SurveyModel } from "survey-core";
import { MongoDbAdapter } from "../../src/mongo/index";
import { NumberModel } from "../../src/number";
import { CardVisualizer } from "../../src/card";
import { PivotModel } from "../../src/pivot";
import { aggregationTypes } from "../../src/aggregation";

const rows: Array<any> = [
  { region: "Asia", plan: "Pro", amount: 1, tags: ["x", "y"], solved: true, stars: 5, company: "A" },
  { region: "Asia", plan: "Free", amount: 2, tags: ["x"], solved: false, stars: 1, company: "B" },
  { region: "Asia", plan: "Pro", amount: "60", tags: ["y"], solved: true, stars: 4, company: "A" },
  { region: "Asia", plan: "Pro", amount: 7.25, tags: ["x", "y"], solved: true, company: 5 },
  { region: "Europe", plan: "Free", amount: 10, tags: [], solved: false, stars: 3, company: "5" },
  { region: "Europe", plan: "Free", amount: "25 euros", solved: true, stars: 3 },
  { region: "Europe", plan: null, amount: " 12.5 ", tags: ["y"], stars: 2 },
  { region: "Europe", plan: "Pro", amount: null, solved: false },
  { region: "Europe", plan: "Pro", amount: true },
  { region: "Europe", plan: "Pro", amount: "" },
  { region: "Africa", plan: "Pro" },
  { region: "Unknown", plan: "Trial", amount: 1000 },
  { amount: 500 },
  {}
];
const survey = new SurveyModel({
  elements: [
    { type: "dropdown", name: "region", choices: ["Asia", "Europe", "Africa", "Americas"] },
    { type: "radiogroup", name: "plan", choices: ["Free", "Pro"] },
    { type: "text", inputType: "number", name: "amount" },
    { type: "checkbox", name: "tags", choices: ["x", "y"] },
    { type: "boolean", name: "solved" },
    { type: "rating", name: "stars" },
    { type: "text", name: "company" },
    { type: "text", inputType: "date", name: "day" }
  ]
});

describe("Summaries are the same for data in memory and in MongoDB", () => {
  let mongod: MongoMemoryServer;
  let client: MongoClient;
  let adapter: MongoDbAdapter;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    client = await MongoClient.connect(mongod.getUri(), {});
    adapter = new MongoDbAdapter(client.db("testdb"), () => "id");
    await client.db("testdb").collection<any>("test").insertMany([
      ...rows.map(json => ({ postid: "s", json })),
      { postid: "other", json: { region: "Asia", plan: "Pro", amount: 9999 } }
    ]);
  });

  afterAll(async () => {
    await client.close();
    await mongod.stop();
  });

  const getOptions = (visualizer: any) => ({
    aggregation: visualizer.aggregation,
    percentile: visualizer.options.percentile,
    categoryField: visualizer.categoryField,
    series: visualizer.series?.map(item => ({ ...item, questionType: survey.getQuestionByName(item.seriesField || item.valueField).getType() }))
  });
  // Requests and summaries travel between the browser and the server as JSON
  const loadSummary: any = async ({ visualizer, filter }) => {
    const request = JSON.parse(JSON.stringify({ filter, options: getOptions(visualizer) }));
    return JSON.parse(JSON.stringify(
      await adapter.retrieveSummary("test", "s", visualizer.name, visualizer.question.getType(), visualizer.type, request.filter, request.options)));
  };
  const retrieve = (options: any, questionName = "amount") => adapter.retrieveSummary("test", "s", questionName, "text", "average", [], options);

  describe("number charts", () => {
    const getValue = async (Visualizer: any, name: string, data: any, options: any) => {
      const visualizer = new Visualizer(survey.getQuestionByName(name), data, options);
      const { data: [numbers], values } = await visualizer.getCalculatedValues();
      return numbers[values.indexOf(visualizer.displayValueName)];
    };

    test.each(["sum", "median", "percentile", "stdDev", "distinctCount"])("%s", async (aggregation) => {
      for(const name of ["amount", "stars", "company"]) {
        const expected = await getValue(NumberModel, name, rows, { aggregation });
        expect(await getValue(NumberModel, name, loadSummary, { aggregation }), name).toBeCloseTo(expected, 8);
        if(name !== "company") expect(expected).toBeGreaterThan(0);
      }
    });

    test.each([0, 25, 99.5, 100, 150, -5])("percentile %d", async (percentile) => {
      const options = { aggregation: "percentile", percentile };
      expect(await getValue(NumberModel, "stars", loadSummary, options)).toBe(await getValue(NumberModel, "stars", rows, options));
    });

    test("a card", async () => {
      expect(await getValue(CardVisualizer, "stars", loadSummary, { aggregation: "avg" })).toBe(3);
      expect(await getValue(CardVisualizer, "amount", loadSummary, { aggregation: "median" })).toBe(11.25);
    });

    test("no numbers give 0", async () => {
      expect((await retrieve({ aggregation: "median" }, "region") as any).data[0][4]).toBe(0);
    });

    test("existing requests return the same result", async () => {
      expect(await retrieve({ aggregation: "avg" }, "stars")).toStrictEqual({ data: [[3, 1, 5, 6]], values: ["average", "min", "max", "count"] });
      expect(await retrieve(undefined, "stars")).toStrictEqual({ data: [[3, 1, 5, 6]], values: ["average", "min", "max", "count"] });
      expect(await retrieve({ aggregation: "max" }, "stars")).toStrictEqual(await retrieve(undefined, "stars"));
      const choices = [undefined, { aggregation: "median" }].map(options => adapter.retrieveSummary("test", "s", "plan", "radiogroup", "selectBase", [], options));
      expect(await choices[1]).toStrictEqual(await choices[0]);
    });
  });

  describe("pivot charts", () => {
    const compare = async (options: any, filter: any = {}) => {
      const [expected, actual] = await Promise.all([rows, loadSummary].map(data => {
        const pivot = new PivotModel(survey.getAllQuestions(), data, { categoryField: "region", ...options });
        Object.keys(filter).forEach(key => pivot["dataProvider"].setFilter(key, filter[key]));
        return pivot.getCalculatedValues();
      }));
      expect(actual.values).toStrictEqual(expected.values);
      expect(actual.series).toStrictEqual(expected.series);
      expect(actual.hasValues).toStrictEqual(expected.hasValues);
      expect(actual.data.length).toBe(expected.data.length);
      expected.data.forEach((row, i) => row.forEach((value, j) => expect(actual.data[i][j]).toBeCloseTo(value as any, 8)));
      expect(expected.data.some(row => row.some(value => value as any > 0))).toBe(true);
    };

    test.each(aggregationTypes)("%s", async (aggregation) => {
      await compare({ series: [{ seriesField: "amount", aggregation }] });
      await compare({ series: [{ seriesField: "plan", valueField: "amount", aggregation }] });
      await compare({ series: [{ seriesField: "stars", valueField: "amount", aggregation }] });
      await compare({ series: [{ valueField: "amount", aggregation }] });
    });

    test.each<[string, any, any?]>([
      ["several summaries of one question", { series: ["avg", "median", "count"].map(aggregation => ({ seriesField: "amount", aggregation })) }],
      ["one choice question in several series", { series: ["median", "max"].map(aggregation => ({ seriesField: "plan", valueField: "amount", aggregation })) }],
      ["different questions", { series: [{ seriesField: "plan" }, { seriesField: "stars", aggregation: "avg" }, { seriesField: "solved" }] }],
      ["two axes", { series: [{ seriesField: "stars", aggregation: "median", yAxis: "secondary" }, { seriesField: "plan" }] }],
      ["several answers in a series", { series: [{ seriesField: "tags", valueField: "amount", aggregation: "median" }] }],
      ["several answers in a category", { categoryField: "tags", series: [{ seriesField: "amount", aggregation: "median" }, { seriesField: "tags" }] }],
      ["Yes/No category", { categoryField: "solved", series: [{ seriesField: "plan", valueField: "amount", aggregation: "sum" }] }],
      ["different values of a question with several answers", { series: [{ seriesField: "tags", valueField: "tags", aggregation: "distinctCount" }] }],
      ["no series", { series: [] }],
      ["a percentile", { percentile: 25, series: [{ seriesField: "amount", aggregation: "percentile" }] }],
      ["a filter", { series: [{ seriesField: "amount", aggregation: "median" }] }, { plan: "Pro" }],
    ])("%s", async (_name, options, filter) => compare(options, filter));

    describe("intervals of dates and numbers", () => {
      const answers = [["2024-06-30", 30], ["2024-01-20", 4], ["2024-01-20", 3], ["2024-03-02", 10], ["2024-01-05", 1], ["2024-04-05", undefined]]
        .map(([day, amount], i) => ({ day, ...(amount !== undefined && { amount }), stars: 1 + i % 5, plan: i % 2 ? "Pro" : "Free" }));
      const load: any = async ({ visualizer, filter }) => JSON.parse(JSON.stringify(
        await adapter.retrieveSummary("test", "days", visualizer.name, "text", visualizer.type, filter, getOptions(visualizer))));
      const getResults = (options: any) => Promise.all([answers, load].map(async source => {
        const pivot = new PivotModel(survey.getAllQuestions(), source, options);
        const { data, hasValues } = await pivot.getCalculatedValues();
        return { data, hasValues, labels: pivot.getLabels() };
      }));
      beforeAll(async () => {
        await client.db("testdb").collection<any>("test").insertMany(answers.map(json => ({ postid: "days", json })));
      });

      test.each(["count", "sum", "min", "max"])("%s", async (aggregation) => {
        for(const categoryField of ["day", "amount"]) {
          const [expected, actual] = await getResults({ categoryField, series: [{ seriesField: "plan", valueField: "amount", aggregation }, { seriesField: "plan" }] });
          expect(actual).toStrictEqual(expected);
          expect(expected.labels.length).toBeGreaterThan(1);
        }
      });

      test("an average, if each interval has one value", async () => {
        const [expected, actual] = await getResults({ categoryField: "stars", series: [{ seriesField: "amount", aggregation: "avg" }] });
        expect(actual).toStrictEqual(expected);
      });

      test.each(["avg", "median", "distinctCount"])("%s isn't calculated from the values of separate dates", async (aggregation) => {
        await expect(getResults({ categoryField: "day", series: [{ seriesField: "amount", aggregation }] })).rejects.toThrow("can't combine \"" + aggregation + "\" values");
      });
    });

    test("answers of different questions aren't mixed up", async () => {
      const questions = new SurveyModel({
        elements: ["x", "y1", "y2"].map(name => ({ type: "dropdown", name, choices: ["Yes", "No"] }))
      }).getAllQuestions();
      const data = [{ x: "Yes", y1: "Yes", y2: "No" }, { x: "No", y2: "Yes" }];
      await client.db("testdb").collection<any>("test").insertMany(data.map(json => ({ postid: "twins", json })));
      const series = [{ seriesField: "y1" }, { seriesField: "y2" }];
      const result = await adapter.retrieveSummary("test", "twins", "", "", "pivot", [], { categoryField: "x", series: series.map(item => ({ ...item, questionType: "dropdown" })) });
      const [expected, actual] = [data, () => Promise.resolve(result)].map((source: any) => new PivotModel(questions, source, { categoryField: "x", series }));
      expect((await actual.getCalculatedValues()).data).toStrictEqual((await expected.getCalculatedValues()).data);
    });

    test("the required filter applies", async () => {
      const result: any = await retrieve({ requiredFilter: { "json.plan": "Pro" }, categoryField: "region", series: [{ seriesField: "amount", questionType: "text", aggregation: "max" }] });
      expect(result).toStrictEqual({ data: [[60]], values: ["Asia"], series: ["amount"], seriesIndexes: [0], aggregations: ["max"], hasValues: [[1]] });
    });
  });

  test.each<[string, any, string]>([
    ["an unknown aggregation", { aggregation: "$where" }, "aggregation"],
    ["a built-in object property", { aggregation: "constructor" }, "aggregation"],
    ["an invalid percentile", { aggregation: "percentile", percentile: { $gt: 0 } }, "percentile"],
    ["an unsafe category", { categoryField: "$region" }, "field"],
    ["a nested field", { categoryField: "region", series: [{ seriesField: "a.b", questionType: "text" }] }, "field"],
    ["an object instead of a field", { categoryField: "region", series: [{ seriesField: "plan", valueField: { $ne: 1 }, questionType: "text" }] }, "field"],
    ["series that aren't a list", { categoryField: "region", series: "plan" }, "series"],
    ["a series without a question type", { categoryField: "region", series: [{ seriesField: "amount" }] }, "questionType"],
  ])("refuses %s", async (_name, options, message) => {
    await expect(retrieve(options)).rejects.toThrow(message);
  });
});
