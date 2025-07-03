import type { Input } from "./Input";
import type { SceneContext } from "./SceneContext";
import { OrthographicCamera, Scene } from "three";

export abstract class GameObject {
  input: Input;
  scene: Scene;
  camera: OrthographicCamera;

  constructor(context: SceneContext) {
    this.input = context.input;
    this.scene = context.scene;
    this.camera = context.camera;
  }

  onStart() {}
  onUpdate() {}
}
