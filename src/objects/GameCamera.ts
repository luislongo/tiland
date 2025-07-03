import { OrthographicCamera, Vector3, WebGLRenderer } from "three";
import { OrbitControls } from "three/examples/jsm/Addons.js";

export class GameCamera extends OrthographicCamera {
  constructor(
    canvas: HTMLCanvasElement,
    renderer: WebGLRenderer,
    pos: {
      x: number;
      z: number;
    } = { x: 0, z: 0 }
  ) {
    super(
      pos.x - canvas.width / 2 / 10,
      pos.x + canvas.width / 2 / 10,
      pos.z - canvas.height / 2 / 10,
      pos.z + canvas.height / 2 / 10,
      0.1,
      1000
    );

    this.position.set(0, 10, 0); // Set the camera position
    this.lookAt(new Vector3(0, 0, 0)); // Look at

    this.updateProjectionMatrix();
    //Top down view controller
    const controls = new OrbitControls(this, canvas);
    controls.enableDamping = true; // an animation loop is required when either damping or auto-rotation are enabled
    controls.dampingFactor = 0.25;
    controls.screenSpacePanning = false; // panning in screen space
    controls.maxPolarAngle = Math.PI / 2; // Limit vertical rotation to prevent flipping
    controls.minDistance = 5; // Minimum zoom distance
    controls.enableRotate = false;

    window.addEventListener("resize", () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;

      renderer.setSize(width, height);

      this.left = this.position.x - width / 2;
      this.right = this.position.x + width / 2;
      this.top = this.position.z + height / 2;
      this.bottom = this.position.z - height / 2;

      this.updateProjectionMatrix();
    });
  }
}
