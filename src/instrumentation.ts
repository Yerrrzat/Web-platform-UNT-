/** Runs once when the server starts. */
export async function register() {
  // Next.js also compiles this file for the edge runtime, which has no database driver. Only an import inside
  // this condition is left out there; after an early return it would still be compiled and break `next dev`.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startClosingExpiredAttempts } = await import("@/modules/session/expired");
    startClosingExpiredAttempts();
  }
}
