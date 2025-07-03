import { Vector2 } from "three";
import { Keys } from "./Keys";

export class Input {
  private keyState: { [P in Keys]?: boolean } = {};
  private mousePos: Vector2 = new Vector2(0, 0);

  public constructor() {
    window.addEventListener("mousemove", (event) => {
      this.mousePos.x = (event.clientX / window.innerWidth) * 2 - 1;
      this.mousePos.y = -(event.clientY / window.innerHeight) * 2 + 1;
    });

    window.addEventListener("keydown", (event) => {
      this.keyState[event.key as Keys] = true;
    });

    window.addEventListener("keyup", (event) => {
      this.keyState[event.key as Keys] = false;
    });

    window.addEventListener("mousedown", (event) => {
      const key = event.button === 0 ? Keys.MouseLeft : Keys.MouseRight;
      this.keyState[key] = true;
    });

    window.addEventListener("mouseup", (event) => {
      const key = event.button === 0 ? Keys.MouseLeft : Keys.MouseRight;
      this.keyState[key] = false;
    });
  }

  public isKeyPressed(key: Keys): boolean {
    return !!this.keyState[key];
  }

  public mouse(): Vector2 {
    return this.mousePos;
  }
}
