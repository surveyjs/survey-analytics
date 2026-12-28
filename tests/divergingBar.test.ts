import { getDivergingRows, getScale } from "../src/divergingBar";

const agreement = ["SD", "D", "N", "A", "SA"];
const describeScale = (values: Array<any>, options = {}) => getScale(values, options).map(({ index, group }) => values[index] + ":" + group);

describe("Scale", () => {
  test("goes from negative to positive in the survey order by default", () => {
    expect(describeScale(agreement)).toStrictEqual(["SD:negative", "D:negative", "N:neutral", "A:positive", "SA:positive"]);
    expect(describeScale([1, 2, 3, 4])).toStrictEqual(["1:negative", "2:negative", "3:positive", "4:positive"]);
    expect(describeScale(["only"])).toStrictEqual(["only:neutral"]);
  });

  test("a reversed scale needs only one option", () => {
    const reversed = agreement.slice().reverse();
    const expected = ["SD:negative", "D:negative", "N:neutral", "A:positive", "SA:positive"];
    expect(describeScale(reversed, { positiveValues: ["SA", "A"] })).toStrictEqual(expected);
    expect(describeScale(reversed, { negativeValues: ["SD", "D"] })).toStrictEqual(expected);
  });

  test("both options", () => {
    const values = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const groups = getScale(values, { positiveValues: [9, 10], negativeValues: [0, 1, 2, 3, 4, 5, 6] }).map(({ group }) => group);
    expect(groups).toStrictEqual([...Array(7).fill("negative"), "neutral", "neutral", "positive", "positive"]);
  });

  test("values are compared as text", () => {
    expect(describeScale([1, 2, 3, 4, 5], { positiveValues: ["4", "5"] })).toStrictEqual(["1:negative", "2:negative", "3:neutral", "4:positive", "5:positive"]);
  });

  test("notApplicableValues don't move the middle", () => {
    const expected = ["SD:negative", "D:negative", "N:neutral", "A:positive", "SA:positive"];
    expect(describeScale([...agreement, "N/A"], { notApplicableValues: ["N/A"] })).toStrictEqual(expected);
    expect(describeScale(["N/A", ...agreement], { notApplicableValues: ["N/A"] })).toStrictEqual(expected);
  });

  test("outer answers are stronger", () => {
    expect(getScale(agreement, {}).map(({ strength }) => strength)).toStrictEqual([1, 0.5, 1, 0.5, 1]);
  });
});

describe("Rows", () => {
  test("shares and the net score", () => {
    const [row] = getDivergingRows([[5, 10, 15, 40, 30]], agreement, {});
    expect(row).toMatchObject({ index: 0, total: 100, positive: 70, net: 55, notApplicable: 0, counts: [5, 10, 15, 40, 30], percents: [5, 10, 15, 40, 30] });
    expect(getDivergingRows([[5, 10, 15, 40, 30, 20]], [...agreement, "N/A"], { notApplicableValues: ["N/A"] })[0])
      .toMatchObject({ total: 100, positive: 70, net: 55, notApplicable: 20 });
  });

  test("the net score is the difference of displayed shares", () => {
    // 66.67% and 33.33%
    expect(getDivergingRows([[1, 2]], ["no", "yes"], {})[0]).toMatchObject({ positive: 67, net: 34 });
  });

  test("a statement without answers", () => {
    expect(getDivergingRows([[0, 0]], ["no", "yes"], {})[0]).toMatchObject({ total: 0, percents: [0, 0], positive: 0, net: 0 });
  });

  test("sorting", () => {
    const counts = [[1, 1], [0, 0], [0, 2], [1, 1], [2, 0]];
    const getOrder = (sortStatements?: any) => getDivergingRows(counts, ["no", "yes"], { sortStatements }).map(({ index }) => index);
    expect(getOrder()).toStrictEqual([0, 1, 2, 3, 4]);
    expect(getOrder("bestFirst")).toStrictEqual([2, 0, 3, 4, 1]);
    expect(getOrder("worstFirst")).toStrictEqual([4, 0, 3, 2, 1]);
  });
});
