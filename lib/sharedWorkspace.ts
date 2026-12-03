import * as T from "three";
import { plan } from "./plan";
import type { Finishes, makeMaterials } from "./materials";

type Box = (x: number, y: number, z: number, width: number, height: number, depth: number, material: T.Material, solid?: boolean) => void;
type Piece = (geometry: T.BufferGeometry, material: T.Material, x: number, y: number, z: number, ry?: number, rx?: number, rz?: number) => void;
type Rod = (x: number, y: number, z: number, radius: number, height: number, material: T.Material, top?: number) => void;

export function addWorkspaceFixtures(wall: number, finishes: Finishes, m: ReturnType<typeof makeMaterials>, box: Box, piece: Piece, rod: Rod) {
  const laminate = new T.MeshStandardMaterial({ color: "#eae6d9", roughness: 0.62 });
  const grey = new T.MeshStandardMaterial({ color: "#8c8983", roughness: 0.73 });
  const reveal = new T.MeshStandardMaterial({ color: "#605d54", roughness: 0.86 });
  const grille = new T.MeshStandardMaterial({ color: "#e7e5dc", metalness: 0.18, roughness: 0.49, flatShading: true });
  const back = wall + 0.075, front = back + 0.49, middle = (front + back) / 2;
  const near = plan.passageEnd - 0.31, unit = 0.64, count = 7;
  const far = near - count * unit, centre = (near + far) / 2;
  // Handleless white doors, a recessed toe kick and a contrasting refreshment counter.
  box(middle - 0.026, 0.054, centre, 0.43, 0.108, count * unit - 0.08, grey);
  box(middle, 0.496, centre, 0.49, 0.78, count * unit, reveal, true);
  for (let i = 0; i < count; i++) {
    const z = near - (i + 0.5) * unit;
    box(front + 0.006, 0.49, z, 0.019, 0.757, unit - 0.007, laminate);
    if (i >= 5) box(front + 0.024, 0.77, z - 0.23, 0.027, 0.078, 0.014, m.metal);
  }
  const whiteLength = 5 * unit;
  box(middle + 0.014, 0.898, near - whiteLength / 2, 0.535, 0.031, whiteLength, laminate);
  box(middle + 0.014, 0.898, far + unit, 0.535, 0.031, 2 * unit, m.dark);
  for (let row = 0; row < 4; row++)
    box(back + 0.012, 0.973 + 0.118 * row, far + unit, 0.025, 0.114, 2 * unit, grey);

  const tallZ = far - 0.52;
  box(middle, 1.05, tallZ, 0.49, 2.1, 1.0, reveal, true);
  for (const side of [-1, 1]) {
    box(front + 0.008, 1.069, tallZ + side * 0.249, 0.023, 2.045, 0.491, grey);
    box(front + 0.045, 1.11, tallZ + side * 0.052, 0.035, 0.23, 0.019, m.dark);
  }

  // Compact printer, output slot, rear paper feed and a few sheets on the worktop.
  const printerZ = near - 0.85;
  box(middle, 1.008, printerZ, 0.345, 0.188, 0.44, laminate);
  box(middle + 0.173, 1.018, printerZ, 0.009, 0.041, 0.335, m.dark);
  box(middle + 0.188, 0.99, printerZ, 0.071, 0.009, 0.313, grey);
  box(middle - 0.017, 1.11, printerZ, 0.273, 0.016, 0.415, grey);
  box(middle - 0.014, 1.123, printerZ, 0.261, 0.013, 0.406, laminate);
  piece(new T.BoxGeometry(0.012, 0.17, 0.262), m.paper, back + 0.079, 1.164, printerZ, 0, 0, 0.29);
  box(middle + 0.04, 0.927, near - 0.34, 0.21, 0.025, 0.28, m.paper);
  const calendar = new T.MeshStandardMaterial({ map: finishes["wall-calendar"], roughness: 0.98 });
  piece(new T.PlaneGeometry(0.29, 0.415), calendar, back + 0.008, 1.55, printerZ + 0.30, Math.PI / 2);
  piece(new T.SphereGeometry(0.012, 8, 6), m.brass, back + 0.014, 1.743, printerZ + 0.30);

  const kettleZ = near - 2.74;
  rod(middle, 0.932, kettleZ, 0.099, 0.035, m.dark);
  rod(middle, 1.041, kettleZ, 0.098, 0.187, m.metal, 0.069);
  rod(middle, 1.146, kettleZ, 0.074, 0.022, m.dark);
  piece(new T.TorusGeometry(0.067, 0.012, 8, 18), m.dark, middle, 1.053, kettleZ - 0.091, Math.PI / 2);
  piece(new T.ConeGeometry(0.034, 0.084, 12), m.metal, middle, 1.097, kettleZ + 0.078, 0, 0.69);
  const dispenserZ = far + 0.29;
  box(middle, 1.067, dispenserZ, 0.28, 0.305, 0.27, grey);
  box(middle + 0.142, 1.043, dispenserZ, 0.012, 0.135, 0.16, m.dark);
  box(middle + 0.16, 1.085, dispenserZ, 0.046, 0.024, 0.025, m.metal);
  const jug = new T.MeshPhysicalMaterial({ color: "#c0d5d4", roughness: 0.21, metalness: 0.07,
    transparent: true, opacity: 0.61, depthWrite: false });
  rod(middle, 1.411, dispenserZ, 0.135, 0.335, jug);
  rod(middle, 1.239, dispenserZ, 0.067, 0.075, jug, 0.135);
  for (const y of [1.28, 1.36, 1.45, 1.54])
    piece(new T.TorusGeometry(0.132, 0.007, 6, 24), jug, middle, y, dispenserZ, 0, Math.PI / 2);

  // A photo of the actual pinned sheets sits inside a shallow extruded-aluminium frame.
  const boardX = plan.left + 1.72, boardY = 1.69, boardZ = plan.passageEnd - 0.093;
  const bw = 0.90, bh = 0.91;
  box(boardX, boardY, boardZ, bw + 0.041, bh + 0.041, 0.034, m.metal);
  const felt = new T.MeshStandardMaterial({ map: finishes.noticeboard, roughness: 0.99 });
  piece(new T.PlaneGeometry(bw, bh), felt, boardX, boardY, boardZ - 0.018, Math.PI);
  for (const side of [-1, 1]) {
    box(boardX + side * (bw / 2 - 0.022), boardY - bh / 2, boardZ - 0.017, 0.062, 0.037, 0.016, m.dark);
    box(boardX + side * bw * 0.30, boardY + bh / 2 + 0.035, boardZ, 0.024, 0.058, 0.019, m.metal);
  }

  // Four-way supply diffusers. The open tapered rings leave a real shadow channel
  // between each louvre and catch the light differently as the visitor looks up.
  const H = plan.height;
  for (const x of [-4.66, -1.58]) for (const z of [-7.71, -10.66]) {
    box(x, H - 0.013, z, 0.57, 0.026, 0.57, grille);
    box(x, H - 0.029, z, 0.50, 0.009, 0.50, reveal);
    for (let i = 0; i < 4; i++) {
      const width = 0.49 - 0.103 * i;
      const vane = new T.CylinderGeometry(width / Math.SQRT2, (width - 0.073) / Math.SQRT2, 0.029, 4, 1, true);
      vane.rotateY(Math.PI / 4);
      piece(vane, grille, x, H - 0.046 - 0.004 * i, z);
    }
    box(x, H - 0.066, z, 0.087, 0.015, 0.087, grille);
  }
}
