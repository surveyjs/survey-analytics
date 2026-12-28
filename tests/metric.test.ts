import { calculateMetric } from "../src/metric";

test("nps", () => {
  expect(calculateMetric([10, 9, 8, 6, undefined, "10"], "nps")).toBe(40); // 3 promoters, 1 detractor, 5 answers
  expect(calculateMetric([0, 3], "nps")).toBe(-100);
  expect(calculateMetric([undefined, null, ""], "nps")).toBeNull();
});

test("share counts people who answered", () => {
  expect(calculateMetric(["yes", "no", "no", "maybe", undefined], "share", ["yes", "maybe"])).toBe(50);
  expect(calculateMetric([["a", "b"], ["b"], []], "share", ["a", "b"])).toBe(100);
  expect(calculateMetric([1, "1", 2, 2], "share", [1])).toBe(50);
  expect(calculateMetric([undefined], "share", ["yes"])).toBeNull();
  expect(calculateMetric(["yes"], "share")).toBe(0);
});
