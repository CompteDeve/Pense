import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, INTL_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from "./config";
import { makeT, messagesFor } from "./translate";

export async function getLocale(): Promise<Locale> {
  try {
    const v = (await cookies()).get(LOCALE_COOKIE)?.value;
    return isLocale(v) ? v : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

export async function getT() {
  const locale = await getLocale();
  return makeT(messagesFor(locale));
}

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: makeT(messagesFor(locale)), intl: INTL_LOCALE[locale] };
}
