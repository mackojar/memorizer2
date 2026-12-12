const languageLocales: Record<string, string> = {
  english: "en-US",
  "american english": "en-US",
  "british english": "en-GB",
  "mandarin chinese": "zh-CN",
  mandarin: "zh-CN",
  chinese: "zh-CN",
  hindi: "hi-IN",
  spanish: "es-ES",
  "latin american spanish": "es-MX",
  french: "fr-FR",
  arabic: "ar-SA",
  bengali: "bn-BD",
  portuguese: "pt-BR",
  russian: "ru-RU",
  urdu: "ur-PK",
  polish: "pl-PL",
  german: "de-DE",
  italian: "it-IT",
  japanese: "ja-JP",
  korean: "ko-KR",
  dutch: "nl-NL",
  turkish: "tr-TR",
  ukrainian: "uk-UA",
  swedish: "sv-SE",
  norwegian: "nb-NO",
  danish: "da-DK",
  finnish: "fi-FI",
  czech: "cs-CZ",
  slovak: "sk-SK",
  greek: "el-GR",
  hebrew: "he-IL",
  romanian: "ro-RO",
  hungarian: "hu-HU",
  thai: "th-TH",
  vietnamese: "vi-VN",
  indonesian: "id-ID",
  swahili: "sw-KE",
};

export function getSpeechLocale(language: string): string | null {
  const normalized = language
    .trim()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  const knownLocale = languageLocales[normalized];
  if (knownLocale) return knownLocale;

  const locale = language.trim();
  return /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(locale) ? locale : null;
}
