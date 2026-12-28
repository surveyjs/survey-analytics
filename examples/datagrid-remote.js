var survey = new Survey.SurveyModel({
  elements: [
    // The server gets "customer" as the field name
    { type: "text", name: "name", title: "Name", valueName: "customer" },
    { type: "text", name: "age", title: "Age", inputType: "number" },
    { type: "dropdown", name: "country", title: "Country", choices: [{ value: "de", text: "Germany" }, { value: "fr", text: "France" }, { value: "it", text: "Italy" }] },
    // Ranking is shown as text. The server doesn't have this text, so the column can't be sorted or filtered
    { type: "ranking", name: "priorities", title: "Priorities", choices: [{ value: "price", text: "Low price" }, { value: "quality", text: "High quality" }] },
    { type: "matrixdynamic", name: "orders", title: "Orders", columns: [{ name: "product", title: "Product", cellType: "text" }, { name: "count", title: "Count", cellType: "text" }] },
  ],
});

// ---------- The server ----------

var names = ["Anna", "Boris", "Clara", "David", "Elena", "Felix", "Greta"];
var database = [];
for (var i = 1; i <= 123; i++) {
  database.push({
    customer: names[i % 7] + " " + i,
    age: 18 + (i * 17) % 60,
    country: ["de", "fr", "it"][i % 3],
    priorities: i % 2 ? ["price", "quality"] : ["quality", "price"],
    orders: [{ product: "Product " + i, count: i % 5 + 1 }],
  });
}

function contains(value, text) {
  return String(value).toLowerCase().includes(String(text).toLowerCase());
}

// The answer to a checkbox question is an array, the answers to other questions are single values
function includesAny(value, list) {
  return [].concat(value).some((item) => list.includes(item));
}

var operators = {
  equal: (a, b) => a === b,
  notequal: (a, b) => a !== b,
  greater: (a, b) => a > b,
  less: (a, b) => a < b,
  greaterorequal: (a, b) => a >= b,
  lessorequal: (a, b) => a <= b,
  contains: contains,
  notcontains: (a, b) => !contains(a, b),
  anyof: includesAny,
  noneof: (a, list) => !includesAny(a, list),
  allof: (a, list) => list.every((item) => [].concat(a).includes(item)),
  empty: (a) => a === undefined,
  notempty: (a) => a !== undefined,
};

// The format of the tree: survey-core/filter-tree.schema.json
function matches(response, node) {
  if (node.and) return node.and.every((item) => matches(response, item));
  if (node.or) return node.or.some((item) => matches(response, item));
  if (node.not) return !matches(response, node.not);
  if ("const" in node) return node.const;
  return operators[node.op](response[node.field], node.value);
}

function compare(a, b, sort) {
  for (const { field, direction } of sort) {
    const x = a[field];
    const y = b[field];
    if (x !== y) {
      // a missing answer is less than any answer
      const result = x === undefined || (y !== undefined && x < y) ? -1 : 1;
      return result * (direction === "desc" ? -1 : 1);
    }
  }
  return 0;
}

function handleRequest({ skip, take, filter, sort }) {
  const found = database
    .filter((response) => !filter || matches(response, filter))
    .sort((a, b) => compare(a, b, sort));
  return { records: found.slice(skip, take ? skip + take : undefined), total: found.length };
}

// ---------- The page ----------

// Replace it with fetch()
function sendRequest(request) {
  console.log("Request: " + JSON.stringify(request));
  // an error in handleRequest rejects the promise
  return new Promise((resolve) => setTimeout(resolve, 300)).then(() => handleRequest(request));
}

var dataSource = {
  capabilities: { paging: true, filtering: true, sorting: true },
  read: (request) => sendRequest({
    ...request,
    filter: request.filter ? Survey.toFilterTree(request.filter) : undefined,
  }),
};

var dataGrid = new SurveyAnalyticsDataGrid.DataGrid(survey, dataSource);

dataGrid.render("dataGridContainer");
