/**
 * Grabs a JPEG of the Specs colour camera, base64 encoded.
 *
 * Camera frames can only be sent off-device through the Remote Service Gateway
 * (see ModelClient). Using CameraModule together with a plain InternetModule
 * fetch requires Experimental APIs and cannot be published.
 *
 * `start()` must be called from OnStartEvent or later, not from onAwake.
 */
export class CameraCapture {
  private cameraModule: CameraModule = require("LensStudio:CameraModule");
  private cameraTexture: Texture | null = null;
  private hasFrame = false;

  start(): void {
    if (this.cameraTexture) {
      return;
    }
    const request = CameraModule.createCameraRequest();
    request.cameraId = CameraModule.CameraId.Default_Color;
    this.cameraTexture = this.cameraModule.requestCamera(request);
    const provider = this.cameraTexture.control as CameraTextureProvider;
    provider.onNewFrame.add(() => {
      this.hasFrame = true;
    });
  }

  captureJpegBase64(): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!this.cameraTexture || !this.hasFrame) {
        reject(new Error("Camera has no frame yet"));
        return;
      }
      Base64.encodeTextureAsync(
        this.cameraTexture,
        (encoded: string) => resolve(encoded),
        () => reject(new Error("Could not encode camera frame")),
        CompressionQuality.LowQuality,
        EncodingType.Jpg,
      );
    });
  }
}
