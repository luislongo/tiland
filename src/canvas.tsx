import * as Three from "three";
import { GameCamera } from "./objects/GameCamera";
import { MapEditor } from "./objects/MapEditor";
import { Input } from "./objects/Input";

export const createCanvas = () => {
  const canvas = document.createElement("canvas");
  canvas.width = document.body.clientWidth || 800; // Default width if body width is not available
  canvas.height = document.body.clientHeight || 600; // Default height if body height is not available

  document.body.appendChild(canvas);

  const renderer = new Three.WebGLRenderer({ canvas });
  renderer.setSize(canvas.width, canvas.height);
  const scene = new Three.Scene();
  const camera = new GameCamera(canvas, renderer);

  const input = new Input();

  const mapEditor = new MapEditor({
    input,
    scene,
    camera,
  });

  mapEditor.onStart();

  scene.add(new Three.AxesHelper(5));
  setInterval(() => {
    mapEditor.onUpdate();

    renderer.render(scene, camera);
  }, 1000 / 60);
};

export const removeCanvas = () => {
  const canvas = document.querySelector("canvas");
  if (canvas) {
    canvas.remove();
  }
};
