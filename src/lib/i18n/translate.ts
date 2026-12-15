import type { Locale } from "./config";
import type { Messages } from "./translate-core";
import en from "./messages/en";
import ar from "./messages/ar";

export { makeT, type Messages, type TFunction, type Vars } from "./translate-core";

const ALL: Record<Locale, Messages> = { fr: {}, en, ar };

export function messagesFor(locale: Locale): Messages {
  return ALL[locale];
}
