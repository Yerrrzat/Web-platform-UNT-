/** Runs once when the server starts: closes overdue attempts every minute. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { closeExpiredAttempts } = await import("@/modules/session/expired");
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await closeExpiredAttempts();
    } catch (e) {
      console.error("closing expired attempts failed", e);
    } finally {
      running = false;
    }
  };
  setInterval(tick, 60_000).unref();
}
