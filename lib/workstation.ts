import * as T from "three";
import type { makeMaterials } from "./materials";
import { drawCodeEditor, drawDeskMat, drawMusicPlayer, drawPhonePlayer } from "./developerDisplays";

type Piece = (geometry: T.BufferGeometry, material: T.Material, x: number, y: number, z: number, yaw?: number) => void;
const models = { designer: "Mac", developer: "Dell", editor: "HP" } as const;
type Role = keyof typeof models;
type Model = (typeof models)[Role];

function canvasMaterial(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map, toneMapped: false });
}

function poster(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 320, height / 320);
  ctx.beginPath();
  ctx.rect(0, 0, 320, 320);
  ctx.clip();
  ctx.fillStyle = "#f7a992";
  ctx.fillRect(0, 0, 320, 320);
  ctx.fillStyle = "#992e43";
  ctx.save();
  ctx.translate(226, 178);
  for (let i = 0; i < 9; i++) {
    ctx.rotate(Math.PI * 2 / 9);
    ctx.beginPath();
    ctx.ellipse(0, 65, 30, 67, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = "#321d29";
  ctx.font = "bold 68px Helvetica, sans-serif";
  ctx.fillText("In full", 15, 77);
  ctx.fillText("bloom.", 15, 137);
  ctx.font = "bold 14px Helvetica, sans-serif";
  ctx.fillText("PHEW STUDIO", 17, 300);
  ctx.restore();
}

function designDesktop() {
  return canvasMaterial(1008, 432, ctx => {
    const rect = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    function label(value: string, x: number, y: number, color: string, size = 14) {
      ctx.fillStyle = color;
      ctx.font = size + "px Helvetica, sans-serif";
      ctx.fillText(value, x, y);
    }
    rect(0, 0, 1008, 432, "#dbd9d5");
    rect(0, 0, 1008, 34, "#23252d");
    for (const [i, color] of ["#ea847c", "#e6bd72", "#87b996"].entries()) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(17 + i * 14, 17, 4, 0, 2 * Math.PI);
      ctx.fill();
    }
    label("Bloom   /   Campaign identity", 87, 22, "#e3e7e8");
    rect(0, 34, 162, 398, "#f5f4f1");
    label("Layers", 14, 64, "#24272e");
    const files = ["Campaign", "  Cover", "    Headline", "    Flower", "    Signature", "  Palette"];
    files.forEach((line, i) => label(line, 14, 100 + i * 26, "#686465"));
    poster(ctx, 259, 64, 315, 317);
    ctx.strokeStyle = "#6974de";
    ctx.strokeRect(259, 64, 315, 317);
    for (const x of [259, 574]) for (const y of [64, 381])
      rect(x - 3, y - 3, 6, 6, "#6974de");
    rect(617, 64, 148, 186, "#992e43");
    label("Aa", 628, 155, "#ffdfd3", 64);
    label("Display / Bold", 629, 225, "#ffdfd3");
    rect(812, 34, 196, 398, "#f5f4f1");
    label("Design", 831, 66, "#24272e", 17);
    label("Document colours", 831, 122, "#514b50");
    ["#992e43", "#f7a992", "#321d29", "#f5e4c8"].forEach((color, i) => {
      rect(832, 146 + i * 35, 21, 21, color);
      label(color.toUpperCase(), 864, 162 + i * 35, "#514b50");
    });
  });
}

function editingTimeline(footage: HTMLImageElement) {
  return canvasMaterial(1120, 420, ctx => {
    ctx.fillStyle = "#1b1d23";
    ctx.fillRect(0, 0, 1120, 420);
    ctx.fillStyle = "#c9cbd3";
    ctx.font = "14px Helvetica, sans-serif";
    ctx.fillText("Media pool", 18, 24);
    ctx.fillText("Program   /   Courtyard", 282, 24);
    ctx.fillText("Colour wheels", 850, 24);
    // A widescreen crop of the courtyard footage in both the viewer and the clip bin.
    const frameHeight = footage.naturalWidth * 9 / 21;
    function frame(x: number, y: number, w: number, h: number, shift = 0) {
      ctx.drawImage(footage, 0, (footage.naturalHeight - frameHeight) * (0.5 + shift),
        footage.naturalWidth, frameHeight, x, y, w, h);
    }
    frame(300, 36, 474, 202);
    for (let i = 0; i < 4; i++) {
      const x = 18 + (i % 2) * 122, y = 44 + Math.floor(i / 2) * 90;
      frame(x, y, 110, 51, (i - 1.5) / 4);
      ctx.fillText("Take 0" + (i + 1), x, y + 68);
    }
    ["Lift", "Gamma", "Gain"].forEach((name, i) => {
      const x = 874 + i * 85;
      const wheel = ctx.createConicGradient(0, x, 119);
      for (let j = 0; j <= 6; j++) wheel.addColorStop(j / 6, `hsl(${j * 60} 65% 60%)`);
      ctx.strokeStyle = wheel;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(x, 119, 31, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.fillText(name, x - 15, 177);
    });
    ctx.fillStyle = "#30343e";
    ctx.fillRect(0, 256, 1120, 164);
    ctx.fillStyle = "#d7dce3";
    ctx.font = "15px monospace";
    ctx.fillText("00:01:24:08", 16, 281);
    for (let i = 0; i < 10; i++) ctx.fillRect(162 + i * 98, 277, 1, 8);
    for (let track = 0; track < 3; track++) {
      const y = 291 + track * 38;
      ctx.fillStyle = "#c7d1dc";
      ctx.fillText(["V2", "V1", "A1"][track], 23, y + 19);
      const cuts = [[142, 322, 575, 780, 992], [94, 286, 491, 745, 890, 1095], [94, 502, 815, 1095]][track];
      ctx.fillStyle = ["#9368a2", "#4f83a4", "#438b79"][track];
      for (let i = 1; i < cuts.length; i++)
        ctx.fillRect(cuts[i - 1], y, cuts[i] - cuts[i - 1] - 3, 30);
    }
    ctx.fillStyle = "#abdacb";
    for (let i = 0; i < 246; i++) {
      const h = 2 + 14 * Math.abs(Math.sin(i * 1.4) * Math.cos(i * 0.16));
      ctx.fillRect(98 + 4 * i, 382 - h / 2, 2, h);
    }
    ctx.fillStyle = "#ffb37b";
    ctx.fillRect(551, 272, 3, 137);
  });
}

// Bend the housing and the image about the same vertical axis, preserving the screen UVs.
function curve(geometry: T.BufferGeometry, radius: number) {
  const points = geometry.getAttribute("position");
  for (let i = 0; i < points.count; i++) {
    const angle = points.getX(i) / radius;
    const distance = radius - points.getZ(i);
    points.setXYZ(i, distance * Math.sin(angle), points.getY(i), radius - distance * Math.cos(angle));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function workstationBuilder(piece: Piece, materials: ReturnType<typeof makeMaterials>, footage: HTMLImageElement) {
  const design = designDesktop(), edit = editingTimeline(footage);
  const music = canvasMaterial(960, 540, drawMusicPlayer);
  const code = canvasMaterial(960, 540, drawCodeEditor);
  const phone = canvasMaterial(160, 320, drawPhonePlayer);
  const mat = canvasMaterial(768, 384, drawDeskMat);
  const led = new T.MeshBasicMaterial({ color: "#ff703e", toneMapped: false });
  const badges = new Map<Model, T.Material>();
  for (const model of Object.values(models)) {
    badges.set(model, canvasMaterial(160, 40, ctx => {
      ctx.fillStyle = model === "HP" ? "#2d3133" : "#a9acac";
      ctx.fillRect(0, 0, 160, 40);
      ctx.fillStyle = model === "HP" ? "#e6e8e7" : "#393d40";
      ctx.font = "bold 28px Helvetica, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(model === "Mac" ? "Studio" : model, 80, 30);
    }));
  }
  return (x: number, z: number, side: number, role: Role, deskSpan: number) => {
    const model = models[role];
    const yaw = side * Math.PI / 2;
    const stand = model === "Mac" ? materials.metal : materials.dark;
    const y = 1.13;
    // Local Z points towards the operator on both sides of the bench.
    function part(geo: T.BufferGeometry, mat: T.Material, u: number, v: number, depth: number, turn = 0) {
      piece(geo, mat, x + side * depth, v, z - side * u, yaw + turn);
    }
    function panel(width: number, height: number, radius: number, u: number, screen: T.Material, angle = 0) {
      function surface(geo: T.BufferGeometry) {
        return radius ? curve(geo, radius) : geo;
      }
      function mount(geo: T.BufferGeometry, material: T.Material, dy: number, depth: number, turn = 0) {
        geo.rotateY(turn).translate(0, dy, depth);
        part(geo, material, u, y, 0, angle);
      }
      const columns = radius ? 32 : 1;
      mount(surface(new T.BoxGeometry(width, height, 0.025, columns)), stand, 0, 0);
      mount(surface(new T.BoxGeometry(width, height, 0.009, columns)), materials.dark, 0, 0.014);
      mount(surface(new T.PlaneGeometry(width - 0.012, height - 0.017, columns)), screen, 0.003, 0.020);
      mount(new T.PlaneGeometry(0.066, 0.016), badges.get(model)!, 0.056, -0.014, Math.PI);
      mount(new T.BoxGeometry(0.09, 0.081, 0.051), stand, -0.033, -0.036);
      if (role === "developer") {
        mount(new T.BoxGeometry(width * 0.74, 0.004, 0.004), led, -height / 2 + 0.004, -0.015);
        mount(new T.CylinderGeometry(0.025, 0.032, 0.33, 16), stand, -0.18, -0.065);
        mount(new T.BoxGeometry(0.19, 0.015, 0.155), stand, -0.346, -0.043);
      }
    }
    if (role === "developer") {
      const width = Math.min(0.59, (deskSpan - 0.03) / 2);
      const centre = width / 2 + 0.003;
      panel(width, width * 9 / 16, 1.8, -centre, music, 0.21);
      panel(width, width * 9 / 16, 1.8, centre, code, -0.21);
      part(new T.PlaneGeometry(width * 2, 0.48).rotateX(-Math.PI / 2), mat, 0, 0.775, 0.055);
      part(new T.BoxGeometry(0.098, 0.018, 0.070), stand, 0, 0.784, 0.080);
      const tilt = -0.30;
      part(new T.BoxGeometry(0.073, 0.15, 0.009).rotateX(tilt), materials.dark, 0, 0.86, 0.084);
      part(new T.PlaneGeometry(0.066, 0.135).translate(0, 0, 0.005).rotateX(tilt), phone, 0, 0.86, 0.084);
    } else {
      if (role === "editor") {
        panel(0.94, 0.356, 1.1, 0, edit);
        for (const sign of [-1, 1])
          part(new T.BoxGeometry(0.035, 0.016, 0.23), stand, sign * 0.094, 0.782, -0.009, sign * 0.99);
      } else {
        panel(0.80, 0.343, 1.6, 0, design);
        part(new T.BoxGeometry(0.235, 0.014, 0.165), stand, 0, 0.782, -0.038);
      }
      part(new T.BoxGeometry(0.062, 0.317, 0.035), stand, 0, 0.945, -0.07);
    }
    part(new T.BoxGeometry(0.325, 0.014, 0.109), materials.dark, -0.021, 0.782, 0.232);
    for (let row = 0; row < 4; row++) {
      const depth = 0.198 + row * 0.021;
      if (role === "developer") {
        for (let col = 0; col < 14; col++) {
          if (row === 3 && col > 3 && col < 9) continue;
          const space = row === 3 && col === 3;
          part(new T.BoxGeometry(space ? 0.123 : 0.018, 0.005, 0.014), materials.seat,
            -0.158 + col * 0.021 + (space ? 0.0525 : 0), 0.792, depth);
        }
      } else {
        part(new T.BoxGeometry(0.297, 0.003, 0.015), materials.seat, -0.021, 0.79, depth);
      }
    }
    part(new T.SphereGeometry(1, 12, 8).scale(0.025, 0.014, 0.041), stand, 0.197, 0.785, 0.233);
    if (model === "Mac") {
      part(new T.BoxGeometry(0.123, 0.047, 0.123), stand, -0.247, 0.798, 0);
      part(new T.BoxGeometry(0.029, 0.004, 0.002), materials.dark, -0.219, 0.795, 0.062);
    }
  };
}
