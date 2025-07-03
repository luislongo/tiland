import type { Input } from "./Input";
import * as Three from "three";

export type SceneContext = {
  input: Input;
  scene: Three.Scene;
  camera: Three.OrthographicCamera;
};
