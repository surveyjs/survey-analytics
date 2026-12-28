import { DataProvider } from "../src/dataProvider";
import { SurveyModel } from "survey-core";
import { VisualizationMatrixDropdown } from "../src/visualizationMatrixDropdown";
import { VisualizationManager } from "../src/visualizationManager";
import { SelectBase } from "../src/selectBase";
import { defaultStatisticsCalculator } from "../src/statisticCalculators";

VisualizationManager.registerVisualizer("dropdown", SelectBase);

const testData = [
  {
    q1: 0,
    q2: "item1",
    q3: ["item1", "item3"],
    q4: { innerq1: "item1", innerq2: "item1" },
  },
  {
    q1: 0,
    q2: "item2",
    q3: ["item1", "item3"],
    q4: { innerq1: "item1", innerq2: "item1" },
  },
  {
    q1: 1,
    q2: "item1",
    q3: ["item1", "item3"],
    q4: { innerq1: "item1", innerq2: "item1" },
  },
  {
    q1: 1,
    q2: "item2",
    q3: ["item1", "item2"],
    q4: { innerq1: "item1", innerq2: "item1" },
  },
];

const q1testDataInfo = {
  name: "q1",
  dataNames: ["q1"],
  getValues: () => [0, 1, 2, 3],
  getLabels: () => ["a0", "a1", "a2", "a3"],
  getSeriesValues: () => [],
  getSeriesLabels: () => [],
};

test("ctor/setFilter/reset/onDataChanged", () => {
  const dataProvider = new DataProvider();
  let callCount = 0;
  dataProvider.onDataChanged.add(() => callCount++);
  expect(callCount).toEqual(0);
  expect(dataProvider.data).toEqual([]);

  dataProvider.data = testData;
  expect(callCount).toEqual(1);
  expect(dataProvider.data).toEqual(testData);

  expect(defaultStatisticsCalculator(dataProvider.filteredData, q1testDataInfo).data).toEqual([[2, 2, 0, 0]]);
  expect(callCount).toEqual(1);

  dataProvider.setFilter("q2", "item1");
  expect(callCount).toEqual(2);
  expect(defaultStatisticsCalculator(dataProvider.filteredData, q1testDataInfo).data).toEqual([[1, 1, 0, 0]]);
  expect(callCount).toEqual(2);

  dataProvider.raiseDataChanged();
  expect(callCount).toEqual(3);

  dataProvider.setFilter("q2", undefined);
  expect(callCount).toEqual(4);
  expect(defaultStatisticsCalculator(dataProvider.filteredData, q1testDataInfo).data).toEqual([[2, 2, 0, 0]]);
  expect(callCount).toEqual(4);

  dataProvider.setFilter("q3", "item2");
  expect(callCount).toEqual(5);
  expect(defaultStatisticsCalculator(dataProvider.filteredData, q1testDataInfo).data).toEqual([[0, 1, 0, 0]]);
  expect(callCount).toEqual(5);
});

test("getData for boolean question values - mock", () => {
  var data = [
    {
      q1: true,
    },
    {
      q1: true,
    },
    {
      q2: true,
    },
    {
      q1: false,
    },
    {
      q1: true,
    },
  ];
  const dataProvider = new DataProvider(data);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, {
      name: "q1",
      dataNames: ["q1"],
      getValues: () => [true, false],
      getLabels: () => ["true", "false"],
      getSeriesValues: () => [],
      getSeriesLabels: () => [],
    }).data
  ).toEqual([[3, 1]]);
});

test("getData for select base question values", () => {
  const choices = ["father", "mother", "brother", "sister", "son", "dauhter"];
  const data = [
    {
      q1: "father",
    },
    {
      q1: "father",
    },
    {
      q1: "mother",
    },
    {
      q1: "sister",
    },
  ];
  const dataProvider = new DataProvider(data);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, {
      name: "q1",
      dataNames: ["q1"],
      getValues: () => choices,
      getLabels: () => choices,
      getSeriesValues: () => [],
      getSeriesLabels: () => [],
    }).data
  ).toEqual([[2, 1, 0, 1, 0, 0]]);
});

test("getData for matrix question values", () => {
  const data = [
    {
      question1: { Lizol: "Excellent", Harpic: "Excellent" },
    },
    {
      question1: { Lizol: "Very Good", Harpic: "Very Good" },
    },
    {
      question1: { Lizol: "Very Good", Harpic: "Good" },
    },
  ];
  const dataProvider = new DataProvider(data);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, {
      name: "question1",
      dataNames: ["question1"],
      getValues: () => [
        "Excellent",
        "Very Good",
        "Good",
        "Fair",
        "Neither Fair Nor Poor",
        "Poor",
      ],
      getLabels: () => [
        "Excellent",
        "Very Good",
        "Good",
        "Fair",
        "Neither Fair Nor Poor",
        "Poor",
      ],
      getSeriesValues: () => ["Lizol", "Harpic"],
      getSeriesLabels: () => ["Lizol", "Harpic"],
    }).data
  ).toEqual([
    [1, 2, 0, 0, 0, 0],
    [1, 1, 1, 0, 0, 0],
  ]);
});

test("getData for matrix dropdown question values - pre-processed data", () => {
  const data = [
    { __sa_series_name: "Lizol", "Column 1": "Trustworthy", "Column 2": 3 },
    { __sa_series_name: "Harpic", "Column 1": "High Quality", "Column 2": 4 },
    { __sa_series_name: "Lizol", "Column 1": "Natural", "Column 2": 3 },
    { __sa_series_name: "Harpic", "Column 1": "Natural", "Column 2": 4 },
    { __sa_series_name: "Lizol", "Column 1": "Natural", "Column 2": 1 },
    { __sa_series_name: "Harpic", "Column 1": "Trustworthy", "Column 2": 5 },
  ];
  const dataProvider = new DataProvider(data);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, {
      name: "Column 1",
      dataNames: ["Column 1"],
      getValues: () => ["High Quality", "Natural", "Trustworthy"],
      getLabels: () => ["High Quality", "Natural", "Trustworthy"],
      getSeriesValues: () => ["Lizol", "Harpic"],
      getSeriesLabels: () => ["Lizol", "Harpic"],
    }).data
  ).toEqual([
    [0, 2, 1],
    [1, 1, 1],
  ]);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, {
      name: "Column 2",
      dataNames: ["Column 2"],
      getValues: () => [1, 2, 3, 4, 5],
      getLabels: () => ["1", "2", "3", "4", "5"],
      getSeriesValues: () => ["Lizol", "Harpic"],
      getSeriesLabels: () => ["Lizol", "Harpic"],
    }).data
  ).toEqual([
    [1, 0, 2, 0, 0],
    [0, 0, 0, 2, 1],
  ]);
});

test("getData for matrix dropdown inner visualizers", async () => {
  const json = {
    questions: [
      {
        type: "matrixdropdown",
        name: "question2",
        title: "What do you feel about these brands?",
        isRequired: true,
        columns: [
          {
            name: "Column 1",
            title: "My Opinion",
            cellType: "dropdown",
            choices: ["High Quality", "Natural", "Trustworthy"],
          },
          { name: "Column 2", cellType: "dropdown", title: "Review Mark", choices: [1, 2, 3, 4, 5] },
        ],
        rows: ["Lizol", "Harpic"],
      },
    ],
  };

  const data = [
    {
      question2: {
        Lizol: { "Column 1": "Trustworthy", "Column 2": 3 },
        Harpic: { "Column 1": "High Quality", "Column 2": 4 },
      },
    },
    {
      question2: {
        Lizol: { "Column 1": "Natural", "Column 2": 3 },
        Harpic: { "Column 1": "Natural", "Column 2": 4 },
      },
    },
    {
      question2: {
        Lizol: { "Column 1": "Natural", "Column 2": 1 },
        Harpic: { "Column 1": "Trustworthy", "Column 2": 5 },
      },
    },
  ];

  const survey = new SurveyModel(json);
  const question = survey.getQuestionByName("question2");
  let visualizer = new VisualizationMatrixDropdown(<any>question, data);

  expect(data).toStrictEqual([
    { "question2": [{ "Column 1": "Trustworthy", "Column 2": 3, "__sa_series_name": "Lizol" }, { "Column 1": "High Quality", "Column 2": 4, "__sa_series_name": "Harpic" }] },
    { "question2": [{ "Column 1": "Natural", "Column 2": 3, "__sa_series_name": "Lizol" }, { "Column 1": "Natural", "Column 2": 4, "__sa_series_name": "Harpic" }] },
    { "question2": [{ "Column 1": "Natural", "Column 2": 1, "__sa_series_name": "Lizol" }, { "Column 1": "Trustworthy", "Column 2": 5, "__sa_series_name": "Harpic" }] }
  ]);

  const innerPanelVisualizer: any = visualizer["_contentVisualizer"];
  expect(innerPanelVisualizer.dataPath).toBe("question2");
  const column1Visualizer = innerPanelVisualizer["visualizers"][0];
  expect(column1Visualizer.dataPath).toBe("question2");
  expect((await column1Visualizer.getCalculatedValues()).data).toEqual([
    [0, 2, 1].reverse(),
    [1, 1, 1].reverse(),
  ]);
  const column2Visualizer = innerPanelVisualizer["visualizers"][1];
  expect(column2Visualizer.dataPath).toBe("question2");
  expect((await column2Visualizer.getCalculatedValues()).data).toEqual([
    [1, 0, 2, 0, 0].reverse(),
    [0, 0, 0, 2, 1].reverse(),
  ]);

  const dataProvider = new DataProvider(<any>innerPanelVisualizer["data"]);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, <any>innerPanelVisualizer["visualizers"][0]).data
  ).toEqual([
    [0, 2, 1].reverse(),
    [1, 1, 1].reverse(),
  ]);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, <any>innerPanelVisualizer["visualizers"][1]).data
  ).toEqual([
    [1, 0, 2, 0, 0].reverse(),
    [0, 0, 0, 2, 1].reverse(),
  ]);
});

test("getData for matrix dropdown grouped", () => {
  const data = [
    {
      "__sa_series_name": "Process",
      "1st Most Difficult": "Process 2",
      "2nd Most Difficult": "Process 3",
      "3rd Most Difficult": "Process 5"
    },
    {
      "__sa_series_name": "Process",
      "1st Most Difficult": "Process 3",
      "2nd Most Difficult": "Process 1",
      "3rd Most Difficult": "Process 4"
    },
    {
      "__sa_series_name": "Process",
      "1st Most Difficult": "Process 1",
      "2nd Most Difficult": "Process 2",
      "3rd Most Difficult": "Process 3"
    },
  ];
  const dataProvider = new DataProvider(data);
  const rows = ["Process"];
  const choices = ["Process 1", "Process 2", "Process 3", "Process 4", "Process 5", "Process 6"];
  const columns = ["1st Most Difficult", "2nd Most Difficult", "3rd Most Difficult"];
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, {
      name: "q1",
      dataNames: columns,
      getValues: () => choices,
      getLabels: () => choices,
      getSeriesValues: () => rows,
      getSeriesLabels: () => rows,
    }).data
  ).toEqual([
    [[1, 1, 1, 0, 0, 0]],
    [[1, 1, 1, 0, 0, 0]],
    [[0, 0, 1, 1, 1, 0]],
  ]);
});

test("filter data by matrix value", () => {
  const data = [
    {
      Quality: {
        affordable: "1",
        "does what it claims": "1",
        "better then others": "1",
        "easy to use": "1",
      },
      organization_type: "Custom",
      developer_count: "3-5",
    },
    {
      Quality: {
        affordable: "3",
        "does what it claims": "4",
        "better then others": "2",
        "easy to use": "3",
      },
      organization_type: "Consulting",
      developer_count: "> 10",
    },
  ];
  const dataProvider = new DataProvider(data);
  const values = ["Custom", "Consulting", "ISV"];
  const dataInfo = {
    name: "organization_type",
    dataNames: ["organization_type"],
    getValues: () => values,
    getLabels: () => values,
    getSeriesValues: () => [],
    getSeriesLabels: () => [],
  };

  expect(dataProvider.filteredData).toEqual([
    { "Quality": { "affordable": "1", "better then others": "1", "does what it claims": "1", "easy to use": "1" }, "developer_count": "3-5", "organization_type": "Custom" },
    { "Quality": { "affordable": "3", "better then others": "2", "does what it claims": "4", "easy to use": "3" }, "developer_count": "> 10", "organization_type": "Consulting" }
  ]);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, dataInfo).data
  ).toEqual([
    [1, 1, 0],
  ]);

  dataProvider.setFilter("developer_count", "3-5");
  expect(dataProvider.filteredData).toEqual([
    { "Quality": { "affordable": "1", "better then others": "1", "does what it claims": "1", "easy to use": "1" }, "developer_count": "3-5", "organization_type": "Custom" },
  ]);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, dataInfo).data
  ).toEqual([
    [1, 0, 0],
  ]);

  dataProvider.setFilter("developer_count", undefined);
  expect(dataProvider.filteredData).toEqual([
    { "Quality": { "affordable": "1", "better then others": "1", "does what it claims": "1", "easy to use": "1" }, "developer_count": "3-5", "organization_type": "Custom" },
    { "Quality": { "affordable": "3", "better then others": "2", "does what it claims": "4", "easy to use": "3" }, "developer_count": "> 10", "organization_type": "Consulting" }
  ]);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, dataInfo).data
  ).toEqual([
    [1, 1, 0],
  ]);

  dataProvider.setFilter("Quality", { "affordable": "3" });
  expect(dataProvider.filteredData).toEqual([
    { "Quality": { "affordable": "3", "better then others": "2", "does what it claims": "4", "easy to use": "3" }, "developer_count": "> 10", "organization_type": "Consulting" }
  ]);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, dataInfo).data
  ).toEqual([
    [0, 1, 0],
  ]);
});

test("filter data by matrix value - number and string", () => {
  const data = [
    {
      Quality: {
        affordable: "1",
        "does what it claims": "1",
        "better then others": "1",
        "easy to use": "1",
      },
      organization_type: "Custom",
      developer_count: "3-5",
    },
    {
      Quality: {
        affordable: "3",
        "does what it claims": "4",
        "better then others": "2",
        "easy to use": "3",
      },
      organization_type: "Consulting",
      developer_count: "> 10",
    },
  ];
  const dataProvider = new DataProvider(data);
  const values = ["Custom", "Consulting", "ISV"];
  const dataInfo = {
    name: "organization_type",
    dataNames: ["organization_type"],
    getValues: () => values,
    getLabels: () => values,
    getSeriesValues: () => [],
    getSeriesLabels: () => [],
  };

  expect(dataProvider.filteredData).toEqual([
    { "Quality": { "affordable": "1", "better then others": "1", "does what it claims": "1", "easy to use": "1" }, "developer_count": "3-5", "organization_type": "Custom" },
    { "Quality": { "affordable": "3", "better then others": "2", "does what it claims": "4", "easy to use": "3" }, "developer_count": "> 10", "organization_type": "Consulting" }
  ]);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, dataInfo).data
  ).toEqual([
    [1, 1, 0],
  ]);

  dataProvider.setFilter("Quality", { "affordable": 3 });
  expect(dataProvider.filteredData).toEqual([
    { "Quality": { "affordable": "3", "better then others": "2", "does what it claims": "4", "easy to use": "3" }, "developer_count": "> 10", "organization_type": "Consulting" }
  ]);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, dataInfo).data
  ).toEqual([
    [0, 1, 0],
  ]);
});

test("filter data for matrix dropdown question column values - pre-processed data", () => {
  const data = [
    { __sa_series_name: "Lizol", "Column 1": "Trustworthy", "Column 2": 3 },
    { __sa_series_name: "Harpic", "Column 1": "High Quality", "Column 2": 4 },
    { __sa_series_name: "Lizol", "Column 1": "Natural", "Column 2": 3 },
    { __sa_series_name: "Harpic", "Column 1": "Natural", "Column 2": 4 },
    { __sa_series_name: "Lizol", "Column 1": "Natural", "Column 2": 1 },
    { __sa_series_name: "Harpic", "Column 1": "Trustworthy", "Column 2": 5 },
  ];
  const dataProvider = new DataProvider(data);

  dataProvider.setFilter("Column 1", { "Lizol": "Natural" });
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, {
      name: "Column 1",
      dataNames: ["Column 1"],
      getValues: () => ["High Quality", "Natural", "Trustworthy"],
      getLabels: () => ["High Quality", "Natural", "Trustworthy"],
      getSeriesValues: () => ["Lizol", "Harpic"],
      getSeriesLabels: () => ["Lizol", "Harpic"],
    }).data
  ).toEqual([
    [0, 2, 0],
    [0, 0, 0],
  ]);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, {
      name: "Column 2",
      dataNames: ["Column 2"],
      getValues: () => [1, 2, 3, 4, 5],
      getLabels: () => ["1", "2", "3", "4", "5"],
      getSeriesValues: () => ["Lizol", "Harpic"],
      getSeriesLabels: () => ["Lizol", "Harpic"],
    }).data
  ).toEqual([
    [1, 0, 1, 0, 0],
    [0, 0, 0, 0, 0],
  ]);
});

test("filter by interval", () => {
  const data = [
    { date: "2021-10-13", age: 17 },
    { date: "2021-10-13", age: 17 },
    { date: "2021-10-13", age: 17 },
    { date: "2011-10-13", age: 30 },
    { date: "2011-10-13", age: 30 },
    { date: "2004-10-13", age: 40 },
    { date: "2004-10-13", age: 40 },
    { date: "2016-10-13", age: 25 },
  ];
  const dataProvider = new DataProvider(data);

  dataProvider.setFilter("age", { start: 14, end: 19, label: "youth" });
  expect(
    dataProvider.filteredData
  ).toEqual([
    { date: "2021-10-13", age: 17 },
    { date: "2021-10-13", age: 17 },
    { date: "2021-10-13", age: 17 }
  ]);

  dataProvider.setFilter("age", undefined);
  expect(
    dataProvider.filteredData
  ).toEqual(data);

  dataProvider.setFilter("date", { start: Date.parse("2003-10-13"), end: Date.parse("2005-10-13"), label: "2004" });
  expect(
    dataProvider.filteredData
  ).toEqual([
    { date: "2004-10-13", age: 40 },
    { date: "2004-10-13", age: 40 },
  ]);
});

test("getData for boolean question values + missing answers", () => {
  var data = [
    {
      q1: true,
    },
    {
      q1: true,
    },
    {
      q2: true,
    },
    {
      q1: false,
    },
    {
      q1: true,
    },
    {

    }
  ];
  const dataProvider = new DataProvider(data);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, {
      name: "q1",
      dataNames: ["q1"],
      getValues: () => [true, false, undefined],
      getLabels: () => ["true", "false", "missing"],
      getSeriesValues: () => [],
      getSeriesLabels: () => [],
    }).data
  ).toEqual([[3, 1, 2]]);
});

test("getData for select base question values + missing answers", () => {
  const choices = ["father", "mother", "brother", "sister", "son", "dauhter"];
  const data = [
    {
      q1: "father",
    },
    {
      q1: "father",
    },
    {
      q1: "mother",
    },
    {
      q1: "sister",
    },
    {

    }
  ];
  const dataProvider = new DataProvider(data);
  expect(
    defaultStatisticsCalculator(dataProvider.filteredData, {
      name: "q1",
      dataNames: ["q1"],
      getValues: () => choices.concat([undefined]),
      getLabels: () => choices.concat(["missing"]),
      getSeriesValues: () => [],
      getSeriesLabels: () => [],
    }).data
  ).toEqual([[2, 1, 0, 1, 0, 0, 1]]);
});

test("getData for select base question values with showCommentArea choices", () => {
  const choices = ["Item 1", "Item 2", "Item 3", "Item 4", "Item 5", "Item 6"];
  const data = [
    {
      "q1": [
        {
          value: "Item 1",
          comment: "comment1",
        },
        {
          value: "Item 2",
          comment: "comment2",
        },
        {
          value: "Item 3",
          comment: "comment3",
        },
      ]
    }
  ];
  const dataProvider = new DataProvider(data);
  const result = defaultStatisticsCalculator(dataProvider.filteredData, {
    name: "q1",
    dataNames: ["q1"],
    getValues: () => choices.concat([undefined]),
    getLabels: () => choices.concat(["missing"]),
    getSeriesValues: () => [],
    getSeriesLabels: () => [],
  }).data;
  expect(result).toEqual([[1, 1, 1, 0, 0, 0, 0]]);
});

test("getData for matrix & cellType is checkbox", () => {
  const data = [
    {
      "q1": {
        "row1": [5, 4, 3, 2],
        "row2": [5, 4, 3],
        "row3": [5, 4],
        "row4": [5]
      }
    }
  ];
  const dataProvider = new DataProvider(data);
  const result = defaultStatisticsCalculator(dataProvider.filteredData, {
    name: "q1",
    dataNames: ["q1"],
    getValues: () => [1, 2, 3, 4, 5],
    getLabels: () => ["1", "2", "3", "4", "5"],
    getSeriesValues: () => ["row1", "row2", "row3", "row4"],
    getSeriesLabels: () => ["row1", "row2", "row3", "row4"],
  }).data;
  expect(result[0]).toEqual([0, 1, 1, 1, 1]);
  expect(result[1]).toEqual([0, 0, 1, 1, 1]);
  expect(result[2]).toEqual([0, 0, 0, 1, 1]);
  expect(result[3]).toEqual([0, 0, 0, 0, 1]);
});

test("fixDropdownData - matrixdropdown question", () => {
  const matrixDropdownFilterTestData = [
    { question1: "item1", question2: { Lizol: { "Column 1": "Trustworthy", "Column 2": 3 }, Harpic: { "Column 1": "High Quality", "Column 2": 4 } } },
    { question1: "item2", question2: { Lizol: { "Column 1": "Natural", "Column 2": 2 }, Harpic: { "Column 1": "Natural", "Column 2": 1 } } },
  ];
  const dataProvider = new DataProvider(matrixDropdownFilterTestData);
  expect(dataProvider.data).toEqual(matrixDropdownFilterTestData);

  dataProvider.fixDropdownData(["question2"]);
  expect(dataProvider.data).toStrictEqual([
    { "question1": "item1", "question2": [{ "Column 1": "Trustworthy", "Column 2": 3, "__sa_series_name": "Lizol" }, { "Column 1": "High Quality", "Column 2": 4, "__sa_series_name": "Harpic" }] },
    { "question1": "item2", "question2": [{ "Column 1": "Natural", "Column 2": 2, "__sa_series_name": "Lizol" }, { "Column 1": "Natural", "Column 2": 1, "__sa_series_name": "Harpic" }] }
  ]);
});

test("fixDropdownData - matrixdropdown question - shouldn't change data twice", () => {
  const matrixDropdownFilterTestData = [
    { question1: "item1", question2: { Lizol: { "Column 1": "Trustworthy", "Column 2": 3 }, Harpic: { "Column 1": "High Quality", "Column 2": 4 } } },
    { question1: "item2", question2: { Lizol: { "Column 1": "Natural", "Column 2": 2 }, Harpic: { "Column 1": "Natural", "Column 2": 1 } } },
  ];
  const dataProvider = new DataProvider(matrixDropdownFilterTestData);
  expect(dataProvider.data).toStrictEqual(matrixDropdownFilterTestData);

  const expectedFixedData = [
    { "question1": "item1", "question2": [{ "Column 1": "Trustworthy", "Column 2": 3, "__sa_series_name": "Lizol" }, { "Column 1": "High Quality", "Column 2": 4, "__sa_series_name": "Harpic" }] },
    { "question1": "item2", "question2": [{ "Column 1": "Natural", "Column 2": 2, "__sa_series_name": "Lizol" }, { "Column 1": "Natural", "Column 2": 1, "__sa_series_name": "Harpic" }] }
  ];
  dataProvider.fixDropdownData(["question2"]);
  expect(dataProvider.data).toStrictEqual(expectedFixedData);

  dataProvider.fixDropdownData(["question2"]);
  expect(dataProvider.data).toStrictEqual(expectedFixedData);
});

test("system filter by date range", () => {
  const data = [
    { date: "2021-10-13", age: 17 },
    { date: "2021-10-14", age: 17 },
    { date: "2021-10-15", age: 17 },
    { date: "2011-10-16", age: 30 },
    { date: "2011-10-16", age: 35 },
    { date: "2004-10-17", age: 40 },
    { date: "2004-10-17", age: 45 },
    { date: "2016-10-18", age: 25 },
  ];
  const dataProvider = new DataProvider(data);

  dataProvider.setSystemFilter("date", { start: Date.parse("2011-10-16"), end: Date.parse("2011-10-17") });

  expect(
    dataProvider.filteredData
  ).toEqual([
    { date: "2011-10-16", age: 30 },
    { date: "2011-10-16", age: 35 },
  ]);
  expect(
    dataProvider.getAllFilters()
  ).toEqual([{ "field": "date", "type": "=", "value": { "end": 1318809600000, "start": 1318723200000 } }]);

  dataProvider.setFilter("age", { start: 33, end: 37 });
  expect(
    dataProvider.filteredData
  ).toEqual([
    { date: "2011-10-16", age: 35 },
  ]);
  expect(
    dataProvider.getAllFilters()
  ).toEqual([{ "field": "date", "type": "=", "value": { "end": 1318809600000, "start": 1318723200000 } }, { "field": "age", "type": "=", "value": { "end": 37, "start": 33 } }]);

  dataProvider.resetFilter();
  expect(
    dataProvider.filteredData
  ).toEqual([
    { date: "2011-10-16", age: 30 },
    { date: "2011-10-16", age: 35 },
  ]);
  expect(
    dataProvider.getAllFilters()
  ).toEqual([{ "field": "date", "type": "=", "value": { "end": 1318809600000, "start": 1318723200000 } }]);

  dataProvider.resetSystemFilter();
  expect(
    dataProvider.filteredData
  ).toEqual(data);
  expect(
    dataProvider.getAllFilters()
  ).toEqual([]);
});

test("filter by partially defined date range", () => {
  const data = [
    { date: "2011-10-13", age: 17 },
    { date: "2011-10-14", age: 17 },
    { date: "2011-10-15", age: 17 },
    { date: "2011-10-16", age: 30 },
    { date: "2011-10-16", age: 35 },
    { date: "2011-10-17", age: 40 },
    { date: "2011-10-17", age: 45 },
    { date: "2011-10-18", age: 25 },
  ];
  const dataProvider = new DataProvider(data);

  dataProvider.setSystemFilter("date", { start: Date.parse("2011-10-16"), end: undefined });
  expect(
    dataProvider.filteredData
  ).toEqual([
    { date: "2011-10-16", age: 30 },
    { date: "2011-10-16", age: 35 },
    { date: "2011-10-17", age: 40 },
    { date: "2011-10-17", age: 45 },
    { date: "2011-10-18", age: 25 },
  ]);

  dataProvider.setSystemFilter("date", { start: undefined, end: Date.parse("2011-10-16") });
  expect(
    dataProvider.filteredData
  ).toEqual([
    { date: "2011-10-13", age: 17 },
    { date: "2011-10-14", age: 17 },
    { date: "2011-10-15", age: 17 },
  ]);

  dataProvider.setSystemFilter("date", { start: undefined, end: undefined });
  expect(
    dataProvider.filteredData
  ).toEqual(data);
});

test("getCount: asks the server when data is a function", async () => {
  const getResponseCount = vi.fn(() => Promise.resolve(42));
  const provider = new DataProvider((() => Promise.resolve([])) as any, getResponseCount);
  provider.setFilter("q", "a");
  expect(await provider.getCount()).toBe(42);
  expect(getResponseCount).toHaveBeenCalledWith({ filter: [{ field: "q", type: "=", value: "a" }] });
});

test("getCount: the count is unknown without a count function", async () => {
  const provider = new DataProvider((() => Promise.resolve([])) as any);
  expect(await provider.getCount()).toBe(undefined);
});

test("getDataForRange replaces the date range and keeps other filters", () => {
  const data = [
    { date: "2026-10-05", department: "Sales" },
    { date: "2026-10-06", department: "HR" },
    { date: "2026-11-05", department: "Sales" },
    { date: "2026-11-06", department: "HR" }
  ];
  const october = { start: new Date(2026, 9, 1).getTime(), end: new Date(2026, 10, 1).getTime() };
  const november = { start: new Date(2026, 10, 1).getTime(), end: new Date(2026, 11, 1).getTime() };
  const dataProvider = new DataProvider(data);
  dataProvider.setSystemFilter("date", november);
  expect(dataProvider.dateRange).toBeUndefined();

  dataProvider.dateFilter = { field: "date" };
  dataProvider.setFilter("department", "Sales");
  expect(dataProvider.dateRange).toStrictEqual(november);
  expect(dataProvider.getDataForRange(october)).toStrictEqual([data[0]]);
  expect(dataProvider.filteredData).toStrictEqual([data[2]]);

  dataProvider.setFilter("date", "2026-11-05");
  expect(dataProvider.dateRange).toBeUndefined();
});
