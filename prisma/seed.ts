import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { importVersion } from "../src/modules/content/importer";
import { TOPICS } from "../src/modules/content/topics";
import { validateVersion, type VersionFile } from "../src/modules/content/validate";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/** Local development accounts (never use these passwords in production). */
const DEV_ACCOUNTS = [
  { email: "demo@unt.kz", password: "Demo12345", displayName: "Демо оқушы", role: "student" as const, grade: 11 },
  { email: "admin@unt.kz", password: "Admin12345", displayName: "Әкімші", role: "admin" as const, grade: null },
  { email: "teacher@unt.kz", password: "Teacher12345", displayName: "Мұғалім", role: "teacher" as const, grade: null },
];

/**
 * Versions that are free when they are created for the first time. After that the admin page decides
 * (free/premium, published/draft) and the seed does not overwrite it.
 */
const FREE_VERSIONS = new Set<number>();

/** Test versions imported from the book (see scripts/content). */
function loadVersions(): VersionFile[] {
  const dir = path.join(process.cwd(), "content", "versions");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => {
      const result = validateVersion(JSON.parse(readFileSync(path.join(dir, f), "utf8")));
      if (!result.ok) throw new Error(`${f}: ${result.errors.map((e) => `${e.item ?? "-"}: ${e.message}`).join("; ")}`);
      return result.version;
    });
}

async function main() {
  for (const { code, nameKk, nameRu } of TOPICS) {
    // the English name is only in the code (topicName), the table has no column for it
    await prisma.topic.upsert({ where: { code }, update: { nameKk, nameRu }, create: { code, nameKk, nameRu } });
  }

  for (const a of DEV_ACCOUNTS) {
    const passwordHash = await bcrypt.hash(a.password, 10);
    await prisma.user.upsert({
      where: { email: a.email },
      update: { passwordHash, role: a.role, emailVerifiedAt: new Date() },
      create: { email: a.email, displayName: a.displayName, role: a.role, grade: a.grade, passwordHash, emailVerifiedAt: new Date() },
    });
  }

  const versions = loadVersions();
  for (const v of versions) {
    await importVersion(prisma, v, { status: "published", access: FREE_VERSIONS.has(v.number) ? "free" : "premium" });
  }

  const itemCount = versions.reduce((n, v) => n + v.items.length, 0);
  console.log(
    `Seed done: ${TOPICS.length} topics, ${versions.length} versions (${itemCount} items), dev accounts demo@unt.kz, teacher@unt.kz and admin@unt.kz.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
