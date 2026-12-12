export function shouldUseSecureCookie(nodeEnv: string | undefined, override: string | undefined): boolean {
  if (override === "true") return true;
  if (override === "false") return false;
  return nodeEnv === "production";
}
