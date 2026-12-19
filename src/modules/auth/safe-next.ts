/**
 * Where to go after login: a path on this site or the home page (no open redirects).
 * Browsers read "/\host" like "//host", so backslashes and control characters are refused too.
 */
export function safeNext(value: unknown): string {
  if (typeof value !== "string" || value.length > 512) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  return /[\\\u0000-\u001f\u007f]/.test(value) ? "/" : value;
}
