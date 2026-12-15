"use client";

import { createContext, useContext, useMemo } from "react";
import { Direction } from "radix-ui";
import { INTL_LOCALE, dirFor, type Locale } from "./config";
import { makeT, type Messages, type TFunction } from "./translate-core";

type Ctx = { locale: Locale; t: TFunction; intl: string };
const I18nContext = createContext<Ctx>({ locale: "fr", t: makeT({}), intl: "fr-FR" });

export function I18nProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, t: makeT(messages), intl: INTL_LOCALE[locale] }), [locale, messages]);
  return (
    <I18nContext.Provider value={value}>
      <Direction.Provider dir={dirFor(locale)}>{children}</Direction.Provider>
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}

export function useT() {
  return useContext(I18nContext).t;
}
