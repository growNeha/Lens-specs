/**
 * Shared data types for the Museum Guide Lens.
 *
 * Everything in `core/` is plain TypeScript with no Lens Studio globals, so it
 * can be unit-tested in Node (see /tests) and reused by the Lens components.
 */

/** Language codes the guide can display. */
export type LanguageCode = "en" | "es" | "fr" | "de" | "hi" | "ja" | "zh";

/** The text a visitor sees on the info card, in one language. */
export interface ArtifactText {
  title: string;
  era: string;
  origin: string;
  description: string;
}

/** One curated entry in the museum's catalog. */
export interface CatalogArtifact {
  /** Stable id, e.g. "egy-001". Returned by the vision model on a match. */
  id: string;
  /** Gallery or room, shown on the card. */
  gallery: string;
  /**
   * What the object looks like. Sent to the vision model so it can match a
   * camera frame to this entry. Keep it short and visual.
   */
  visualHints: string;
  /** English text (required). */
  en: ArtifactText;
  /** Optional curated translations. Missing languages are AI-translated. */
  translations?: Partial<Record<LanguageCode, ArtifactText>>;
}

/** What the vision model returns after looking at a camera frame. */
export interface RecognitionResult {
  /** Catalog id if the object matches a curated entry, otherwise null. */
  catalogId: string | null;
  /** 0..1, how sure the model is. */
  confidence: number;
  /** Model-written text, used when there is no catalog match. */
  ai: ArtifactText | null;
}

/** Where the text on the card came from, shown to the visitor. */
export type InfoSource = "catalog" | "catalog-translated" | "ai";

/** Everything the info card needs to render. */
export interface ArtifactInfo {
  catalogId: string | null;
  gallery: string | null;
  text: ArtifactText;
  source: InfoSource;
  language: LanguageCode;
}

/** One message in a follow-up conversation. */
export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}
