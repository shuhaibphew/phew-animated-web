import * as T from "three";
function surface(kind: "tile" | "mesh") {
  const c = document.createElement("canvas");
  c.width = kind === "mesh" ? 32 : 512;
  c.height = kind === "mesh" ? 32 : 512;
  const g = c.getContext("2d")!;
  let seed = 47;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  if (kind === "tile") {
    g.fillStyle = "#d3cebf";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 42000; i++) {
      g.fillStyle =
        rand() > 0.5 ? "rgba(77,70,61,.06)" : "rgba(255,255,255,.12)";
      g.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2, 1);
    }
    g.fillStyle = "#a7a399";
    g.fillRect(0, 0, 2, 512);
    g.fillRect(0, 0, 512, 2);
  } else {
    g.fillStyle = "#7d8181";
    g.fillRect(0, 0, 32, 32);
    g.strokeStyle = "#555b5d";
    g.lineWidth = 1;
    for (let i = 0; i < 32; i += 4) {
      g.beginPath();
      if (i % 16 === 0) {
        g.moveTo(i, 0);
        g.lineTo(i, 32);
      }
      g.moveTo(0, i);
      g.lineTo(32, i);
      g.stroke();
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
export async function loadFinishes() {
  const loader = new T.TextureLoader();
  const names = ["oak", "plaster", "terrazzo", "sign", "window-light", "courtyard", "noticeboard", "wall-calendar", "screen"] as const;
  const entries = await Promise.all(
    names.map(async (name) => {
      const map = await loader.loadAsync("/media/materials/" + name + ".webp");
      map.colorSpace =
        name === "window-light" ? T.NoColorSpace : T.SRGBColorSpace;
      if (name === "oak" || name === "plaster" || name === "terrazzo")
        map.wrapS = map.wrapT = T.RepeatWrapping;
      if (name === "window-light") map.wrapS = T.RepeatWrapping;
      map.anisotropy = 4;
      return [name, map] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<
    (typeof names)[number],
    T.Texture<HTMLImageElement>
  >;
}
export type Finishes = Awaited<ReturnType<typeof loadFinishes>>;
export function makeMaterials(finishes: Finishes) {
  const paint = (color: T.ColorRepresentation, roughness = 0.72) =>
    new T.MeshStandardMaterial({ color, roughness });
  const woodTex = finishes.oak,
    tileTex = surface("tile"),
    meshTex = surface("mesh");
  meshTex.repeat.set(8, 10);
  const glass = new T.MeshPhysicalMaterial({
    color: "#bdd3c6",
    transparent: true,
    opacity: 0.105,
    metalness: 0.46,
    roughness: 0.065,
    side: T.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.3,
  });
  return {
    hallTile: new T.MeshStandardMaterial({
      map: finishes.terrazzo,
      bumpMap: finishes.terrazzo,
      bumpScale: 0.0013,
      color: "#cbbdb0",
      roughness: 0.31,
    }),
    walnut: new T.MeshStandardMaterial({
      map: woodTex,
      color: "#795038",
      roughness: 0.42,
    }),
    wall: new T.MeshStandardMaterial({
      map: finishes.plaster,
      bumpMap: finishes.plaster,
      bumpScale: 0.0017,
      color: "#fff4df",
      roughness: 0.84,
    }),
    plaster: paint("#f3f4f2", 0.9),
    ceil: paint("#d8c9b7"),
    wood: new T.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.37,
      bumpMap: woodTex,
      bumpScale: 0.002,
    }),
    tile: new T.MeshStandardMaterial({
      map: tileTex,
      color: "#d0ccc4",
      roughness: 0.49,
    }),
    dark: paint("#222825", 0.46),
    metal: new T.MeshStandardMaterial({
      color: "#a7aba8",
      metalness: 0.8,
      roughness: 0.25,
    }),
    edge: paint("#75a69b", 0.24),
    glass,
    smoked: new T.MeshPhysicalMaterial({
      color: "#444e49",
      roughness: 0.16,
      transparent: true,
      opacity: 0.66,
      metalness: 0.25,
      depthWrite: false,
    }),
    brass: new T.MeshStandardMaterial({
      color: "#b88b50",
      roughness: 0.33,
      metalness: 0.72,
    }),
    teal: paint("#159ca9", 0.35),
    sofa: paint("#d6cbb9", 0.96),
    desk: paint("#f3f1e7", 0.52),
    seat: paint("#777d7e"),
    mesh: new T.MeshStandardMaterial({
      map: meshTex,
      side: T.DoubleSide,
      roughness: 0.83,
    }),
    blinds: paint("#d7989c"),
    pink: paint("#e6b1af"),
    sand: paint("#c3b7a0"),
    leaf: new T.MeshStandardMaterial({
      color: "#354f2c",
      roughness: 0.46,
      side: T.DoubleSide,
    }),
    lightLeaf: new T.MeshStandardMaterial({
      color: "#718552",
      roughness: 0.5,
      side: T.DoubleSide,
    }),
    screen: new T.MeshBasicMaterial({ map: finishes.screen, toneMapped: false }),
    glow: new T.MeshBasicMaterial({ color: "#fff1d4" }),
    warm: new T.MeshBasicMaterial({ color: "#ffd8a5" }),
    white: new T.MeshBasicMaterial({ color: "#f3f7f4" }),
    blue: new T.MeshBasicMaterial({ color: "#d9e2e3" }),
    paper: paint("#e3dfd1"),
  };
}
