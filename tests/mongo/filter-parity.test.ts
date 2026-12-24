import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient } from "mongodb";
import { MongoDbAdapter } from "../../src/mongo/index";
import { DataProvider } from "../../src/dataProvider";

const rows: Array<any> = [
  { choice: "a", tags: ["x", "y"], n: 5, d: "2024-05-01", m: { r1: 1, r2: 2 }, p: [{ k: "u", z: 1 }, { k: "v", z: 2 }] },
  { choice: "b", tags: ["y"], n: 10, d: "2024-06-01T10:00:00.000Z", m: { r1: 2, r2: 2 }, p: [{ k: "u", z: 2 }] },
  { choice: "a", tags: [], n: 0, d: "not a date" },
  { choice: "b", n: 7.5 },
  {}
];
const may = { start: Date.UTC(2024, 4, 1), end: Date.UTC(2024, 5, 1) };

describe("Filters select the same responses in the browser and in MongoDB", () => {
  let mongod: MongoMemoryServer;
  let client: MongoClient;
  let adapter: MongoDbAdapter;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    client = await MongoClient.connect(mongod.getUri(), {});
    const db = client.db("testdb");
    adapter = new MongoDbAdapter(db, () => "id");
    await db.collection("test").insertMany([...rows.map(row => ({ postid: "s", json: row })), { postid: "other", json: rows[0] }]);
  });

  afterAll(async () => {
    await client.close();
    await mongod.stop();
  });

  test.each<[string, any, number]>([
    ["no filter", {}, 5],
    ["choice", { choice: "a" }, 2],
    ["one of several answers", { tags: "y" }, 2],
    ["zero", { n: 0 }, 1],
    ["number range excludes its end", { n: { start: 5, end: 10 } }, 2],
    ["range without an end", { n: { start: 7, end: undefined } }, 2],
    ["range without a start", { n: { start: undefined, end: 6 } }, 2],
    ["empty range", { n: { start: undefined, end: undefined } }, 5],
    ["histogram interval", { n: { start: 5, end: 10, label: "5-10" } }, 2],
    ["dates stored as text", { d: may }, 1],
    ["matrix row", { m: { r2: 2 } }, 2],
    ["the same panel must match both values", { p: { k: "u", z: 2 } }, 1],
    ["two filters", { choice: "b", tags: "y" }, 1],
    ["no matches", { choice: "c" }, 0],
  ])("%s", async (_name, filters, expected) => {
    const provider = new DataProvider(rows);
    Object.keys(filters).forEach(key => provider.setFilter(key, filters[key]));
    // Filters travel from the browser to the server as JSON
    const receivedFilters = JSON.parse(JSON.stringify(provider.getFilters()));
    expect(provider.filteredData.length).toBe(expected);
    expect(await adapter.retrieveCount("test", "s", receivedFilters)).toBe(expected);
  });

  test("retrieveCount applies the required filter and rejects invalid filters", async () => {
    expect(await adapter.retrieveCount("test", "s", [], { requiredFilter: { "json.choice": "a" } })).toBe(2);
    await expect(adapter.retrieveCount("test", "s", [{ field: "n", value: 0 }], { allowedFilterFields: ["choice"] })).rejects.toThrow("is not allowed");
  });
});
