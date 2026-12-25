// Locale types and constants
export {
  SUPPORTED_LOCALES,
  DEFAULT_LOCALE,
  LOCALE_LABELS,
  isValidLocale,
  parseLocale,
  type Locale,
} from "./locales"

// Messages
export {
  messages,
  getMessages,
  type Messages,
  type MessageKey,
} from "./messages"

// Translator
export {
  createTranslator,
  translate,
  type TranslationValues,
} from "./translator"
export { isMessageKey, translateMaybeMessageKey } from "./message-key"

// React Provider and hooks
export { LocaleProvider, useLocale, useTranslations, useI18n } from "./provider"

// Locale resolution
export { resolveLocale } from "./resolve"

// Error code to locale key resolution
export { resolveErrorKey } from "./error-messages"
