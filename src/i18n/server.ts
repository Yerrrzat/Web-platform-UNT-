import { cache } from "react";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/modules/auth/session";
import { dictionary } from "./index";
import { LOCALE_COOKIE, toLocale, type Locale } from "./locale";

/** Language of this request: the account's for a logged-in user, the cookie's for a guest. */
export const getLocale = cache(async (): Promise<Locale> => {
  const user = await getCurrentUser();
  return toLocale(user ? user.locale : (await cookies()).get(LOCALE_COOKIE)?.value);
});

export async function getDict() {
  return dictionary(await getLocale());
}
