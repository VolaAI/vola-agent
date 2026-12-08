// Translations: eight languages registered with nsh's runtime dictionary, the
// language list the settings offer, and `tr`, the app's wrapper around `t`.
//
// Every language file provides all of the English file's keys, so a missing
// translation is a type error.

import { addTranslations, setLocale, t } from "nsh/i18n";

import { de } from "./de";
import { en, type TranslationKey } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { ja } from "./ja";
import { ko } from "./ko";
import { ru } from "./ru";
import { zhCN } from "./zh-CN";

export type { TranslationKey };

addTranslations({
  en,
  "zh-CN": zhCN,
  ja,
  ko,
  fr,
  de,
  es,
  ru,
});

export type LanguageCode = "en" | "zh-CN" | "ja" | "ko" | "fr" | "de" | "es" | "ru";

export type LocaleChoice = "system" | LanguageCode;

export interface LanguageOption {
  code: LanguageCode;
  /** Its own name, so it reads the same in every interface language. */
  label: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: "en", label: "English" },
  { code: "zh-CN", label: "简体中文" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "es", label: "Español" },
  { code: "ru", label: "Русский" },
];

export function isLanguageCode(value: unknown): value is LanguageCode {
  return LANGUAGES.some((language) => language.code === value);
}

export function isLocaleChoice(value: unknown): value is LocaleChoice {
  return value === "system" || isLanguageCode(value);
}

export function languageLabel(choice: LocaleChoice): string {
  if (choice === "system") return "System";
  const language = LANGUAGES.find((entry) => entry.code === choice);
  return language ? language.label : choice;
}

/** Shows the app in `choice`, or in the system's language for `system`. */
export function applyLocale(choice: LocaleChoice) {
  setLocale(choice === "system" ? null : choice);
}

export function tr(key: TranslationKey, params?: Record<string, unknown>): string {
  return params ? t(key, params) : t(key);
}
