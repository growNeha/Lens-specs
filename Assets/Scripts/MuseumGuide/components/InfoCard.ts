import { uiStrings, getLanguage } from "../core/Languages";
import { GuideView } from "../core/GuideSession";

/**
 * The floating panel: artifact text, status line and button labels.
 * Attach to the card's root SceneObject and wire the Text components.
 */
@component
export class InfoCard extends BaseScriptComponent {
  @input
  @hint("Artifact name")
  titleText: Text;

  @input
  @hint("Era · origin · gallery")
  metaText: Text;

  @input
  @hint("Description, or the latest answer to a question")
  bodyText: Text;

  @input
  @hint("Status line: scanning, listening, errors")
  statusText: Text;

  @input
  @hint("Small print: AI or translation notice")
  noticeText: Text;

  @input scanLabel: Text;
  @input askLabel: Text;
  @input languageLabel: Text;

  @input
  @hint("Ask button root, hidden until an artifact is shown")
  askButton: SceneObject;

  @input
  @hint("Seconds the card takes to glide to a new spot")
  moveDuration: number = 0.35;

  private targetPosition: vec3 | null = null;
  private targetRotation: quat | null = null;
  /** Live speech text, shown while the visitor is speaking. */
  private partialQuestion = "";

  onAwake(): void {
    this.createEvent("UpdateEvent").bind(() => this.glide());
  }

  render(view: GuideView): void {
    const ui = uiStrings(view.language);
    this.scanLabel.text = ui.scan;
    this.askLabel.text = ui.ask;
    this.languageLabel.text = getLanguage(view.language).nativeName;
    this.askButton.enabled = view.canAsk || view.status === "listening";

    if (view.status !== "listening") {
      this.partialQuestion = "";
    }

    const info = view.info;
    if (info) {
      this.titleText.text = info.text.title;
      this.metaText.text = [info.text.era, info.text.origin, info.gallery].filter((s) => !!s).join(" · ");
      if (view.lastQuestion) {
        this.bodyText.text = `“${view.lastQuestion}”\n\n${view.lastAnswer ?? ""}`;
      } else {
        this.bodyText.text = info.text.description;
      }
    } else {
      this.titleText.text = "";
      this.metaText.text = "";
      this.bodyText.text = "";
    }

    let status = view.statusText;
    if (view.status === "listening" && this.partialQuestion) {
      status = `${status}\n“${this.partialQuestion}”`;
    }
    this.statusText.text = status;
    this.noticeText.text = view.notice;
  }

  showPartialQuestion(text: string): void {
    this.partialQuestion = text;
    const current = this.statusText.text.split("\n")[0];
    this.statusText.text = text ? `${current}\n“${text}”` : current;
  }

  /** Move the card smoothly to a new pose. */
  moveTo(position: vec3, rotation: quat, instant: boolean = false): void {
    if (instant) {
      const t = this.getSceneObject().getTransform();
      t.setWorldPosition(position);
      t.setWorldRotation(rotation);
      this.targetPosition = null;
      this.targetRotation = null;
      return;
    }
    this.targetPosition = position;
    this.targetRotation = rotation;
  }

  private glide(): void {
    if (!this.targetPosition || !this.targetRotation) {
      return;
    }
    const t = this.getSceneObject().getTransform();
    const k = Math.min(1, getDeltaTime() / Math.max(0.01, this.moveDuration) * 3);
    const pos = vec3.lerp(t.getWorldPosition(), this.targetPosition, k);
    const rot = quat.slerp(t.getWorldRotation(), this.targetRotation, k);
    t.setWorldPosition(pos);
    t.setWorldRotation(rot);
    if (pos.distance(this.targetPosition) < 0.1) {
      t.setWorldPosition(this.targetPosition);
      t.setWorldRotation(this.targetRotation);
      this.targetPosition = null;
      this.targetRotation = null;
    }
  }
}
