/** Topics of the UNT informatics specification used to tag items (results by topic). */
export const TOPICS = [
  { code: "HW", nameKk: "Компьютер құрылғылары", nameRu: "Устройство компьютера" },
  { code: "NET", nameKk: "Желілер және деректерді тасымалдау", nameRu: "Сети и передача данных" },
  { code: "INFO", nameKk: "Ақпаратты өлшеу және кодтау", nameRu: "Измерение и кодирование информации" },
  { code: "NUM", nameKk: "Санау жүйелері", nameRu: "Системы счисления" },
  { code: "LOG", nameKk: "Логика негіздері", nameRu: "Основы логики" },
  { code: "PYLOOP", nameKk: "Python: тармақталу және циклдер", nameRu: "Python: ветвления и циклы" },
  { code: "PYALG", nameKk: "Python: жолдар, тізімдер, функциялар, алгоритмдер", nameRu: "Python: строки, списки, функции, алгоритмы" },
  { code: "OS", nameKk: "Операциялық жүйе және программалық қамтамасыз ету", nameRu: "ОС и программное обеспечение" },
  { code: "DB", nameKk: "Деректер қоры", nameRu: "Базы данных" },
  { code: "SQL", nameKk: "SQL сұраныстары", nameRu: "Запросы SQL" },
  { code: "AI", nameKk: "Жасанды интеллект, 3D және IT-стартап", nameRu: "ИИ, 3D и IT-стартап" },
  { code: "EXCEL", nameKk: "Электрондық кестелер (Excel)", nameRu: "Электронные таблицы (Excel)" },
  { code: "WEB", nameKk: "Web: HTML, CSS, JavaScript", nameRu: "Web: HTML, CSS, JavaScript" },
] as const;

export const TOPIC_CODES: readonly string[] = TOPICS.map((t) => t.code);
