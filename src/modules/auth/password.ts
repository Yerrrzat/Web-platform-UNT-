import bcrypt from "bcryptjs";

/** Password hashing (NFR-05): bcrypt, cost 10. The plain password is never stored. */
const COST = 10;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

let nobody: Promise<string> | undefined;

/** Without a hash it still does the same work, so the response time does not show whether the account exists. */
export async function verifyPassword(plain: string, hash: string | null | undefined): Promise<boolean> {
  if (hash) return bcrypt.compare(plain, hash);
  nobody ??= hashPassword("no such account");
  await bcrypt.compare(plain, await nobody);
  return false;
}
