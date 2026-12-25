import { countAnswered } from "../src/sampleSize";

describe("countAnswered", () => {
  test("counts people, not selected answers, and ignores empty values", () => {
    const values = [["a", "b"], "a", 0, false, "", [], {}, null, undefined];
    expect(countAnswered(values.map(q => ({ q })), ["q"])).toBe(4);
    expect(countAnswered([{}], ["q"])).toBe(0);
  });

  test("counts a person once in panels, matrices, and composite questions", () => {
    const responses = [
      { p: [{ q: 1 }, { q: 2 }] },
      { p: [{ other: 1 }, { q: 3 }] },
      { p: [{ other: 1 }] },
      { p: { q: 4 } },
      { p: [] },
      {}
    ];
    expect(countAnswered(responses, ["q"], "p")).toBe(3);
  });

  test("counts a person who answered any of several columns", () => {
    expect(countAnswered([{ m: [{ b: 1 }] }, { m: [{ c: 1 }] }], ["a", "b"], "m")).toBe(1);
  });
});
