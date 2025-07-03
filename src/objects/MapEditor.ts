import { GameObject } from "./GameObject";
import { Keys } from "./Keys";
import type { SceneContext } from "./SceneContext";
import * as Three from "three";
import terrain from "../assets/terrain3.png"; // Assuming you have a terrain texture

const testSheet = () => {
  const data: Record<string, boolean> = {};

  for (let n = 0; n < 256; n++) {
    const tileX = (n % 16) * 4 + 1; // Each tile is 4x4, so we multiply by 4 and add 1 for offset
    const tileY = Math.floor(n / 16) * 4 + 1; // Each tile is 4x4, so we multiply by 4 and add 1 for offset

    const string = n.toString(2).padStart(8, "0"); // Convert to binary string with 8 bits
    data[`${tileX},${tileY}`] = true;
    data[`${tileX + 1},${tileY - 1}`] = string[7] === "1";
    data[`${tileX},${tileY - 1}`] = string[6] === "1";
    data[`${tileX - 1},${tileY - 1}`] = string[5] === "1";
    data[`${tileX + 1},${tileY}`] = string[4] === "1";
    data[`${tileX - 1},${tileY}`] = string[3] === "1";
    data[`${tileX + 1},${tileY + 1}`] = string[2] === "1";
    data[`${tileX},${tileY + 1}`] = string[1] === "1";
    data[`${tileX - 1},${tileY + 1}`] = string[0] === "1";
  }

  return data;
};

const remaining = new Set();

export class MapEditor extends GameObject {
  private brush: Three.Mesh;
  private terrain: {
    data: Record<string, boolean>;
    geometry: Three.BufferGeometry;
    material: Three.MeshBasicMaterial;
    mesh: Three.Mesh;
  };
  private grid: Three.GridHelper;

  constructor(context: SceneContext) {
    super(context);

    const squareGeometry = new Three.BufferGeometry();
    squareGeometry.setAttribute(
      "position",
      new Three.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1], 3)
    );
    squareGeometry.setIndex([0, 2, 1, 0, 2, 3]);
    const squareMaterial = new Three.MeshBasicMaterial({
      color: 0x00ff00,
      side: Three.DoubleSide,
    });

    const squareMesh = new Three.Mesh(squareGeometry, squareMaterial);
    squareMesh.position.set(0, 0, 0);
    this.brush = squareMesh;

    const terrainData: Record<string, boolean> = testSheet();
    const terrainGeometry = new Three.BufferGeometry();

    const terrainTexture = new Three.TextureLoader().load(terrain);
    //Remove magFilter minFilter
    terrainTexture.magFilter = Three.NearestFilter;
    terrainTexture.minFilter = Three.LinearFilter;

    const terrainMaterial = new Three.MeshBasicMaterial({
      map: terrainTexture,
      transparent: true,
      side: Three.DoubleSide,
      color: 0xffffffff,
    });
    const terrainMesh = new Three.Mesh(terrainGeometry, terrainMaterial);

    this.terrain = {
      data: terrainData,
      geometry: terrainGeometry,
      material: terrainMaterial,
      mesh: terrainMesh,
    };

    terrainMesh.position.set(0, -0.01, 0); // Slightly below the camera to avoid z-fighting

    this.grid = new Three.GridHelper(100, 100);
    this.grid.position.set(0, 0, 0);
    this.grid.position.y = -0.1; // Slightly below the camera to avoid z-fighting
    this.grid.material.color.set(0x44444444);
  }

  onStart() {
    this.scene.add(this.brush);
    this.scene.add(this.terrain.mesh);
    this.scene.add(this.grid);

    this.updateTerrain();
  }

  onUpdate() {
    const raycaster = new Three.Raycaster();
    raycaster.setFromCamera(this.input.mouse(), this.camera);

    const scenePoint = new Three.Vector3();
    raycaster.ray.intersectPlane(
      new Three.Plane(new Three.Vector3(0, 1, 0), 0),
      scenePoint
    );
    scenePoint.x = Math.floor(scenePoint.x);
    scenePoint.z = Math.floor(scenePoint.z);

    this.brush.position.set(scenePoint.x, 0, scenePoint.z);

    if (
      this.input.isKeyPressed(Keys.MouseLeft) &&
      !this.terrain.data[`${scenePoint.x},${scenePoint.z}`]
    ) {
      // Add terrain data

      this.terrain.data[`${scenePoint.x},${scenePoint.z}`] = true;
      this.updateTerrain();
    }

    if (
      this.input.isKeyPressed(Keys.MouseRight) &&
      this.terrain.data[`${scenePoint.x},${scenePoint.z}`]
    ) {
      delete this.terrain.data[`${scenePoint.x},${scenePoint.z}`];
      this.updateTerrain();
    }

    if (this.input.isKeyPressed(Keys.R)) {
      this.terrain.data = {};
      this.updateTerrain();
    }
  }

  updateTerrain() {
    const positions: number[] = [];
    const uvs: number[] = [];

    Object.keys(this.terrain.data).forEach((key) => {
      if (
        this.terrain.data[key] === undefined ||
        this.terrain.data[key] === false
      )
        return;
      const [x, z] = key.split(",").map(Number);
      const north = this.terrain.data[`${x},${z + 1}`];
      const east = this.terrain.data[`${x + 1},${z}`];
      const south = this.terrain.data[`${x},${z - 1}`];
      const west = this.terrain.data[`${x - 1},${z}`];
      const northEast = this.terrain.data[`${x + 1},${z + 1}`];
      const southEast = this.terrain.data[`${x + 1},${z - 1}`];
      const southWest = this.terrain.data[`${x - 1},${z - 1}`];
      const northWest = this.terrain.data[`${x - 1},${z + 1}`];

      const { tilePositions, tileUvs } = this.parse({
        x,
        z,
        north,
        east,
        south,
        west,
        northEast,
        southEast,
        southWest,
        northWest,
      });

      positions.push(...tilePositions);
      uvs.push(...tileUvs);
    });

    console.log(remaining);

    this.terrain.geometry.setAttribute(
      "position",
      new Three.Float32BufferAttribute(positions, 3)
    );
    this.terrain.geometry.setAttribute(
      "uv",
      new Three.Float32BufferAttribute(uvs, 2)
    );

    this.terrain.geometry.computeVertexNormals();
    this.terrain.geometry.computeBoundingSphere();
    this.terrain.geometry.computeBoundingBox();
    this.terrain.geometry.attributes.position.needsUpdate = true;
    this.terrain.geometry.attributes.normal.needsUpdate = true;
  }

  parse({
    x,
    z,
    north,
    east,
    south,
    west,
    northEast,
    southEast,
    southWest,
    northWest,
  }: {
    x: number;
    z: number;
    north: boolean;
    east: boolean;
    south: boolean;
    west: boolean;
    northEast: boolean;
    southEast: boolean;
    southWest: boolean;
    northWest: boolean;
  }) {
    const toBinV = (value: boolean) => (value === true ? 1 : 0);
    const toBin = `${toBinV(northWest)}${toBinV(north)}${toBinV(
      northEast
    )}${toBinV(west)}${toBinV(east)}${toBinV(southWest)}${toBinV(
      south
    )}${toBinV(southEast)}`;

    const match = (matchString: string, value: string) => {
      return !matchString.split("").some((char, index) => {
        if (char === "*") {
          return false;
        }

        if (char !== value[index]) {
          return true; // Mismatch found
        }
      });
    };

    const uvsFromTCoords = (tileX: number, tileY: number) => {
      return [
        tileX / 3,
        tileY / 4,
        (tileX + 1) / 3,
        tileY / 4,
        (tileX + 1) / 3,
        (tileY + 1) / 4,
        tileX / 3,
        tileY / 4,
        (tileX + 1) / 3,
        (tileY + 1) / 4,
        tileX / 3,
        (tileY + 1) / 4,
      ];
    };

    const posFromCoords = (x: number, z: number) => {
      return [
        x,
        0,
        z,
        x + 1,
        0,
        z,
        x + 1,
        0,
        z + 1,
        x,
        0,
        z,
        x + 1,
        0,
        z + 1,
        x,
        0,
        z + 1,
      ];
    };

    if (match("*1101*0*", toBin)) {
      return {
        tilePositions: posFromCoords(x, z),
        tileUvs: uvsFromTCoords(0, 0),
      };
    }

    if (match("11111*0*", toBin)) {
      return {
        tilePositions: posFromCoords(x, z),
        tileUvs: uvsFromTCoords(1, 0),
      };
    }

    if (match("11*10*0*", toBin)) {
      return {
        tilePositions: posFromCoords(x, z),
        tileUvs: uvsFromTCoords(2, 0),
      };
    }

    if (match("*1101*11", toBin)) {
      return {
        tilePositions: posFromCoords(x, z),
        tileUvs: uvsFromTCoords(0, 1),
      };
    }

    if (match("11111111", toBin)) {
      return {
        tilePositions: posFromCoords(x, z),
        tileUvs: uvsFromTCoords(1, 1),
      };
    }

    if (match("11*1011*", toBin)) {
      return {
        tilePositions: posFromCoords(x, z),
        tileUvs: uvsFromTCoords(2, 1),
      };
    }

    if (match("*0*01*11", toBin)) {
      return {
        tilePositions: posFromCoords(x, z),
        tileUvs: uvsFromTCoords(0, 2),
      };
    }

    if (match("*0*11111", toBin)) {
      return {
        tilePositions: posFromCoords(x, z),
        tileUvs: uvsFromTCoords(1, 2),
      };
    }

    if (match("*0*1011*", toBin)) {
      return {
        tilePositions: posFromCoords(x, z),
        tileUvs: uvsFromTCoords(2, 2),
      };
    }

    if (match("*0*00*0*", toBin)) {
      return {
        tilePositions: posFromCoords(x, z),
        tileUvs: uvsFromTCoords(0, 3),
      };
    }

    ///////////////////////////////////////////////
    // Subtiles

    const subPosFromCoords = (x: number, z: number) => {
      return [
        ...[
          x,
          0,
          z,
          x + 0.5,
          0,
          z,
          x + 0.5,
          0,
          z + 0.5,
          x,
          0,
          z,
          x + 0.5,
          0,
          z + 0.5,
          x,
          0,
          z + 0.5,
        ],
        ...[
          x + 0.5,
          0,
          z,
          x + 1,
          0,
          z,
          x + 1,
          0,
          z + 0.5,
          x + 0.5,
          0,
          z,
          x + 1,
          0,
          z + 0.5,
          x + 0.5,
          0,
          z + 0.5,
        ],
        ...[
          x,
          0,
          z + 0.5,
          x + 0.5,
          0,
          z + 0.5,
          x + 0.5,
          0,
          z + 1,
          x,
          0,
          z + 0.5,
          x + 0.5,
          0,
          z + 1,
          x,
          0,
          z + 1,
        ],
        ...[
          x + 0.5,
          0,
          z + 0.5,
          x + 1,
          0,
          z + 0.5,
          x + 1,
          0,
          z + 1,
          x + 0.5,
          0,
          z + 0.5,
          x + 1,
          0,
          z + 1,
          x + 0.5,
          0,
          z + 1,
        ],
      ];
    };

    const subUvsFromTCoords = ({
      bottomLeftTile,
      bottomRightTile,
      topLeftTile,
      topRightTile,
    }: {
      bottomLeftTile: {
        x: number;
        y: number;
      };
      bottomRightTile: {
        x: number;
        y: number;
      };
      topLeftTile: {
        x: number;
        y: number;
      };
      topRightTile: {
        x: number;
        y: number;
      };
    }) => {
      const subTileUvs = (tileX: number, tileY: number) => {
        return [
          tileX / 6,
          tileY / 8,
          (tileX + 1) / 6,
          tileY / 8,
          (tileX + 1) / 6,
          (tileY + 1) / 8,
          tileX / 6,
          tileY / 8,
          (tileX + 1) / 6,
          (tileY + 1) / 8,
          tileX / 6,
          (tileY + 1) / 8,
        ];
      };

      return [
        ...subTileUvs(bottomLeftTile.x, bottomLeftTile.y),
        ...subTileUvs(bottomRightTile.x, bottomRightTile.y),
        ...subTileUvs(topLeftTile.x, topLeftTile.y),
        ...subTileUvs(topRightTile.x, topRightTile.y),
      ];
    };

    if (match("*0*00*1*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 0, y: 2 },
          bottomRightTile: { x: 5, y: 2 },
          topLeftTile: { x: 0, y: 7 },
          topRightTile: { x: 1, y: 7 },
        }),
      };
    }

    if (match("*1*00*0*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 0, y: 6 },
          bottomRightTile: { x: 1, y: 6 },
          topLeftTile: { x: 0, y: 3 },
          topRightTile: { x: 5, y: 3 },
        }),
      };
    }

    if (match("*1001*0*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 0, y: 0 },
          bottomRightTile: { x: 1, y: 0 },
          topLeftTile: { x: 0, y: 1 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("*0*10*0*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 0 },
          bottomRightTile: { x: 5, y: 0 },
          topLeftTile: { x: 2, y: 5 },
          topRightTile: { x: 5, y: 5 },
        }),
      };
    }

    if (match("*0*01*0*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 0, y: 0 },
          bottomRightTile: { x: 1, y: 0 },
          topLeftTile: { x: 0, y: 5 },
          topRightTile: { x: 1, y: 5 },
        }),
      };
    }

    if (match("0101000*", toBin)) {
      // This case handles a specific pattern in the binary representation
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 0 },
          bottomRightTile: { x: 5, y: 0 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 5, y: 1 },
        }),
      };
    }

    if (match("01011000", toBin)) {
      // This case handles a specific pattern in the binary representation
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 0 },
          bottomRightTile: { x: 3, y: 0 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("*0*1001*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 5, y: 4 },
          topLeftTile: { x: 4, y: 5 },
          topRightTile: { x: 5, y: 5 },
        }),
      };
    }

    if (match("*0*01*10", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 0, y: 4 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 0, y: 5 },
          topRightTile: { x: 1, y: 5 },
        }),
      };
    }

    if (match("01*10*0*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 0 },
          bottomRightTile: { x: 5, y: 0 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 5, y: 1 },
        }),
      };
    }

    if (match("01111*0*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 0 },
          bottomRightTile: { x: 3, y: 0 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 4, y: 3 },
        }),
      };
    }

    if (match("11011*0*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 0 },
          bottomRightTile: { x: 3, y: 0 },
          topLeftTile: { x: 2, y: 3 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("*0*11*0*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 0 },
          bottomRightTile: { x: 3, y: 0 },
          topLeftTile: { x: 2, y: 5 },
          topRightTile: { x: 3, y: 5 },
        }),
      };
    }

    if (match("*0*11010", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 2, y: 5 },
          topRightTile: { x: 3, y: 5 },
        }),
      };
    }

    if (match("*0*11011", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 3, y: 2 },
          topLeftTile: { x: 2, y: 5 },
          topRightTile: { x: 3, y: 5 },
        }),
      };
    }

    if (match("01*1001*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 5, y: 2 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 5, y: 3 },
        }),
      };
    }

    if (match("*0*11110", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 2 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 2, y: 5 },
          topRightTile: { x: 3, y: 5 },
        }),
      };
    }

    if (match("0101011*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 2 },
          bottomRightTile: { x: 5, y: 2 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 5, y: 3 },
        }),
      };
    }

    if (match("*1*00*1*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 0, y: 2 },
          bottomRightTile: { x: 5, y: 2 },
          topLeftTile: { x: 0, y: 3 },
          topRightTile: { x: 5, y: 3 },
        }),
      };
    }

    if (match("*1001*10", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 0, y: 2 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 0, y: 3 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("*1001*11", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 0, y: 2 },
          bottomRightTile: { x: 3, y: 2 },
          topLeftTile: { x: 0, y: 3 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("01011*0*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 0 },
          bottomRightTile: { x: 3, y: 0 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("01011010", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("01011011", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 3, y: 2 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("01011110", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 2 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("01011111", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 2 },
          bottomRightTile: { x: 3, y: 2 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("11*1001*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 5, y: 2 },
          topLeftTile: { x: 2, y: 3 },
          topRightTile: { x: 5, y: 3 },
        }),
      };
    }

    if (match("*1101*10", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 0, y: 2 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 0, y: 3 },
          topRightTile: { x: 1, y: 3 },
        }), // Default fallback
      };
    }

    if (match("01*1011*", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 2 },
          bottomRightTile: { x: 5, y: 2 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 5, y: 3 },
        }),
      };
    }

    if (match("01111010", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 3, y: 3 },
        }),
      };
    }

    if (match("01111011", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 3, y: 2 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 3, y: 3 },
        }),
      };
    }

    if (match("01111110", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 2 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 3, y: 3 },
        }),
      };
    }

    if (match("01111111", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 2 },
          bottomRightTile: { x: 3, y: 2 },
          topLeftTile: { x: 4, y: 7 },
          topRightTile: { x: 3, y: 3 },
        }),
      };
    }

    if (match("11011010", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 2, y: 3 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("11011011", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 3, y: 2 },
          topLeftTile: { x: 2, y: 3 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("11011110", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 2 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 2, y: 3 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("11011111", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 2 },
          bottomRightTile: { x: 3, y: 2 },
          topLeftTile: { x: 2, y: 3 },
          topRightTile: { x: 5, y: 7 },
        }),
      };
    }

    if (match("11111010", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 2, y: 3 },
          topRightTile: { x: 3, y: 3 },
        }),
      };
    }

    if (match("11111011", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 4, y: 6 },
          bottomRightTile: { x: 3, y: 2 },
          topLeftTile: { x: 2, y: 3 },
          topRightTile: { x: 3, y: 3 },
        }),
      };
    }

    if (match("11111110", toBin)) {
      return {
        tilePositions: subPosFromCoords(x, z),
        tileUvs: subUvsFromTCoords({
          bottomLeftTile: { x: 2, y: 2 },
          bottomRightTile: { x: 5, y: 6 },
          topLeftTile: { x: 2, y: 3 },
          topRightTile: { x: 3, y: 3 },
        }),
      };
    }

    remaining.add(toBin);

    return {
      tilePositions: posFromCoords(x, z),
      tileUvs: uvsFromTCoords(1, 1), // Default fallback
    };
  }
}
