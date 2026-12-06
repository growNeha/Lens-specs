import { LanguageCode } from "./Types";

export interface LanguageInfo {
  code: LanguageCode;
  /** English name, used in prompts to the model. */
  englishName: string;
  /** Native name, shown on the language button. */
  nativeName: string;
}

/**
 * Languages offered by the language button, in cycle order.
 *
 * Note: Specs fonts must contain the glyphs for a language. If you enable
 * Hindi, Japanese or Chinese, assign a font with those glyphs to the card's
 * Text components in Lens Studio.
 */
export const LANGUAGES: LanguageInfo[] = [
  { code: "en", englishName: "English", nativeName: "English" },
  { code: "es", englishName: "Spanish", nativeName: "Español" },
  { code: "fr", englishName: "French", nativeName: "Français" },
  { code: "de", englishName: "German", nativeName: "Deutsch" },
  { code: "hi", englishName: "Hindi", nativeName: "हिन्दी" },
  { code: "ja", englishName: "Japanese", nativeName: "日本語" },
  { code: "zh", englishName: "Chinese (Simplified)", nativeName: "简体中文" },
];

export function getLanguage(code: LanguageCode): LanguageInfo {
  const found = LANGUAGES.find((l) => l.code === code);
  if (!found) {
    throw new Error(`Unknown language: ${code}`);
  }
  return found;
}

/** The language after `code` in LANGUAGES, wrapping around. */
export function nextLanguage(code: LanguageCode, enabled: LanguageCode[] = LANGUAGES.map((l) => l.code)): LanguageCode {
  if (enabled.length === 0) {
    return code;
  }
  const i = enabled.indexOf(code);
  return enabled[(i + 1) % enabled.length];
}

/** Labels on the card's buttons and status line. */
export interface UiStrings {
  scan: string;
  ask: string;
  close: string;
  scanning: string;
  listening: string;
  thinking: string;
  notRecognized: string;
  aiNotice: string;
  translatedNotice: string;
  error: string;
  hint: string;
}

const UI: Record<LanguageCode, UiStrings> = {
  en: {
    scan: "Scan",
    ask: "Ask",
    close: "Close",
    scanning: "Looking at the artifact…",
    listening: "Listening… ask your question",
    thinking: "Thinking…",
    notRecognized: "I couldn't identify this object. Try moving closer and scanning again.",
    aiNotice: "AI-generated description. It may contain errors.",
    translatedNotice: "Machine-translated from the museum's text.",
    error: "Something went wrong. Please try again.",
    hint: "Look at an artifact and pinch Scan.",
  },
  es: {
    scan: "Escanear",
    ask: "Preguntar",
    close: "Cerrar",
    scanning: "Observando la pieza…",
    listening: "Escuchando… haz tu pregunta",
    thinking: "Pensando…",
    notRecognized: "No pude identificar este objeto. Acércate y vuelve a escanear.",
    aiNotice: "Descripción generada por IA. Puede contener errores.",
    translatedNotice: "Traducción automática del texto del museo.",
    error: "Algo salió mal. Inténtalo de nuevo.",
    hint: "Mira una pieza y pellizca Escanear.",
  },
  fr: {
    scan: "Scanner",
    ask: "Demander",
    close: "Fermer",
    scanning: "Analyse de l'objet…",
    listening: "J'écoute… posez votre question",
    thinking: "Réflexion…",
    notRecognized: "Je n'ai pas pu identifier cet objet. Rapprochez-vous et scannez à nouveau.",
    aiNotice: "Description générée par IA. Elle peut contenir des erreurs.",
    translatedNotice: "Traduction automatique du texte du musée.",
    error: "Une erreur s'est produite. Veuillez réessayer.",
    hint: "Regardez un objet et pincez Scanner.",
  },
  de: {
    scan: "Scannen",
    ask: "Fragen",
    close: "Schließen",
    scanning: "Objekt wird betrachtet…",
    listening: "Ich höre zu… stellen Sie Ihre Frage",
    thinking: "Denke nach…",
    notRecognized: "Ich konnte dieses Objekt nicht erkennen. Gehen Sie näher heran und scannen Sie erneut.",
    aiNotice: "KI-generierte Beschreibung. Sie kann Fehler enthalten.",
    translatedNotice: "Maschinell übersetzt aus dem Museumstext.",
    error: "Etwas ist schiefgelaufen. Bitte erneut versuchen.",
    hint: "Schauen Sie ein Objekt an und tippen Sie auf Scannen.",
  },
  hi: {
    scan: "स्कैन",
    ask: "पूछें",
    close: "बंद करें",
    scanning: "वस्तु को देखा जा रहा है…",
    listening: "सुन रहा हूँ… अपना प्रश्न पूछें",
    thinking: "सोच रहा हूँ…",
    notRecognized: "मैं इस वस्तु को पहचान नहीं सका। पास जाकर फिर से स्कैन करें।",
    aiNotice: "AI द्वारा लिखा गया विवरण। इसमें गलतियाँ हो सकती हैं।",
    translatedNotice: "संग्रहालय के पाठ का मशीनी अनुवाद।",
    error: "कुछ गलत हो गया। कृपया फिर से प्रयास करें।",
    hint: "किसी वस्तु को देखें और स्कैन दबाएँ।",
  },
  ja: {
    scan: "スキャン",
    ask: "質問",
    close: "閉じる",
    scanning: "展示物を確認中…",
    listening: "聞いています… 質問をどうぞ",
    thinking: "考え中…",
    notRecognized: "この展示物を特定できませんでした。近づいてもう一度スキャンしてください。",
    aiNotice: "AIが生成した説明です。誤りを含む場合があります。",
    translatedNotice: "博物館の解説を機械翻訳したものです。",
    error: "エラーが発生しました。もう一度お試しください。",
    hint: "展示物を見て、スキャンをピンチしてください。",
  },
  zh: {
    scan: "扫描",
    ask: "提问",
    close: "关闭",
    scanning: "正在识别展品…",
    listening: "正在聆听… 请提问",
    thinking: "思考中…",
    notRecognized: "无法识别此物品。请靠近后重新扫描。",
    aiNotice: "AI 生成的介绍，可能存在错误。",
    translatedNotice: "由博物馆文字机器翻译。",
    error: "出现问题，请重试。",
    hint: "看向展品并捏合“扫描”。",
  },
};

export function uiStrings(code: LanguageCode): UiStrings {
  return UI[code];
}
