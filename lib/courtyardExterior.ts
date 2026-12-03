import * as T from "three";
import { courtyardWindow as win } from "./plan";

// Traces in the supplied courtyard photograph, expressed on a 646 × 466 grid.
// Each trace follows a depth discontinuity so the skyline and canopy stay sharp
// when the camera moves away from the position where the photograph was taken.
type Trace = ReadonlyArray<readonly [number, number]>;
const W = 646, H = 466;
const facadeEdge: Trace = [
  [0, 67], [28, 84], [60, 97], [101, 108], [216, 104],
  [294, 102], [344, 100], [377, 92], [420, 82], [466, 70],
];
const skyline: Trace = [
  [0, 222], [104, 222], [160, 228], [218, 239], [290, 243],
  [323, 251], [350, 251], [395, 254], [400, 248], [427, 247],
  [431, 229], [446, 219], [467, 225], [479, 219], [502, 224],
  [510, 251], [553, 255], [559, 232], [581, 219], [646, 217],
];
const canopyAndGarden: Trace = [
  [0, 293], [101, 292], [131, 292], [159, 301], [181, 309],
  [210, 317], [234, 337], [254, 354], [280, 374], [298, 394],
  [318, 410], [347, 435], [389, 452], [450, 477], [646, 505],
];

function along(trace: Trace, index: number) {
  for (let i = 1; i < trace.length; i++) {
    const [end, b] = trace[i];
    if (index <= end) {
      const [start, a] = trace[i - 1];
      return T.MathUtils.lerp(a, b, T.MathUtils.clamp((index - start) / (end - start), 0, 1));
    }
  }
  return trace[trace.length - 1][1];
}

// A regular patch in photograph space can follow an irregular silhouette in world space.
// Store homogeneous image coordinates so perspective interpolation remains correct on
// the courtyard floor, roof and other surfaces that recede from the reference camera.
function projectedPatch(
  cols: number, rows: number,
  sample: (column: number, row: number) => [x: number, y: number, distance: number, sourceX?: number],
  material: T.MeshBasicMaterial,
) {
  const positions: number[] = [], uvs: number[] = [], depths: number[] = [], indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= cols; col++) {
      const [px, py, depth, sourceX = px] = sample(col / cols, row / rows);
      const u = px / W, v = py / H;
      positions.push(0.95 + depth * (u - 0.48) * 2.15,
        1.75 + depth * (0.49 - v) * (2.15 * H / W), win.z + 1.38 - depth);
      uvs.push(sourceX / W, 1 - v);
      depths.push(depth);
      if (row < rows && col < cols) {
        const n = row * (cols + 1) + col;
        indices.push(n, n + cols + 1, n + 1, n + 1, n + cols + 1, n + cols + 2);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("photoDepth", new T.Float32BufferAttribute(depths, 1));
  geometry.setIndex(indices);
  return new T.Mesh(geometry, material);
}

function photoMaterial(map: T.Texture) {
  const material = new T.MeshBasicMaterial({ map, toneMapped: false, fog: false, side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = "attribute float photoDepth; varying vec3 photoUV;\n" + shader.vertexShader.replace(
      "#include <uv_vertex>", "#include <uv_vertex>\nphotoUV = vec3(uv * photoDepth, photoDepth);",
    );
    shader.fragmentShader = "varying vec3 photoUV;\n" + shader.fragmentShader.replace(
      "#include <map_fragment>",
      `vec2 projectedUV = photoUV.xy / photoUV.z;
      vec2 boundedUV = clamp(projectedUV, vec2(0.), vec2(1.));
      float outside = length((projectedUV - boundedUV) * vec2(1292., 933.));
      vec4 source = texture2D(map, boundedUV);
      // Low-frequency colour continues into the peripheral wall and sky.
      // Increasing the footprint removes the stripes a clamped photo edge produces.
      float lod = min(log2(1. + outside * .8), 7.);
      vec4 extension = textureLod(map, boundedUV, lod);
      diffuseColor *= mix(source, extension, smoothstep(0., 20., outside));`,
    );
  };
  return material;
}

// Reconstruct only the background hidden behind the near wall and canopy. Most of
// this is covered by the original photo cutouts; a forward move reveals narrow
// strips of sky and masonry behind them. Extend adjoining colours from the source.
function backgroundPlate(source: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = W * 2;
  canvas.height = H * 2;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const out = ctx.getImageData(0, 0, canvas.width, canvas.height);
  // Extend the low-frequency appearance of sky and brick. Glass reflections
  // and hard edges in the window must not smear across the newly exposed area.
  ctx.filter = "blur(8px)";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const soft = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const canopyY = Array.from({ length: canvas.width }, (_, x) => along(canopyAndGarden, x / 2) * 2);
  const wallX = Array.from({ length: canvas.height }, (_, y) => along(facadeEdge, y / 2) * 2);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const behindWall = wallX[y] + 3 - x, behindCanopy = y - canopyY[x] + 2;
      if (behindWall <= 0 && behindCanopy <= 0) continue;
      const sx = Math.round(behindWall > 0 ? wallX[y] + 17 + Math.min(28, behindWall * 0.12) : x);
      // Account for the roofline sloping across the frame.
      const rise = (along(skyline, sx / 2) - along(skyline, x / 2)) * 2;
      const sy = Math.round(Math.max(0, Math.min(canvas.height - 1, y + rise,
        canopyY[sx] - 15 - Math.min(56, Math.max(0, behindCanopy) * 0.38))));
      const at = (y * canvas.width + x) * 4, from = (sy * canvas.width + sx) * 4;
      const shade = 1 - 0.12 * T.MathUtils.clamp((y - sy) / 290, 0, 1);
      for (let channel = 0; channel < 3; channel++) out.data[at + channel] = soft.data[from + channel] * shade;
    }
  }
  ctx.putImageData(out, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Overscan beyond the photographed field keeps the courtyard continuous for
// wide viewports. The dense middle of the mesh tracks the actual roof edges.
function extended(t: number, span: number) {
  if (t < 0.1) return (t - 0.1) * 17 * span;
  if (t > 0.9) return (1 + (t - 0.9) * 17) * span;
  return ((t - 0.1) / 0.8) * span;
}

export function createCourtyardExterior(photo: T.Texture<HTMLImageElement>) {
  const group = new T.Group();
  group.name = "Courtyard exterior";
  const background = photoMaterial(backgroundPlate(photo.image));
  const foreground = photoMaterial(photo);
  // The sky is the most distant surface. The brick courtyard wings meet it
  // at their rooflines, with the nearer right wing projecting into the yard.
  group.add(projectedPatch(110, 42, (col, row) => {
    const x = extended(col, W);
    const roof = along(skyline, x);
    const y = row < 0.5
      ? T.MathUtils.lerp(-H * 1.9, roof, row * 2)
      : T.MathUtils.lerp(roof, H * 2.5, (row - 0.5) * 2);
    const rightWing = T.MathUtils.smoothstep(x, 380, 420);
    const bricks = T.MathUtils.lerp(29, 22, rightWing);
    const depth = T.MathUtils.lerp(40, bricks, T.MathUtils.smoothstep(y, roof - 0.5, roof + 1.5));
    return [x, y, depth];
  }, background));
  // The glass canopy projects over the courtyard. Its front lip is closer
  // than the roof ridge, and the paving continues below the window.
  group.add(projectedPatch(90, 38, (col, row) => {
    const x = extended(col, W), top = along(canopyAndGarden, x);
    const y = T.MathUtils.lerp(top, H * 2.5, row);
    const depth = T.MathUtils.clamp(20.5 - (y - 296) * 0.038, 10, 23);
    const wallEdge = along(facadeEdge, y) + 3;
    const imageX = x < wallEdge ? wallEdge + (wallEdge - x) * 0.17 : x;
    return [x, y, depth, imageX];
  }, foreground));
  // A separate, nearer return wall slides past the skyline as the camera exits.
  group.add(projectedPatch(30, 85, (col, row) => {
    const y = extended(row, H), edge = along(facadeEdge, y);
    const x = T.MathUtils.lerp(-W * 1.8, edge, col);
    const depth = 11.2 + 3.2 * T.MathUtils.smoothstep(x, 30, 104);
    return [x, y, depth];
  }, foreground));
  return {
    group,
    setExposure(value: number) {
      foreground.color.setScalar(value);
      background.color.setScalar(value);
    },
  };
}
