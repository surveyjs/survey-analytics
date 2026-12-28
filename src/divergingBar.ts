export interface IDivergingBarOptions {
  // The second half of the scale by default
  positiveValues?: Array<any>;
  // The first half of the scale by default
  negativeValues?: Array<any>;
  // Answers to keep out of bars and percentages
  notApplicableValues?: Array<any>;
  showNetScore?: boolean;
  sortStatements?: "default" | "bestFirst" | "worstFirst";
}

export interface IScaleAnswer {
  // The position in the survey
  index: number;
  group: "negative" | "neutral" | "positive";
  // From 0 to 1. Outer answers are the strongest
  strength: number;
}

export interface IDivergingRow {
  // The position of the statement in the survey
  index: number;
  // Follow the order of the scale
  counts: Array<number>;
  percents: Array<number>;
  // Without "Not applicable" answers
  total: number;
  notApplicable: number;
  positive: number;
  net: number;
}

function includesValue(values: Array<any> | undefined, value: any): boolean {
  return (values || []).some(item => String(item) === String(value));
}

// Returns answers from the most negative to the most positive one
export function getScale(values: Array<any>, options: IDivergingBarOptions): Array<IScaleAnswer> {
  const { positiveValues, negativeValues, notApplicableValues } = options;
  const indexes = values.map((_, index) => index).filter(index => !includesValue(notApplicableValues, values[index]));
  const last = indexes.length - 1;
  // If only one group is specified, the other one is at the opposite end of the scale
  const isInGroup = (position: number, group: Array<any>, oppositeGroup: Array<any>, isInDefaultHalf: boolean) => {
    if(group) return includesValue(group, values[indexes[position]]);
    return oppositeGroup ? includesValue(oppositeGroup, values[indexes[last - position]]) : isInDefaultHalf;
  };
  const positive: Array<number> = [];
  const negative: Array<number> = [];
  const neutral: Array<number> = [];
  indexes.forEach((index, position) => {
    if(isInGroup(position, positiveValues, negativeValues, position > last / 2)) {
      positive.push(index);
    } else if(isInGroup(position, negativeValues, positiveValues, position < last / 2)) {
      negative.push(index);
    } else {
      neutral.push(index);
    }
  });

  const getAverage = (group: Array<number>) => group.reduce((sum, index) => sum + index, 0) / group.length;
  if(getAverage(positive) < getAverage(negative)) {
    [positive, negative, neutral].forEach(group => group.reverse());
  }
  return [
    ...negative.map((index, i): IScaleAnswer => ({ index, group: "negative", strength: (negative.length - i) / negative.length })),
    ...neutral.map((index): IScaleAnswer => ({ index, group: "neutral", strength: 1 })),
    ...positive.map((index, i): IScaleAnswer => ({ index, group: "positive", strength: (i + 1) / positive.length }))
  ];
}

// counts[statement][answer] follow the survey order, like values
export function getDivergingRows(counts: Array<Array<number>>, values: Array<any>, options: IDivergingBarOptions): Array<IDivergingRow> {
  const scale = getScale(values, options);
  const rows = counts.map((statementCounts, index): IDivergingRow => {
    const scaleCounts = scale.map(answer => statementCounts[answer.index] || 0);
    const total = scaleCounts.reduce((sum, count) => sum + count, 0);
    const getShare = (group: string) => {
      const count = scaleCounts.reduce((sum, value, i) => scale[i].group === group ? sum + value : sum, 0);
      return total > 0 ? Math.round(count / total * 100) : 0;
    };
    const positive = getShare("positive");
    return {
      index,
      counts: scaleCounts,
      percents: scaleCounts.map(count => total > 0 ? count / total * 100 : 0),
      total,
      notApplicable: statementCounts.reduce((sum, count, i) => includesValue(options.notApplicableValues, values[i]) ? sum + (count || 0) : sum, 0),
      positive,
      net: positive - getShare("negative")
    };
  });
  const { sortStatements } = options;
  if(sortStatements !== "bestFirst" && sortStatements !== "worstFirst") return rows;
  const direction = sortStatements === "bestFirst" ? -1 : 1;
  // Statements without answers are the last ones
  return rows.sort((a, b) => Number(a.total === 0) - Number(b.total === 0) || direction * (a.net - b.net) || a.index - b.index);
}
