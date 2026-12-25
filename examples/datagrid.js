var survey = new Survey.SurveyModel(json);

SurveyAnalyticsDataGrid.Table.showFilesAsImages = true;

SurveyAnalyticsDataGrid.TableExtensions.registerExtension({
  location: "details",
  name: "showinsurvey",
  visibleIndex: 0,
  render: (table, opt) => {
    const btn = SurveyAnalyticsDataGrid.DocumentHelper.createButton((e) => {
          e.stopPropagation();
        }, "Show in Survey", "sa-button"
    );
    btn.className += " sa-button-brand-tertiary";
    return btn;
  },
});

SurveyAnalyticsDataGrid.TableExtensions.registerExtension({
  location: "details",
  name: "delete",
  visibleIndex: 1,
  render: (table, opt) => {
    const btn = SurveyAnalyticsDataGrid.DocumentHelper.createButton(
      (e) => {
          e.stopPropagation();
          opt.row.remove();
        }, "Delete Result", "sa-button"
    );
    btn.className += " sa-button-brand-tertiary";
    return btn;
  },
});

var dataGrid = new SurveyAnalyticsDataGrid.DataGrid(survey, data);

SurveyAnalyticsExamples.setupThemeSelector("theme-selector", dataGrid);

dataGrid.render("dataGridContainer");
