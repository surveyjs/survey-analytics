// @vitest-environment jsdom
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient } from "mongodb";
import { SurveyModel } from "survey-core";
import { MongoDbAdapter } from "../../src/mongo/index";
import { SelectBase } from "../../src/selectBase";
import { HistogramModel } from "../../src/histogram";
import { NumberModel } from "../../src/number";
import { NpsVisualizer } from "../../src/nps";

const rows: Array<any> = [4, 4, 5, 2, 10, 9, 7, 0].map((score, i) => ({
  stars: Math.min(5, Math.max(1, score)),
  score,
  amount: score * 3.7,
  day: "2024-0" + (i % 4 + 1) + "-15",
  picture: i % 2 ? "cat" : "dog",
  textAmount: String(score * 3.7),
  "a.b": "x"
}));
const survey = new SurveyModel({
  elements: [
    { type: "rating", name: "stars" },
    { type: "rating", name: "score", rateMin: 0, rateMax: 10 },
    { type: "text", inputType: "number", name: "amount" },
    { type: "text", inputType: "date", name: "day" },
    { type: "imagepicker", name: "picture", choices: ["cat", "dog", "bird"] },
    { type: "text", inputType: "number", name: "textAmount" },
    { type: "dropdown", name: "a.b", choices: ["x", "y"] }
  ]
});

describe("Charts show the same numbers for data in memory and in MongoDB", () => {
  let mongod: MongoMemoryServer;
  let client: MongoClient;
  let adapter: MongoDbAdapter;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    client = await MongoClient.connect(mongod.getUri(), {});
    adapter = new MongoDbAdapter(client.db("testdb"), () => "id");
    await client.db("testdb").collection<any>("test").insertMany([...rows, {}].map(row => ({ postid: "s", json: { ...row } })));
  });

  afterAll(async () => {
    await client.close();
    await mongod.stop();
  });

  // Summaries travel from the server to the browser as JSON
  const loadSummary: any = async ({ visualizer, filter }) => JSON.parse(JSON.stringify(
    await adapter.retrieveSummary("test", "s", visualizer.name, visualizer.question.getType(), visualizer.type, filter)));
  const create = (Visualizer: any, name: string, data: any, options = {}) => new Visualizer(survey.getQuestionByName(name), data, options);

  const intervals = [{ start: 0, end: 5, label: "low" }, { start: 5, end: 11, label: "high" }];
  test.each<[string, any, string, any?]>([
    ["rating bars", SelectBase, "stars"],
    ["rating bars from 0 to 10", SelectBase, "score"],
    ["image picker bars", SelectBase, "picture"],
    ["rating histogram", HistogramModel, "stars"],
    ["rating histogram from 0 to 10", HistogramModel, "score"],
    ["custom intervals", HistogramModel, "score", { intervals }],
    ["number histogram", HistogramModel, "amount"],
    ["date histogram", HistogramModel, "day"],
  ])("%s", async (_name, Visualizer, name, options) => {
    const expected = await create(Visualizer, name, rows, options).getAnswersData();
    const actual = await create(Visualizer, name, loadSummary, options).getAnswersData();
    expect(actual.datasets).toStrictEqual(expected.datasets);
    expect(actual.labels).toStrictEqual(expected.labels);
  });

  test.each<[string, any, string]>([
    ["NPS", NpsVisualizer, "score"],
    ["rating average", NumberModel, "stars"],
    ["number average", NumberModel, "amount"],
    ["average of numbers stored as text", NumberModel, "textAmount"],
  ])("%s", async (_name, Visualizer, name) => {
    expect(await create(Visualizer, name, loadSummary).getCalculatedValues())
      .toStrictEqual(await create(Visualizer, name, rows).getCalculatedValues());
  });

  test("a filtered histogram", async () => {
    const [expected, actual] = await Promise.all([rows, loadSummary].map(data => {
      const histogram = create(HistogramModel, "amount", data);
      histogram["dataProvider"].setFilter("stars", 5);
      return histogram.getAnswersData();
    }));
    expect(actual.datasets).toStrictEqual(expected.datasets);
    expect(actual.labels).toStrictEqual(expected.labels);
  });

  test("a question name with a dot causes an error", async () => {
    await expect(create(SelectBase, "a.b", loadSummary).getCalculatedValues()).rejects.toThrow("can't contain a dot");
  });
});
