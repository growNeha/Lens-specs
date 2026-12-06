import { getLanguage } from "./Languages";
import {
  ArtifactInfo,
  ArtifactText,
  CatalogArtifact,
  ChatTurn,
  LanguageCode,
  RecognitionResult,
} from "./Types";

/**
 * Prompt building and response parsing for the vision/chat model.
 *
 * Messages use the OpenAI chat-completions shape, which is what the
 * Remote Service Gateway's OpenAI client accepts.
 */

export type MessageContent =
  | string
  | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: MessageContent;
}

/** Below this, a catalog match is treated as "no match". */
export const MIN_MATCH_CONFIDENCE = 0.6;

/** Below this, the object is treated as "not recognized". */
export const MIN_RECOGNITION_CONFIDENCE = 0.35;

/** Most follow-up turns kept in the conversation sent to the model. */
export const MAX_HISTORY_TURNS = 6;

const ARTIFACT_TEXT_SHAPE = `{"title": string, "era": string, "origin": string, "description": string}`;

// ---------------------------------------------------------------------------
// Recognition
// ---------------------------------------------------------------------------

export function buildRecognitionMessages(
  catalog: CatalogArtifact[],
  imageBase64Jpeg: string,
  language: LanguageCode,
  museumName: string,
): ChatMessage[] {
  const lang = getLanguage(language).englishName;
  const catalogLines = catalog
    .map((a) => `- id: ${a.id} | ${a.en.title} | looks like: ${a.visualHints}`)
    .join("\n");

  const system = [
    `You are a museum guide inside AR glasses at the ${museumName}.`,
    `You receive one photo from the visitor's point of view. Identify the single museum artifact nearest the centre of the photo.`,
    ``,
    `Curated catalog:`,
    catalogLines,
    ``,
    `Rules:`,
    `1. If the artifact clearly matches a catalog entry, set "catalogId" to that id and "ai" to null.`,
    `2. Otherwise set "catalogId" to null and fill "ai" with a short, factual description in ${lang}.`,
    `   Say what kind of object it is, its likely period and culture, and one interesting fact. Do not invent`,
    `   specific names, dates or provenance you cannot see; use "likely" or "probably" when unsure. Maximum 80 words.`,
    `3. If there is no artifact in view, or the photo is too blurry, set "catalogId" to null, "ai" to null and "confidence" to 0.`,
    `4. "confidence" is a number from 0 to 1.`,
    ``,
    `Reply with JSON only, no markdown:`,
    `{"catalogId": string | null, "confidence": number, "ai": ${ARTIFACT_TEXT_SHAPE} | null}`,
  ].join("\n");

  return [
    { role: "system", content: system },
    {
      role: "user",
      content: [
        { type: "text", text: "What artifact am I looking at?" },
        { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageBase64Jpeg}` } },
      ],
    },
  ];
}

/**
 * Pull the first JSON object out of a model reply. Models sometimes wrap JSON
 * in ```json fences or add a sentence before it.
 */
export function extractJsonObject(reply: string): unknown {
  const start = reply.indexOf("{");
  if (start < 0) {
    throw new Error("No JSON object in model reply");
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < reply.length; i++) {
    const ch = reply[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return JSON.parse(reply.slice(start, i + 1));
      }
    }
  }
  throw new Error("Unterminated JSON object in model reply");
}

function asString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export function parseArtifactText(v: unknown): ArtifactText | null {
  if (!v || typeof v !== "object") {
    return null;
  }
  const o = v as Record<string, unknown>;
  const text: ArtifactText = {
    title: asString(o.title),
    era: asString(o.era),
    origin: asString(o.origin),
    description: asString(o.description),
  };
  return text.title || text.description ? text : null;
}

export function parseRecognition(reply: string, catalog: CatalogArtifact[]): RecognitionResult {
  const obj = extractJsonObject(reply) as Record<string, unknown>;
  const rawConfidence = typeof obj.confidence === "number" ? obj.confidence : Number(obj.confidence);
  const confidence = Number.isFinite(rawConfidence) ? Math.min(1, Math.max(0, rawConfidence)) : 0;

  const rawId = typeof obj.catalogId === "string" ? obj.catalogId.trim() : null;
  // Ignore ids the model made up.
  const catalogId = rawId && catalog.some((a) => a.id === rawId) ? rawId : null;

  return { catalogId, confidence, ai: parseArtifactText(obj.ai) };
}

// ---------------------------------------------------------------------------
// Deciding what to show
// ---------------------------------------------------------------------------

export type Resolution =
  | { kind: "info"; info: ArtifactInfo; artifact: CatalogArtifact | null }
  /** Catalog match, but the visitor's language has no curated text yet. */
  | { kind: "needsTranslation"; artifact: CatalogArtifact; language: LanguageCode }
  | { kind: "notRecognized" };

/** Info for a catalog artifact in a language, if curated text exists for it. */
export function catalogInfo(artifact: CatalogArtifact, language: LanguageCode): ArtifactInfo | null {
  const text = language === "en" ? artifact.en : artifact.translations?.[language];
  if (!text) {
    return null;
  }
  return { catalogId: artifact.id, gallery: artifact.gallery, text, source: "catalog", language };
}

export function resolveRecognition(
  result: RecognitionResult,
  catalog: CatalogArtifact[],
  language: LanguageCode,
): Resolution {
  const artifact = result.catalogId ? catalog.find((a) => a.id === result.catalogId) ?? null : null;

  if (artifact && result.confidence >= MIN_MATCH_CONFIDENCE) {
    const info = catalogInfo(artifact, language);
    return info ? { kind: "info", info, artifact } : { kind: "needsTranslation", artifact, language };
  }

  if (result.ai && result.confidence >= MIN_RECOGNITION_CONFIDENCE) {
    return {
      kind: "info",
      artifact: null,
      info: { catalogId: null, gallery: null, text: result.ai, source: "ai", language },
    };
  }

  return { kind: "notRecognized" };
}

// ---------------------------------------------------------------------------
// Translation of curated text
// ---------------------------------------------------------------------------

export function buildTranslationMessages(text: ArtifactText, language: LanguageCode): ChatMessage[] {
  const lang = getLanguage(language).englishName;
  return [
    {
      role: "system",
      content:
        `Translate this museum label text into ${lang}. Keep names, dates and facts exactly; do not add information. ` +
        `Reply with JSON only, no markdown, in this shape: ${ARTIFACT_TEXT_SHAPE}`,
    },
    { role: "user", content: JSON.stringify(text) },
  ];
}

export function parseTranslation(reply: string): ArtifactText {
  const text = parseArtifactText(extractJsonObject(reply));
  if (!text) {
    throw new Error("Translation reply had no text");
  }
  return text;
}

// ---------------------------------------------------------------------------
// Follow-up questions
// ---------------------------------------------------------------------------

export function buildFollowUpMessages(
  info: ArtifactInfo,
  history: ChatTurn[],
  question: string,
  museumName: string,
): ChatMessage[] {
  const lang = getLanguage(info.language).englishName;
  const sourceNote =
    info.source === "ai"
      ? "This description was written by AI from a photo and may be wrong; say so if the visitor asks for certainty."
      : "This is the museum's own curated label text; treat it as reliable.";

  const system = [
    `You are a friendly museum guide in AR glasses at the ${museumName}. The visitor is looking at this artifact:`,
    `Title: ${info.text.title}`,
    `Era: ${info.text.era}`,
    `Origin: ${info.text.origin}`,
    info.gallery ? `Location: ${info.gallery}` : null,
    `Label: ${info.text.description}`,
    sourceNote,
    ``,
    `Answer the visitor's question in ${lang}, in at most 60 words, because the answer is shown on a small floating card.`,
    `Use general historical knowledge where helpful, but do not invent facts about this specific object (such as`,
    `who owned it or when the museum acquired it). If you do not know, say so and suggest asking museum staff.`,
    `Plain text only, no markdown.`,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const recent = history.slice(-MAX_HISTORY_TURNS);
  return [
    { role: "system", content: system },
    ...recent.map((t) => ({ role: t.role, content: t.content } as ChatMessage)),
    { role: "user", content: question },
  ];
}
