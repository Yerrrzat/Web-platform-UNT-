import type { Locale } from "../../i18n/locale";

/** Topics of the UNT informatics specification used to tag items (results by topic). */
export const TOPICS = [
  { code: "HW", nameKk: "Компьютер құрылғылары", nameRu: "Устройство компьютера", nameEn: "Computer hardware" },
  { code: "NET", nameKk: "Желілер және деректерді тасымалдау", nameRu: "Сети и передача данных", nameEn: "Networks and data transfer" },
  { code: "INFO", nameKk: "Ақпаратты өлшеу және кодтау", nameRu: "Измерение и кодирование информации", nameEn: "Measuring and encoding information" },
  { code: "NUM", nameKk: "Санау жүйелері", nameRu: "Системы счисления", nameEn: "Number systems" },
  { code: "LOG", nameKk: "Логика негіздері", nameRu: "Основы логики", nameEn: "Basics of logic" },
  { code: "PYLOOP", nameKk: "Python: тармақталу және циклдер", nameRu: "Python: ветвления и циклы", nameEn: "Python: branching and loops" },
  { code: "PYALG", nameKk: "Python: жолдар, тізімдер, функциялар, алгоритмдер", nameRu: "Python: строки, списки, функции, алгоритмы", nameEn: "Python: strings, lists, functions, algorithms" },
  { code: "OS", nameKk: "Операциялық жүйе және программалық қамтамасыз ету", nameRu: "ОС и программное обеспечение", nameEn: "Operating systems and software" },
  { code: "DB", nameKk: "Деректер қоры", nameRu: "Базы данных", nameEn: "Databases" },
  { code: "SQL", nameKk: "SQL сұраныстары", nameRu: "Запросы SQL", nameEn: "SQL queries" },
  { code: "AI", nameKk: "Жасанды интеллект, 3D және IT-стартап", nameRu: "ИИ, 3D и IT-стартап", nameEn: "AI, 3D and IT startups" },
  { code: "EXCEL", nameKk: "Электрондық кестелер (Excel)", nameRu: "Электронные таблицы (Excel)", nameEn: "Spreadsheets (Excel)" },
  { code: "WEB", nameKk: "Web: HTML, CSS, JavaScript", nameRu: "Web: HTML, CSS, JavaScript", nameEn: "Web: HTML, CSS, JavaScript" },
] as const;

export const TOPIC_CODES: readonly string[] = TOPICS.map((t) => t.code);

const FIELD = { kk: "nameKk", ru: "nameRu", en: "nameEn" } as const;

/** Name of a topic in the interface language. A topic that is not in the list above keeps its name from the database. */
export function topicName(topic: { code: string; nameKk?: string }, locale: Locale): string {
  return TOPICS.find((t) => t.code === topic.code)?.[FIELD[locale]] ?? topic.nameKk ?? topic.code;
}
