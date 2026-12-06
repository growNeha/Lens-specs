import { nextLanguage, uiStrings } from "./Languages";
import {
  buildFollowUpMessages,
  buildRecognitionMessages,
  buildTranslationMessages,
  catalogInfo,
  ChatMessage,
  parseRecognition,
  parseTranslation,
  resolveRecognition,
} from "./Prompts";
import { ArtifactInfo, CatalogArtifact, ChatTurn, LanguageCode } from "./Types";

/**
 * The guide's behaviour, independent of Lens Studio.
 *
 * The Lens component (MuseumGuideController) supplies the camera and the model
 * through `GuideDeps`, and renders `GuideView` whenever it changes. Tests supply
 * fakes instead.
 */

export interface GuideDeps {
  /** A JPEG of what the visitor sees, base64 without a data: prefix. */
  captureJpegBase64(): Promise<string>;
  /** Send chat messages to the model, return the reply text. */
  chat(messages: ChatMessage[]): Promise<string>;
}

export type GuideStatus = "idle" | "scanning" | "thinking" | "listening" | "showing" | "notRecognized" | "error";

export interface GuideView {
  status: GuideStatus;
  language: LanguageCode;
  /** Status line text in the visitor's language. */
  statusText: string;
  info: ArtifactInfo | null;
  /** Small print under the description, e.g. the AI notice. */
  notice: string;
  /** Latest follow-up question and answer, if any. */
  lastQuestion: string | null;
  lastAnswer: string | null;
  /** Whether Ask should be enabled. */
  canAsk: boolean;
  busy: boolean;
}

export interface GuideConfig {
  catalog: CatalogArtifact[];
  museumName: string;
  language?: LanguageCode;
  /** Languages the language button cycles through. */
  enabledLanguages?: LanguageCode[];
  log?: (message: string) => void;
}

export class GuideSession {
  private language: LanguageCode;
  private status: GuideStatus = "idle";
  private info: ArtifactInfo | null = null;
  /** The info as first recognised, in its original language, used for re-translation. */
  private baseInfo: ArtifactInfo | null = null;
  private artifact: CatalogArtifact | null = null;
  private history: ChatTurn[] = [];
  private lastQuestion: string | null = null;
  private lastAnswer: string | null = null;
  private busy = false;
  /** Bumped on every scan and language change so stale replies are dropped. */
  private generation = 0;
  private translationCache = new Map<string, ArtifactInfo>();
  private listeners: Array<(view: GuideView) => void> = [];

  constructor(private readonly deps: GuideDeps, private readonly config: GuideConfig) {
    this.language = config.language ?? "en";
  }

  onChange(listener: (view: GuideView) => void): void {
    this.listeners.push(listener);
    listener(this.view());
  }

  view(): GuideView {
    const ui = uiStrings(this.language);
    const statusText: Record<GuideStatus, string> = {
      idle: ui.hint,
      scanning: ui.scanning,
      thinking: ui.thinking,
      listening: ui.listening,
      showing: "",
      notRecognized: ui.notRecognized,
      error: ui.error,
    };
    let notice = "";
    if (this.info?.source === "ai") {
      notice = ui.aiNotice;
    } else if (this.info?.source === "catalog-translated") {
      notice = ui.translatedNotice;
    }
    return {
      status: this.status,
      language: this.language,
      statusText: statusText[this.status],
      info: this.info,
      notice,
      lastQuestion: this.lastQuestion,
      lastAnswer: this.lastAnswer,
      canAsk: this.info !== null && !this.busy,
      busy: this.busy,
    };
  }

  /** Visitor pinched Scan. */
  async scan(): Promise<void> {
    if (this.busy) {
      return;
    }
    const gen = ++this.generation;
    this.busy = true;
    this.setStatus("scanning");
    try {
      const image = await this.deps.captureJpegBase64();
      const reply = await this.deps.chat(
        buildRecognitionMessages(this.config.catalog, image, this.language, this.config.museumName),
      );
      if (gen !== this.generation) {
        return;
      }
      const result = parseRecognition(reply, this.config.catalog);
      this.log(`recognition: id=${result.catalogId} confidence=${result.confidence}`);
      const resolution = resolveRecognition(result, this.config.catalog, this.language);

      if (resolution.kind === "notRecognized") {
        this.clearArtifact();
        this.setStatus("notRecognized");
        return;
      }

      this.clearArtifact();
      if (resolution.kind === "info") {
        this.artifact = resolution.artifact;
        this.baseInfo = resolution.info;
        this.info = resolution.info;
      } else {
        this.artifact = resolution.artifact;
        this.baseInfo = catalogInfo(resolution.artifact, "en");
        this.info = await this.translate(this.baseInfo!, this.language, gen);
        if (gen !== this.generation) {
          return;
        }
      }
      this.setStatus("showing");
    } catch (e) {
      if (gen === this.generation) {
        this.log(`scan failed: ${e}`);
        this.setStatus("error");
      }
    } finally {
      if (gen === this.generation) {
        this.busy = false;
        this.emit();
      }
    }
  }

  /** Visitor pinched the language button. */
  async cycleLanguage(): Promise<void> {
    await this.setLanguage(nextLanguage(this.language, this.config.enabledLanguages));
  }

  async setLanguage(language: LanguageCode): Promise<void> {
    if (language === this.language) {
      return;
    }
    const gen = ++this.generation;
    this.language = language;
    // A question asked in the old language would now be shown in the wrong one.
    this.lastQuestion = null;
    this.lastAnswer = null;

    if (!this.baseInfo) {
      this.busy = false;
      if (this.status !== "notRecognized" && this.status !== "error") {
        this.status = "idle";
      }
      this.emit();
      return;
    }

    const curated = this.artifact ? catalogInfo(this.artifact, language) : null;
    if (curated) {
      this.info = curated;
      this.busy = false;
      this.setStatus("showing");
      return;
    }

    this.busy = true;
    this.setStatus("thinking");
    try {
      const translated = await this.translate(this.baseInfo, language, gen);
      if (gen !== this.generation) {
        return;
      }
      this.info = translated;
      this.setStatus("showing");
    } catch (e) {
      if (gen === this.generation) {
        this.log(`translation failed: ${e}`);
        this.setStatus("error");
      }
    } finally {
      if (gen === this.generation) {
        this.busy = false;
        this.emit();
      }
    }
  }

  /** Visitor started speaking a question. */
  beginListening(): boolean {
    if (!this.info || this.busy) {
      return false;
    }
    this.busy = true;
    this.setStatus("listening");
    return true;
  }

  /** Voice input ended without a usable question. */
  cancelListening(): void {
    if (this.status === "listening") {
      this.busy = false;
      this.setStatus(this.info ? "showing" : "idle");
    }
  }

  /** Visitor finished asking a question (from speech or text). */
  async ask(question: string): Promise<void> {
    const q = question.trim();
    if (!this.info || !q) {
      this.cancelListening();
      return;
    }
    const gen = this.generation;
    const info = this.info;
    this.busy = true;
    this.lastQuestion = q;
    this.lastAnswer = null;
    this.setStatus("thinking");
    try {
      const answer = (
        await this.deps.chat(buildFollowUpMessages(info, this.history, q, this.config.museumName))
      ).trim();
      if (gen !== this.generation) {
        return;
      }
      this.history.push({ role: "user", content: q }, { role: "assistant", content: answer });
      this.lastAnswer = answer;
      this.setStatus("showing");
    } catch (e) {
      if (gen === this.generation) {
        this.log(`follow-up failed: ${e}`);
        this.setStatus("error");
      }
    } finally {
      if (gen === this.generation) {
        this.busy = false;
        this.emit();
      }
    }
  }

  private async translate(base: ArtifactInfo, language: LanguageCode, gen: number): Promise<ArtifactInfo> {
    if (base.language === language) {
      return base;
    }
    const key = `${base.catalogId ?? base.text.title}:${language}`;
    const cached = this.translationCache.get(key);
    if (cached) {
      return cached;
    }
    const reply = await this.deps.chat(buildTranslationMessages(base.text, language));
    const info: ArtifactInfo = {
      ...base,
      text: parseTranslation(reply),
      language,
      source: base.source === "ai" ? "ai" : "catalog-translated",
    };
    if (gen === this.generation) {
      this.translationCache.set(key, info);
    }
    return info;
  }

  private clearArtifact(): void {
    this.info = null;
    this.baseInfo = null;
    this.artifact = null;
    this.history = [];
    this.lastQuestion = null;
    this.lastAnswer = null;
  }

  private setStatus(status: GuideStatus): void {
    this.status = status;
    this.emit();
  }

  private emit(): void {
    const v = this.view();
    for (const l of this.listeners) {
      l(v);
    }
  }

  private log(message: string): void {
    this.config.log?.(`[MuseumGuide] ${message}`);
  }
}
