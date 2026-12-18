export const JSON_TRANSLATION_KEY = 'vitessceJsonTranslation';

declare global {
  interface Window {
    [JSON_TRANSLATION_KEY]?: string;
  }
}
