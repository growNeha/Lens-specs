/**
 * Works out where to put the info card so it floats beside the artifact the
 * visitor is looking at.
 *
 * A World Query hit test from the centre of the view finds the surface the
 * visitor is looking at (the artifact or its case). The card goes a little
 * in front of and to the right of that point, turned to face the visitor.
 * With no hit, the card goes straight ahead at a comfortable reading distance.
 *
 * Units are Lens Studio world units (centimetres).
 */
export interface Placement {
  position: vec3;
  rotation: quat;
}

export interface PlacementOptions {
  /** How far the ray looks for a surface. */
  maxDistance: number;
  /** Card distance from the visitor is clamped to this range. */
  minCardDistance: number;
  maxCardDistance: number;
  /** Used when no surface is found. */
  defaultDistance: number;
  /** Sideways offset from the artifact, to the visitor's right. */
  sideOffset: number;
  /** How far towards the visitor the card sits in front of the surface. */
  towardViewer: number;
}

export const DEFAULT_PLACEMENT: PlacementOptions = {
  maxDistance: 600,
  minCardDistance: 55,
  maxCardDistance: 160,
  defaultDistance: 80,
  sideOffset: 30,
  towardViewer: 25,
};

export class SurfacePlacer {
  private hitTestSession: HitTestSession;

  constructor(private readonly options: PlacementOptions = DEFAULT_PLACEMENT) {
    const worldQueryModule = require("LensStudio:WorldQueryModule");
    const sessionOptions = HitTestSessionOptions.create();
    sessionOptions.filter = true;
    this.hitTestSession = worldQueryModule.createHitTestSessionWithOptions(sessionOptions);
  }

  /** Find a placement for the card, given the camera's transform. */
  place(camera: Transform): Promise<Placement> {
    const eye = camera.getWorldPosition();
    // Lens Studio cameras look down their local -Z axis, which is `back`.
    const forward = camera.back.normalize();
    const right = camera.right.normalize();
    const rayEnd = eye.add(forward.uniformScale(this.options.maxDistance));

    return new Promise((resolve) => {
      this.hitTestSession.hitTest(eye, rayEnd, (hit: WorldQueryHitTestResult | null) => {
        let distance = this.options.defaultDistance;
        let sideways = 0;
        if (hit) {
          distance = hit.position.distance(eye) - this.options.towardViewer;
          sideways = this.options.sideOffset;
        }
        distance = Math.min(this.options.maxCardDistance, Math.max(this.options.minCardDistance, distance));

        const position = eye.add(forward.uniformScale(distance)).add(right.uniformScale(sideways));
        resolve({ position, rotation: this.facing(position, eye) });
      });
    });
  }

  /** Rotation that turns the card's front (+Z) towards the visitor, kept upright. */
  private facing(cardPosition: vec3, eye: vec3): quat {
    const toViewer = eye.sub(cardPosition);
    const flat = new vec3(toViewer.x, 0, toViewer.z);
    const dir = flat.length > 0.001 ? flat.normalize() : vec3.forward();
    return quat.lookAt(dir, vec3.up());
  }
}
