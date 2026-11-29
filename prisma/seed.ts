import { PrismaClient, type ItemType, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/** Local development accounts (never use these passwords in production). */
const DEV_ACCOUNTS = [
  { email: "demo@unt.kz", password: "Demo12345", displayName: "Демо оқушы", role: "student" as const, grade: 11 },
  { email: "admin@unt.kz", password: "Admin12345", displayName: "Әкімші", role: "admin" as const, grade: null },
];

/** Topics of the UNT informatics specification used to tag items (results by topic). */
const topics = [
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
];

/** Time for one 40-item informatics version, minutes. */
const TIME_LIMIT_MIN = 80;

type ContentItem = {
  position: number;
  type: ItemType;
  body: Prisma.InputJsonValue;
  options: Prisma.InputJsonValue;
  answerKey: Prisma.InputJsonValue;
  explanation: string;
  maxPoints: number;
  topic: string;
  level: "A" | "B" | "C" | null;
};
type ContentVersion = { number: number; items: ContentItem[] };

/** Test versions imported from the authors' Word files (see scripts/content). */
function loadVersions(): ContentVersion[] {
  const dir = path.join(process.cwd(), "content", "versions");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")) as ContentVersion);
}

/** 1 = easier, 3 = harder, by the share of C-level items. */
function difficultyOf(items: ContentItem[]) {
  const c = items.filter((i) => i.level === "C").length;
  return c >= 15 ? 3 : c >= 8 ? 2 : 1;
}

/** Version numbers that are free; all others need a subscription. */
const FREE_VERSIONS = new Set<number>();

async function upsertVersion(v: ContentVersion, topicByCode: Map<string, string>) {
  const access = FREE_VERSIONS.has(v.number) ? "free" : "premium";
  const data = { title: `Нұсқа ${v.number}`, access, timeLimitMin: TIME_LIMIT_MIN, status: "published", difficulty: difficultyOf(v.items) } as const;
  const version = await prisma.testVersion.upsert({
    where: { number: v.number },
    update: data,
    create: { number: v.number, ...data },
  });
  // items are updated in place, so existing attempts keep their answers
  for (const it of v.items) {
    const itemData = {
      type: it.type,
      body: it.body,
      options: it.options,
      answerKey: it.answerKey,
      explanation: it.explanation,
      maxPoints: it.maxPoints,
    };
    const item = await prisma.item.upsert({
      where: { versionId_position: { versionId: version.id, position: it.position } },
      update: itemData,
      create: { ...itemData, versionId: version.id, position: it.position },
    });
    await prisma.itemTopic.deleteMany({ where: { itemId: item.id } });
    const topicId = topicByCode.get(it.topic);
    if (!topicId) throw new Error(`Unknown topic ${it.topic} in version ${v.number}, item ${it.position}`);
    await prisma.itemTopic.create({ data: { itemId: item.id, topicId } });
  }
  // items beyond the new length (e.g. from the old demo version) are removed
  await prisma.item.deleteMany({ where: { versionId: version.id, position: { gt: v.items.length } } });
}

async function main() {
  for (const t of topics) {
    await prisma.topic.upsert({ where: { code: t.code }, update: t, create: t });
  }
  const topicByCode = new Map((await prisma.topic.findMany()).map((t) => [t.code, t.id]));

  for (const a of DEV_ACCOUNTS) {
    const passwordHash = await bcrypt.hash(a.password, 10);
    await prisma.user.upsert({
      where: { email: a.email },
      update: { passwordHash, role: a.role },
      create: { email: a.email, displayName: a.displayName, role: a.role, grade: a.grade, passwordHash },
    });
  }

  const versions = loadVersions();
  for (const v of versions) {
    await upsertVersion(v, topicByCode);
  }

  const itemCount = versions.reduce((n, v) => n + v.items.length, 0);
  console.log(
    `Seed done: ${topics.length} topics, ${versions.length} versions (${itemCount} items), dev accounts demo@unt.kz and admin@unt.kz.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
