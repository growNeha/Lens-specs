import { Interactable } from "SpectaclesInteractionKit.lspkg/Components/Interaction/Interactable/Interactable";
import { ARTIFACT_CATALOG, MUSEUM_NAME } from "../core/ArtifactCatalog";
import { GuideSession, GuideView } from "../core/GuideSession";
import { LanguageCode } from "../core/Types";
import { CameraCapture } from "../services/CameraCapture";
import { ModelClient } from "../services/ModelClient";
import { Placement, SurfacePlacer } from "../services/SurfacePlacer";
import { VoiceInput } from "../services/VoiceInput";
import { InfoCard } from "./InfoCard";

/**
 * Entry point of the Museum Guide Lens.
 *
 * Flow: the visitor looks at an artifact and pinches Scan → a camera frame goes
 * to the vision model → the card shows curated catalog text (or AI text if the
 * object isn't in the catalog) and glides next to the artifact. Ask records a
 * spoken question and shows the answer; the language button cycles languages.
 */
@component
export class MuseumGuideController extends BaseScriptComponent {
  @input
  @hint("The Camera object (Camera Object in the Specs template)")
  camera: SceneObject;

  @input
  @hint("InfoCard component on the floating card")
  card: InfoCard;

  @input
  @hint("Button with a SIK Interactable: scan what the visitor is looking at")
  scanButton: SceneObject;

  @input
  @hint("Button with a SIK Interactable: ask a spoken follow-up question")
  askButton: SceneObject;

  @input
  @hint("Button with a SIK Interactable: switch language")
  languageButton: SceneObject;

  @input
  @hint("Model used through the Remote Service Gateway")
  model: string = "gpt-4.1-mini";

  @input
  @hint("Starting language: en, es, fr, de, hi, ja or zh")
  startLanguage: string = "en";

  @input
  @hint("Comma-separated languages the language button cycles through")
  languages: string = "en,es,fr,de,hi,ja,zh";

  private session: GuideSession;
  private cameraCapture = new CameraCapture();
  private voice = new VoiceInput();
  private placer: SurfacePlacer;
  private pendingPlacement: Promise<Placement> | null = null;

  onAwake(): void {
    const model = new ModelClient(this.model);
    this.session = new GuideSession(
      {
        captureJpegBase64: () => this.cameraCapture.captureJpegBase64(),
        chat: (messages) => model.chat(messages),
      },
      {
        catalog: ARTIFACT_CATALOG,
        museumName: MUSEUM_NAME,
        language: this.startLanguage as LanguageCode,
        enabledLanguages: this.languages.split(",").map((s) => s.trim() as LanguageCode).filter((s) => !!s),
        log: (m) => print(m),
      },
    );

    // Camera and SIK components are only ready after OnStart.
    this.createEvent("OnStartEvent").bind(() => this.start());
  }

  private start(): void {
    this.cameraCapture.start();
    this.placer = new SurfacePlacer();

    this.onPinch(this.scanButton, () => this.scan());
    this.onPinch(this.askButton, () => this.ask());
    this.onPinch(this.languageButton, () => this.session.cycleLanguage());

    this.session.onChange((view) => this.render(view));
    this.placeCardInFront();
  }

  private render(view: GuideView): void {
    this.card.render(view);

    // A scan finished with a result: move the card beside the artifact.
    if (this.pendingPlacement && view.status !== "scanning") {
      const placement = this.pendingPlacement;
      this.pendingPlacement = null;
      if (view.status === "showing") {
        placement
          .then((p) => this.card.moveTo(p.position, p.rotation))
          .catch((e) => print(`[MuseumGuide] placement failed: ${e}`));
      }
    }
  }

  private scan(): void {
    if (this.session.view().busy) {
      return;
    }
    this.voice.stop();
    // Work out the card's spot now, while the visitor is still looking at the
    // artifact; the model's reply can take a few seconds.
    this.pendingPlacement = this.placer.place(this.camera.getTransform());
    this.session.scan();
  }

  private ask(): void {
    if (!this.session.beginListening()) {
      return;
    }
    this.voice.listen(
      (partial) => this.card.showPartialQuestion(partial),
      (question) => {
        if (question.trim()) {
          this.session.ask(question);
        } else {
          this.session.cancelListening();
        }
      },
      (code) => {
        print(`[MuseumGuide] speech error ${code}`);
        this.session.cancelListening();
      },
    );
  }

  private placeCardInFront(): void {
    this.placer
      .place(this.camera.getTransform())
      .then((p) => this.card.moveTo(p.position, p.rotation, true))
      .catch((e) => print(`[MuseumGuide] placement failed: ${e}`));
  }

  private onPinch(button: SceneObject, handler: () => void): void {
    const interactable = button.getComponent(Interactable.getTypeName()) as Interactable;
    if (!interactable) {
      print(`[MuseumGuide] ${button.name} needs an Interactable component`);
      return;
    }
    interactable.onTriggerEnd.add(() => handler());
  }
}
