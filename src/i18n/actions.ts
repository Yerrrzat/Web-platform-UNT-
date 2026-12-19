"use server";

import { getCurrentUser } from "@/modules/auth/session";
import { setLocale } from "@/modules/auth/service";
import { rememberLocale } from "./remember";
import { isLocale } from "./locale";

/** The KZ / RU / EN switcher. The new cookie makes Next.js render the open page again in the new language. */
export async function setLocaleAction(form: FormData) {
  const locale = form.get("locale");
  if (!isLocale(locale)) return;
  const user = await getCurrentUser();
  if (user) await setLocale(user.id, locale);
  await rememberLocale(locale);
}
