/**
 * Speech-to-text for follow-up questions, using the on-device ASR module.
 * The ASR module needs the microphone, which Specs asks the visitor to allow.
 */
export class VoiceInput {
  private asrModule: AsrModule = require("LensStudio:AsrModule");
  private active = false;

  /**
   * Listen for one question. `onPartial` receives live text for the card;
   * `onFinal` receives the finished question (empty if nothing was heard).
   */
  listen(onPartial: (text: string) => void, onFinal: (text: string) => void, onError: (code: string) => void): void {
    if (this.active) {
      return;
    }
    this.active = true;

    const options = AsrModule.AsrTranscriptionOptions.create();
    options.mode = AsrModule.AsrMode.HighAccuracy;
    // Stop after this much silence, so the visitor doesn't need a "done" button.
    options.silenceUntilTerminationMs = 1500;

    options.onTranscriptionUpdateEvent.add((event: AsrModule.TranscriptionUpdateEvent) => {
      if (!this.active) {
        return;
      }
      if (event.isFinal) {
        this.stop();
        onFinal(event.text);
      } else {
        onPartial(event.text);
      }
    });
    options.onTranscriptionErrorEvent.add((code: AsrModule.AsrStatusCode) => {
      this.stop();
      onError(String(code));
    });

    this.asrModule.startTranscribing(options);
  }

  stop(): void {
    if (!this.active) {
      return;
    }
    this.active = false;
    this.asrModule.stopTranscribing();
  }
}
