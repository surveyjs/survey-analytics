import { setupLocale } from "../localizationManager";

export var spanishStrings = {
  // "Group By Me"
  groupButton: "Grupo Por Mí",
  // "Ungroup By Me"
  ungroupButton: "Desagrupar por mí",
  // "Select Me"
  selectButton: "Seleccionarme",
  // "Column reorder"
  columnReorder: "Reordenar columnas",
  // "Hide column"
  hideColumn: "Ocultar columna",
  // "Show column"
  showColumn: "Mostrar columna",
  // "Columns"
  columns: "Columnas",
  // [Auto-translated] "In the table"
  columnInTable: "En la tabla",
  // [Auto-translated] "In details"
  columnInDetails: "En los detalles",
  // [Auto-translated] "Hidden"
  columnHidden: "Oculta",
  // [Auto-translated] "No columns to display."
  noVisibleColumns: "No hay columnas que mostrar.",
  // "Make column private"
  makePrivateColumn: "Hacer que la columna sea privada",
  // "Make column public"
  makePublicColumn: "Hacer pública la columna",
  // "Move to Detail"
  moveToDetail: "Mover al detalle",
  // "Show as Column"
  showAsColumn: "Mostrar como columna",
  // "Search..."
  filterPlaceholder: "Buscar ...",
  // "Remove rows"
  removeRows: "Eliminar filas",
  // "Show"
  showLabel: "Mostrar",
  // "entries"
  entriesLabel: "Entradas",
  // "Entries on Page:"
  entriesOnPageLabel: "Entradas por página:",
  // "Texts in table"
  visualizer_text: "Textos en tabla",
  // "Wordcloud"
  visualizer_wordcloud: "Nube de palabras",
  // "Histogram"
  visualizer_histogram: "Histograma",
  // "Average"
  visualizer_number: "Promedio",
  // "Average"
  visualizer_average: "Promedio",
  // "Table"
  visualizer_choices: "Mesa",
  // "Chart"
  visualizer_selectBase: "Gráfico",
  // "Chart"
  visualizer_matrix: "Gráfico",
  // "Bar"
  chartType_bar: "Barra",
  // "Vertical Bar"
  chartType_vbar: "Barra vertical",
  // "Stacked Bar"
  chartType_stackedbar: "Barra apilada",
  // "Doughnut"
  chartType_doughnut: "Donut",
  // "Pie"
  chartType_pie: "Circular",
  // "Scatter"
  chartType_scatter: "Dispersión",
  // "Gauge"
  chartType_gauge: "Indicador",
  // "Bullet"
  chartType_bullet: "Viñeta",
  // "Line"
  chartType_line: "Línea",
  // [Auto-translated] "Radar"
  chartType_radar: "Radar",
  // "Histogram"
  chartType_histogram: "Histograma",
  // "Vertical Histogram"
  chartType_vhistogram: "Histograma vertical",
  // "Stacked Histogram"
  chartType_stackedhistogram: "Histograma apilado",
  // "Hide"
  hideButton: "Ocultar",
  // "Make private"
  makePrivateButton: "Hacer privado",
  // "Make public"
  makePublicButton: "Hacer público",
  // "Show"
  showButton: "Mostrar",
  // "Filter"
  filter: "Filtro",
  // "Reset Filter"
  resetFilter: "Restablecer filtro",
  // "Change Locale"
  changeLocale: "Cambiar configuración regional",
  // "Clear"
  clearButton: "Borrar",
  // "Choose question to show..."
  addElement: "Elija la pregunta para mostrar ...",
  // "All questions"
  allQuestions: "Todas las preguntas",
  // "Select all"
  selectAll: "Seleccionar todo",
  // "Clear selection"
  clearSelection: "Borrar selección",
  // "Default Order"
  defaultOrder: "Orden predeterminado",
  // "Ascending"
  ascOrder: "Ascendente",
  // "Descending"
  descOrder: "Descendente",
  // "Show minor columns"
  showMinorColumns: "Mostrar columnas secundarias",
  // "Actions"
  actionsColumn: "Acciones",
  // "Other items and comments"
  otherCommentTitle: "Otros elementos y comentarios",
  // "Show percentages"
  showPercentages: "Mostrar porcentajes",
  // "Hide percentages"
  hidePercentages: "Ocultar porcentajes",
  // "Export As..."
  exportAs: "Exportar como...",
  // [Auto-translated] "PDF"
  pdfDownloadCaption: "PDF",
  // [Auto-translated] "Excel"
  xlsxDownloadCaption: "Excel",
  // [Auto-translated] "CSV"
  csvDownloadCaption: "CSV",
  // "Export as PDF"
  pdfDownloadHint: "Exportar como PDF",
  // "Export as Excel"
  xlsxDownloadHint: "Exportar como Excel",
  // "Export as CSV"
  csvDownloadHint: "Exportar como CSV",
  // [Auto-translated] "The export failed."
  exportError: "La exportación ha fallado.",
  // [Auto-translated] "Failed to load the data."
  loadError: "No se pudieron cargar los datos.",
  // "Download plot as a PNG file"
  saveDiagramAsPNG: "Descargar el gráfico como png",
  // "response(s)"
  responsesText: "respuesta(s)",
  // "No data"
  noData: "Sin datos",
  // "Select date range..."
  selectDateRange: "Seleccione un rango de fechas...",
  // "Start date"
  startDate: "Fecha de inicio",
  // "End date"
  endDate: "Fecha de fin",
  // "Include today"
  includeToday: "Incluir hoy",
  // "Custom"
  reportingPeriodCustom: "Personalizado",
  // "Last 7 days"
  reportingPeriodLast7days: "Últimos 7 días",
  // "Last 14 days"
  reportingPeriodLast14days: "Últimos 14 días",
  // "Last 28 days"
  reportingPeriodLast28days: "Últimos 28 días",
  // "Last 30 days"
  reportingPeriodLast30days: "Últimos 30 días",
  // "Last week (starts Monday)"
  reportingPeriodLastWeekMon: "Semana pasada (empieza el lunes)",
  // "Last week (starts Sunday)"
  reportingPeriodLastWeekSun: "Semana pasada (empieza el domingo)",
  // "Last month"
  reportingPeriodLastMonth: "Mes pasado",
  // "Last quarter"
  reportingPeriodLastQuarter: "Trimestre pasado",
  // "Last year"
  reportingPeriodLastYear: "Año pasado",
  // "This week to date (starts Sunday)"
  reportingPeriodWtdSun: "Semana actual hasta hoy (empieza el domingo)",
  // "This week to date (starts Monday)"
  reportingPeriodWtdMon: "Semana actual hasta hoy (empieza el lunes)",
  // "This month to date"
  reportingPeriodMtd: "Mes actual hasta hoy",
  // "This quarter to date"
  reportingPeriodQtd: "Trimestre actual hasta hoy",
  // "This year to date"
  reportingPeriodYtd: "Año actual hasta hoy",
  // "Hide empty answers"
  hideEmptyAnswers: "Ocultar respuestas vacías",
  // "Show empty answers"
  showEmptyAnswers: "Mostrar respuestas vacías",
  // "All answers"
  "topNValueText-1": "Todas las respuestas",
  // "Top 5 answers"
  topNValueText5: "Las 5 respuestas principales",
  // "Top 10 answers"
  topNValueText10: "Las 10 respuestas principales",
  // "Top 20 answers"
  topNValueText20: "20 respuestas principales",
  // "Hide missing answers"
  hideMissingAnswers: "Ocultar las respuestas que faltan",
  // "Show missing answers"
  showMissingAnswers: "Mostrar las respuestas que faltan",
  // "Missing answers"
  missingAnswersLabel: "Respuestas faltantes",
  // "This question type is not visualized yet"
  noVisualizerForQuestion: "Este tipo de pregunta aún no se visualiza",
  // "There are no results yet"
  noResults: "Aún no hay resultados",
  // [Auto-translated] "Couldn't load the data. Please try again."
  dataLoadingError: "No se pudieron cargar los datos. Por favor, inténtalo de nuevo.",
  // [Auto-translated] "No responses match your search or filters."
  noMatchingResponses: "Ninguna respuesta coincide con tu búsqueda ni con tus filtros.",
  // [Auto-translated] "No data to display"
  noDataToDisplay: "No hay datos que mostrar",
  // "Per Values"
  showPerValues: "Por valores",
  // "Per Columns"
  showPerColumns: "Por columnas",
  // "Answer"
  answer: "Respuesta",
  // "Correct answer: "
  correctAnswer: "Respuesta correcta: ",
  // "Percentage"
  percentage: "Porcentaje",
  // "Chart"
  statistics_chart: "Gráfico",
  // "Responses"
  responses: "Respuestas",
  // "Total responses"
  totalResponses: "Total de respuestas",
  // [Auto-translated] "{0} of {1} people answered"
  sampleSize: "{0} de {1} personas respondieron",
  // [Auto-translated] "Fewer than {0} answers. Interpret results with caution."
  smallSample: "Menos de {0} respuestas. Interpreta los resultados con cautela.",
  // [Auto-translated] "NPS"
  visualizer_nps: "NPS",
  // "Chart"
  visualizer_boolean: "Gráfico",
  // "Table"
  visualizer_options: "Tabla",
  // [Auto-translated] "Metric Card"
  visualizer_card: "Tarjeta de métrica",
  // [Auto-translated] "NPS"
  npsScore: "NPS",
  // "Promoters"
  npsPromoters: "Promotores",
  // "Passives"
  npsPassives: "Pasivos",
  // "Detractors"
  npsDetractors: "Detractores",
  // "Category (X Axis)"
  axisXSelectorTitle: "Categoría (eje X)",
  // "Legend (Series)"
  axisYSelectorTitle: "Leyenda (serie)",
  // "Segments:"
  axisXAlternativeSelectorTitle: "Segmentos:",
  // "Groups:"
  axisYAlternativeSelectorTitle: "Grupos:",
  // "Not selected"
  notSelected: "No seleccionado",
  // "Secondary Y axis"
  secondYAxisToggleTitle: "Eje Y secundario",
  // "Select a data field..."
  selectDataField: "Seleccione un campo de datos...",
  // "Default"
  intervalMode_default: "Predeterminado",
  // "Decades"
  intervalMode_decades: "Décadas",
  // "Years"
  intervalMode_years: "Años",
  // "Quarters"
  intervalMode_quarters: "Trimestres",
  // "Months"
  intervalMode_months: "Meses",
  // "Days"
  intervalMode_days: "Días",
  // "Auto"
  intervalMode_auto: "Automático",
  // "Intervals:"
  intervalModeTitle: "Intervalos:",
  // "Show individual values"
  noRunningTotals: "Mostrar valores individuales",
  // "Show running totals"
  runningTotals: "Mostrar totales acumulados",
  // "Compare periods"
  groupDateSeries: "Comparar períodos",
  // "View timeline"
  ungroupDateSeries: "Ver línea de tiempo",
  // "None"
  noneAggregateText: "Ninguno",
  // "Aggregate:"
  selectAggregateText: "Agregado:",
  // "Year ends with"
  groupedYearsAxisTitle: "El año termina en",
  // "Series {0}"
  seriesListSeries: "Serie {0}",
  // "Values"
  seriesListValuesLabel: "Valores",
  // "Remove"
  seriesListRemove: "Eliminar",
  // "Add Series"
  seriesListAdd: "Añadir serie",
  // "Move to second axis"
  seriesListMoveToSecondAxis: "Mover al eje secundario",
  // "Move to first axis"
  seriesListMoveToFirstAxis: "Mover al eje principal",
  // "Count"
  aggregationCount: "Recuento",
  // "Sum"
  aggregationSum: "Suma",
  // "Average"
  aggregationAverage: "Promedio",
  // [Auto-translated] "Median"
  aggregationMedian: "Mediana",
  // [Auto-translated] "Minimum"
  aggregationMin: "Mínimo",
  // [Auto-translated] "Maximum"
  aggregationMax: "Máximo",
  // [Auto-translated] "Percentile {0}"
  aggregationPercentile: "Percentil {0}",
  // [Auto-translated] "Standard deviation"
  aggregationStdDev: "Desviación estándar",
  // [Auto-translated] "Distinct count"
  aggregationDistinctCount: "Recuento distinto",
  // "Close"
  close: "Cerrar",
  // [Auto-translated] "K"
  thousandsSuffix: "K",
  // [Auto-translated] "M"
  millionsSuffix: "M",
  // [Auto-translated] "B"
  billionsSuffix: "B"
};

setupLocale({ localeCode: "es", strings: spanishStrings, nativeName: "Español" });