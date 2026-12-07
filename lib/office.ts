import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { makeMaterials, type Finishes } from "./materials";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { courtyardWindow, locationAt, meetingDoor, plan as p, type Obstacle } from "./plan";
import type { Seat } from "./visitorActions";
import { addWorkspaceFixtures } from "./sharedWorkspace";
import { createCurtains } from "./curtains";
import { workstationBuilder } from "./workstation";

export function buildOffice(finishes: Finishes) {
  const seats: Seat[] = [];
  const group = new T.Group(),
    door = new T.Group(),
    m = makeMaterials(finishes),
    obstacles: Obstacle[] = [];
  let bits = new Map<T.Material, T.BufferGeometry[]>();
  const matrix = new T.Matrix4(),
    quat = new T.Quaternion();
  const collision = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
  ) => obstacles.push({ x, y, z, w, h, d, angle });
  function piece(
    geo: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    a = 0,
    rx = 0,
    rz = 0,
  ) {
    matrix.compose(
      new T.Vector3(x, y, z),
      quat.setFromEuler(new T.Euler(rx, a, rz, "YXZ")),
      new T.Vector3(1, 1, 1),
    );
    geo.applyMatrix4(matrix);
    if (geo.index) {
      const src = geo;
      geo = geo.toNonIndexed();
      src.dispose();
    }
    if (!bits.has(mat)) bits.set(mat, []);
    bits.get(mat)!.push(geo);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: T.Material,
    solid = false,
    a = 0,
  ) {
    const upholstered =
      (mat === m.seat || mat === m.desk || mat === m.sand || mat === m.sofa) &&
      Math.min(w, h, d) > 0.065;
    const geo = upholstered
      ? new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.19)
      : new T.BoxGeometry(w, h, d);
    if (
      mat === m.wood ||
      mat === m.tile ||
      mat === m.hallTile ||
      mat === m.walnut ||
      mat === m.wall
    ) {
      const uv = geo.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) {
        const face = Math.floor(i / 4);
        uv.setXY(
          i,
          (uv.getX(i) * (face < 2 ? d : w)) /
            (mat === m.tile
              ? 1.1
              : mat === m.wall || mat === m.hallTile
                ? 0.9
                : 1.28),
          (uv.getY(i) * (face === 2 || face === 3 ? d : h)) /
            (mat === m.tile
              ? 1.1
              : mat === m.wall || mat === m.hallTile
                ? 0.92
                : 2.4),
        );
      }
    }
    piece(geo, mat, x, y, z, a);
    if (solid) collision(x, y, z, w, h, d, a);
  }
  const rod = (
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    mat: T.Material,
    top = r,
  ) => piece(new T.CylinderGeometry(top, r, h, 14), mat, x, y, z);
  const H = p.height;
  // Curved common hallway with a continuous stone skirting.
  box(-4.5, -0.085, 3.3, 24, 0.17, 6.8, m.hallTile);
  box(-4.5, H + 0.08, 3.3, 24, 0.16, 6.8, m.ceil, true);
  const corridorEdge = (x: number) =>
    5.2 +
    0.95 * Math.cos(0.32 * x) -
    3.22 *
      T.MathUtils.smoothstep(-x, 0.05, 2.4) *
      Math.exp(-Math.pow((x + 3.65) / 3.6, 2));
  // Continuous surface normals carry the soft ceiling bounce around the bend.
  function curvedFinish(
    bottom: number,
    top: number,
    inset: number,
    material: T.Material,
  ) {
    const positions: number[] = [],
      uvs: number[] = [],
      indices: number[] = [];
    let run = 0;
    for (let i = 0; i <= 96; i++) {
      const x = -16.5 + i * 0.25,
        z = corridorEdge(x) - inset;
      if (i) run += Math.hypot(0.25, corridorEdge(x) - corridorEdge(x - 0.25));
      positions.push(x, bottom, z, x, top, z);
      uvs.push(run / 0.9, bottom / 0.92, run / 0.9, top / 0.92);
      if (i) {
        const n = i * 2;
        indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
      }
    }
    const surface = new T.BufferGeometry();
    surface.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    surface.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
    surface.setIndex(indices);
    surface.computeVertexNormals();
    piece(surface, material, 0, 0, 0);
  }
  curvedFinish(0, H, 0.06, m.wall);
  curvedFinish(0, 0.17, 0.078, m.dark);
  for (let i = 0; i < 48; i++) {
    const x = -16.5 + i * 0.5,
      a = corridorEdge(x),
      b = corridorEdge(x + 0.5);
    collision(
      x + 0.25,
      H / 2,
      (a + b) / 2,
      Math.hypot(0.5, b - a) + 0.012,
      H,
      0.12,
      -Math.atan2(b - a, 0.5),
    );
  }
  for (const x of [-16.45, 7.45])
    box(x, H / 2, 3.15, 0.15, H, 6.5, m.wall, true);
  // Let the corridor turn away in the distance, as it does in the entrance photo.
  for (let i = 0; i < 12; i++) {
    const x = -16.5 + i * 0.75,
      next = x + 0.75;
    const rise = (v: number) => 1.12 * T.MathUtils.smoothstep(-v, 7.5, 15);
    const z = (rise(x) + rise(next)) * 0.5,
      a = -Math.atan2(rise(next) - rise(x), 0.75);
    box(x + 0.375, H / 2, z, 0.77, H, 0.18, m.wall, true, a);
    box(x + 0.375, 0.075, z + 0.106, 0.77, 0.15, 0.04, m.dark, false, a);
  }
  const half = p.door.width / 2;
  for (const side of [-1, 1]) {
    const jamb = side < 0 ? half + 0.65 : half;
    const w = 7.5 - jamb,
      center = side * (jamb + w / 2);
    box(center, H / 2, 0, w, H, 0.18, m.wall, true);
    box(center, H / 2, -0.098, w, H, 0.014, m.plaster);
    box(center, 0.075, 0.106, w, 0.15, 0.04, m.dark);
    box(center, H - 0.055, 0.103, w, 0.047, 0.065, m.wall);
    box(center, H - 0.018, 0.125, w, 0.033, 0.089, m.ceil);
  }
  // Fixed sidelight next to the hinged leaf opens a sightline onto the workbenches.
  const sideX = -half - 0.33;
  box(sideX, 1.26, 0, 0.62, 2.5, 0.035, m.glass, true);
  box(-half - 0.65, 1.26, 0, 0.085, 2.53, 0.22, m.walnut, true);
  box(sideX, 0.065, 0, 0.65, 0.13, 0.19, m.walnut);
  box(sideX, 2.54, 0, 0.66, 0.15, 0.22, m.walnut);
  box(
    sideX,
    (H + p.door.height) / 2,
    0,
    0.66,
    H - p.door.height,
    0.18,
    m.wall,
    true,
  );
  box(
    sideX,
    1.36,
    0.022,
    0.55,
    1.03,
    0.006,
    new T.MeshStandardMaterial({
      color: "#cee0d2",
      roughness: 0.78,
      transparent: true,
      opacity: 0.19,
      depthWrite: false,
    }),
  );
  box(
    0,
    (H + p.door.height) / 2,
    0,
    p.door.width,
    H - p.door.height,
    0.2,
    m.wall,
    true,
  );
  for (const x of [-half - 0.035, half + 0.035])
    box(x, 1.27, 0, 0.1, 2.55, 0.22, m.walnut, true);
  box(0, 2.54, 0, p.door.width + 0.19, 0.15, 0.22, m.walnut);
  box(0, 0.013, 0, p.door.width, 0.026, 0.23, m.wood);
  // Warm-white wordmark, mounted clear of the plaster.
  const signX = 1.49,
    signY = 1.56;
  box(signX, signY, 0.115, 1.02, 0.78, 0.07, m.dark);
  box(signX, signY, 0.175, 1.16, 0.91, 0.095, m.dark);
  piece(
    new T.PlaneGeometry(1.13, 0.872),
    new T.MeshBasicMaterial({ map: finishes.sign, toneMapped: false }),
    signX,
    signY,
    0.224,
  );
  box(0.98, 1.14, 0.14, 0.095, 0.18, 0.08, m.dark);
  box(0.98, 1.18, 0.183, 0.055, 0.025, 0.007, m.white);
  box(2.49, 0.43, 0.35, 2.35, 0.09, 0.44, m.wood, true);
  for (const x of [1.44, 3.52])
    box(x, 0.2, 0.35, 0.07, 0.42, 0.39, m.wood, true);
  box(2.49, 0.14, 0.34, 2.12, 0.05, 0.35, m.wood);
  for (const x of [-15.7, -12.4, -9.15, -5.9, -2.65, 0.62, 3.89, 6.7]) {
    rod(x, H - 0.012, 2.76, 0.084, 0.025, m.metal);
    rod(x, H - 0.029, 2.76, 0.062, 0.015, m.glow);
  }
  // Open office floor, with wood laid along the circulation route.
  box(
    0,
    -0.09,
    p.studioBack / 2,
    p.right - p.left,
    0.18,
    -p.studioBack,
    m.tile,
  );
  box(
    0,
    0.004,
    p.passageEnd / 2,
    p.aisleHalfWidth * 2,
    0.012,
    -p.passageEnd,
    m.wood,
  );
  box(
    0,
    H + 0.09,
    p.studioBack / 2,
    p.right - p.left,
    0.18,
    -p.studioBack,
    m.ceil,
    true,
  );
  box(p.right, H / 2, p.studioBack / 2, 0.15, H, -p.studioBack, m.plaster, true);
  box(p.left, H / 2, p.passageEnd / 2, 0.15, H, -p.passageEnd, m.plaster, true);
  // The recessed storage bay leaves walking space behind the desk chairs.
  const storageWall = p.left - 0.98;
  const bayDepth = p.passageEnd - p.studioBack;
  const bayZ = (p.passageEnd + p.studioBack) / 2;
  const returnX = (p.left + storageWall) / 2, returnWidth = p.left - storageWall;
  box(storageWall, H / 2, bayZ, 0.15, H, bayDepth, m.plaster, true);
  box(returnX, -0.09, bayZ, returnWidth, 0.18, bayDepth, m.tile);
  box(returnX, H + 0.09, bayZ, returnWidth, 0.18, bayDepth, m.ceil, true);
  for (const z of [p.passageEnd, p.studioBack])
    box(returnX, H / 2, z, returnWidth, H, 0.15, m.plaster, true);
  const win = courtyardWindow;
  const windowWidth = win.right - win.left, windowX = (win.left + win.right) / 2;
  for (const [left, right] of [[p.left, win.left], [win.right, p.right]])
    box((left + right) / 2, H / 2, p.studioBack, right - left, H, 0.15, m.plaster);
  box(windowX, win.sill / 2, p.studioBack, windowWidth, win.sill, 0.15, m.plaster);
  box(windowX, (win.head + H) / 2, p.studioBack, windowWidth, H - win.head, 0.15, m.plaster);
  collision(0, H / 2, p.studioBack, p.right - p.left, H, 0.15);
  const curtains = createCurtains(finishes.courtyard);
  group.add(curtains.group);
  // Glass partitions have a thin green polished edge, black shoes and visible mullions.
  const privacyFilm = new T.MeshStandardMaterial({
    color: "#c5cdc5", roughness: 0.92, transparent: true, opacity: 0.76, depthWrite: false,
  });
  const filmBottom = 0.38, filmHeight = 1.52, filmY = filmBottom + filmHeight / 2;
  function partition(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    gridded: boolean,
    frost = false,
  ) {
    const dx = x2 - x1,
      dz = z2 - z1,
      len = Math.hypot(dx, dz),
      a = -Math.atan2(dz, dx),
      x = (x1 + x2) / 2,
      z = (z1 + z2) / 2;
    box(x, H / 2, z, len, H - 0.08, 0.035, m.glass, true, a);
    for (const h of gridded
      ? [0.055, 0.64, 1.27, 1.9, 2.50, H - 0.045]
      : [0.045, H - 0.045])
      box(
        x,
        h,
        z,
        len,
        gridded ? 0.035 : 0.028,
        0.06,
        gridded || h > H / 2 ? m.dark : m.metal,
        false,
        a,
      );
    const count = Math.ceil(len / (gridded ? 0.84 : 1.5));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      box(
        x1 + dx * t,
        H / 2,
        z1 + dz * t,
        gridded ? 0.055 : 0.014,
        H,
        0.05,
        gridded ? m.dark : m.edge,
        false,
        a,
      );
    }
    if (frost) box(x, filmY, z, len, filmHeight, 0.038, privacyFilm, false, a);
  }
  const aisle = p.aisleHalfWidth,
    split = p.passageEnd,
    lounge = p.lounge,
    offices = p.offices;
  const { dividerX, doorWidth, doorHeight, aisleDoorZ, loungeDoorX } = offices;
  partition(aisle, lounge.back, loungeDoorX, lounge.back, false, true);
  partition(loungeDoorX + doorWidth, lounge.back, p.right, lounge.back, false, true);
  partition(dividerX, lounge.back, dividerX, split, false, true);
  partition(aisle, lounge.back, aisle, aisleDoorZ, false, true);
  partition(aisle, aisleDoorZ - doorWidth, aisle, split, false, true);
  // The short return closes the back of the aisle office against the existing meeting-room wall.
  box((aisle + p.meeting.left) / 2, H / 2, split, p.meeting.left - aisle, H, 0.12, m.plaster, true);
  const transomY = (H + doorHeight) / 2;
  box(aisle, transomY, aisleDoorZ - doorWidth / 2, 0.032, H - doorHeight, doorWidth, m.glass, true);
  box(loungeDoorX + doorWidth / 2, transomY, lounge.back, doorWidth, H - doorHeight, 0.032, m.glass, true);
  box(aisle, H - 0.023, aisleDoorZ - doorWidth / 2, 0.06, 0.046, doorWidth, m.dark);
  box(loungeDoorX + doorWidth / 2, H - 0.023, lounge.back, doorWidth, 0.046, 0.06, m.dark);
  const bayWidth = -aisle - p.left;
  box(p.left + bayWidth / 2, H / 2, split, bayWidth, H, 0.14, m.plaster, true);
  box(
    p.left + bayWidth / 2,
    0.065,
    split + 0.077,
    bayWidth,
    0.13,
    0.025,
    m.seat,
  );
  box(-aisle, H - 0.135, split / 2, 0.21, 0.27, -split, m.ceil);
  const mt = p.meeting;
  const roomWidth = p.right - mt.left;
  box(mt.left + roomWidth / 2, H / 2, mt.front, roomWidth, H, 0.12, m.plaster, true);
  partition(mt.left, mt.front, mt.left, mt.entryNear, true);
  partition(mt.left, mt.entryFar, mt.left, mt.back, true);
  // The framed glass panel slides along the fixed overhead track.
  box(meetingDoor.x, H - 0.048, (mt.entryFar + mt.front) / 2, 0.12, 0.095, mt.front - mt.entryFar, m.dark);
  const meetingLeaf = new T.Group();
  meetingLeaf.position.set(meetingDoor.x, 0, meetingDoor.closedZ);
  const leafWidth = meetingDoor.width;
  doorBox(0, H / 2, 0, 0.034, H - 0.12, leafWidth, m.glass, meetingLeaf);
  for (const y of [0.055, 0.64, 1.27, 1.9, 2.50, H - 0.095])
    doorBox(0, y, 0, 0.056, 0.035, leafWidth, m.dark, meetingLeaf);
  for (const z of [-leafWidth / 2 + 0.025, 0, leafWidth / 2 - 0.025])
    doorBox(0, (H - 0.08) / 2, z, 0.055, H - 0.08, 0.05, m.dark, meetingLeaf);
  const handleZ = -leafWidth / 2 + meetingDoor.handleInset;
  for (const side of [-1, 1]) {
    doorBox(side * 0.077, 1.09, handleZ, 0.029, 0.26, 0.03, m.dark, meetingLeaf);
    for (const y of [0.975, 1.205])
      doorBox(side * 0.046, y, handleZ, 0.065, 0.024, 0.025, m.dark, meetingLeaf);
  }
  group.add(meetingLeaf);
  // Pink zebra blinds and black window frames along the far elevation.
  const paneWidth = windowWidth / win.panes;
  for (let i = 0; i < 7; i++) {
    const x = p.left + (i + 0.5) * paneWidth, z = win.z;
    if (x > win.right) {
      box(x, 1.85, z, paneWidth, 2.06, 0.05, m.blue);
      for (let k = 0; k < 20; k++)
        box(x, 0.89 + k * 0.1, z + 0.034, paneWidth - 0.035,
          0.087, 0.025, k % 2 ? m.blinds : m.pink);
    }
    box(x + paneWidth / 2, 1.85, z + 0.06, 0.045, 2.12, 0.065, m.dark);
    for (const y of [0.81, 1.54, 2.89])
      box(x, y, z + 0.07, paneWidth, 0.043, 0.07, m.dark);
  }
  const shadeCanvas = document.createElement("canvas");
  shadeCanvas.width = shadeCanvas.height = 64;
  const sc = shadeCanvas.getContext("2d")!,
    grad = sc.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(22,17,14,.40)");
  grad.addColorStop(0.65, "rgba(22,17,14,.18)");
  grad.addColorStop(1, "rgba(22,17,14,0)");
  sc.fillStyle = grad;
  sc.fillRect(0, 0, 64, 64);
  const shade = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadeCanvas),
    transparent: true,
    depthWrite: false,
  });
  function shadow(x: number, z: number, w: number, d: number) {
    piece(new T.PlaneGeometry(w, d), shade, x, 0.018, z, 0, -Math.PI / 2);
  }
  function chair(x: number, z: number, a: number, headrest = false, sledBase = false) {
    const area = locationAt(x, z);
    const swivel = area === "Meeting room" ? new T.Group() : undefined;
    seats.push({ x, z, yaw: -a, height: 0.528, area, sofa: false, swivel });
    const roomGeometry = bits;
    if (swivel) bits = new Map();

    const local = (lx: number, lz: number) => [
      x + Math.cos(a) * lx + Math.sin(a) * lz,
      z - Math.sin(a) * lx + Math.cos(a) * lz,
    ];
    const b = (
      lx: number,
      y: number,
      lz: number,
      w: number,
      h: number,
      d: number,
      mat: T.Material,
    ) => {
      const [xx, zz] = local(lx, lz);
      box(xx, y, zz, w, h, d, mat, false, a);
    };
    b(0, 0.475, 0, 0.49, 0.105, 0.48, m.seat);
    // A mesh sling curves around the sitter; the perimeter follows the same profile.
    const sling = new T.PlaneGeometry(0.47, 0.55, 12, 9);
    const back = (xx: number, yy: number) =>
      0.217 +
      0.087 * (yy + 0.27) -
      0.078 * Math.pow(xx / 0.235, 2) -
      0.033 * Math.exp(-36 * (yy + 0.08) ** 2);
    const vertex = sling.getAttribute("position");
    for (let i = 0; i < vertex.count; i++) {
      const xx = vertex.getX(i),
        yy = vertex.getY(i);
      vertex.setZ(i, back(xx, yy));
    }
    sling.computeVertexNormals();
    piece(sling, m.mesh, x, 0.8, z, a);
    const corners: T.Vector3[] = [];
    for (const [xx, yy] of [
      [-0.218, -0.245],
      [-0.226, 0.2],
      [-0.208, 0.26],
      [0, 0.269],
      [0.208, 0.26],
      [0.226, 0.2],
      [0.218, -0.245],
      [0, -0.263],
    ]) {
      corners.push(new T.Vector3(xx, yy, back(xx, yy)));
    }
    const frame = new T.TubeGeometry(
      new T.CatmullRomCurve3(corners, true, "centripetal"),
      34,
      0.016,
      6,
      true,
    );
    piece(frame, m.seat, x, 0.8, z, a);
    if (headrest) {
      b(0, 1.075, 0.24, 0.055, 0.14, 0.04, m.seat);
      const pad = new RoundedBoxGeometry(0.35, 0.16, 0.09, 3, 0.04);
      const [hx, hz] = local(0, 0.24);
      piece(pad, m.mesh, hx, 1.175, hz, a, -0.12);
    }
    for (const sx of [-0.232, 0.232]) {
      b(sx, 0.62, 0.02, 0.035, 0.21, 0.035, m.metal);
      b(sx, 0.705, 0, 0.064, 0.04, 0.28, m.dark);
    }
    if (swivel) {
      // Only the upholstery, back and armrests turn on the chair's central post.
      swivel.position.set(x, 0, z);
      swivel.rotation.y = a;
      for (const [material, parts] of bits) {
        const geometry = mergeGeometries(parts)!.translate(-x, 0, -z).rotateY(-a);
        const mesh = new T.Mesh(geometry, material);
        mesh.castShadow = mesh.receiveShadow = true;
        swivel.add(mesh);
        parts.forEach(part => part.dispose());
      }
      group.add(swivel);
      bits = roomGeometry;
    }
    if (sledBase) {
      for (const side of [-0.22, 0.22]) {
        b(side, 0.24, -0.19, 0.028, 0.44, 0.034, m.metal);
        b(side, 0.037, 0, 0.028, 0.03, 0.42, m.metal);
      }
      b(0, 0.037, 0.195, 0.46, 0.03, 0.03, m.metal);
    } else {
      rod(x, 0.26, z, 0.045, 0.34, m.metal);
      for (let i = 0; i < 5; i++) {
      const aa = i * Math.PI * 0.4;
      box(
        x + Math.sin(aa) * 0.12,
        0.11,
        z + Math.cos(aa) * 0.12,
        0.044,
        0.04,
        0.29,
        m.metal,
        false,
        aa,
      );
      rod(
        x + Math.sin(aa) * 0.25,
        0.063,
        z + Math.cos(aa) * 0.25,
        0.036,
        0.07,
        m.dark,
      );
      }
    }
    collision(x, 0.51, z, 0.53, 1.02, 0.54, a);
    shadow(x, z, 1.02, 0.93);
  }
  function display(x: number, y: number, z: number, width: number, height: number, yaw: number, tilt = 0) {
    const pane = new T.PlaneGeometry(width, height);
    // Keep the wordmark proportional on panels with different aspect ratios.
    const uv = pane.getAttribute("uv");
    const verticalScale = (height / width) * (16 / 9);
    for (let i = 0; i < uv.count; i++) uv.setY(i, 0.5 + (uv.getY(i) - 0.5) * verticalScale);
    piece(pane, m.screen, x, y, z, yaw, tilt);
  }
  const workstation = workstationBuilder(piece, m, finishes.courtyard.image);
  const deskRoles = ["developer", "editor", "designer"] as const;
  let monitorCount = 0;
  function bench(
    x: number,
    z: number,
    width: number,
    length: number,
    places: number,
    front = false,
  ) {
    const frame = front ? m.dark : m.desk;
    box(x, 0.752, z, width, 0.045, length, m.desk, true);
    for (const side of [-1, 1]) {
      box(
        x + side * (width / 2 - 0.055),
        0.695,
        z,
        0.06,
        0.08,
        length - 0.03,
        frame,
      );
      for (const end of [-1, 0, 1])
        box(
          x + side * (width / 2 - 0.055),
          0.36,
          z + end * (length / 2 - 0.065),
          0.06,
          0.72,
          0.07,
          frame,
        );
    }
    for (const end of [-1, 1])
      box(
        x,
        front ? 0.69 : 0.055,
        z + end * (length / 2 - 0.065),
        width - 0.07,
        0.075,
        0.07,
        frame,
      );
    box(x, 0.94, z, 0.015, 0.32, length * 0.78, front ? m.smoked : m.sand);
    for (const offset of [-0.31, 0.31])
      box(x, 0.795, z + offset * length, 0.065, 0.055, 0.11, m.metal);
    collision(x, 0.38, z, width, 0.76, length);
    shadow(x, z, width + 1, length + 0.75);
    for (const side of [-1, 1]) {
      for (let i = 0; i < places; i++) {
        const zz = z + ((i + 0.5) / places - 0.5) * length;
        const xx = x + side * width * 0.25;
        let placePaper = true;
        if ((i + (side + 1) / 2) % 3 === 1) {
          box(xx, 0.797, zz, 0.24, 0.022, 0.36, m.metal);
          const lidX = xx - side * 0.125;
          const tilt = 0.15;
          piece(
            new T.BoxGeometry(0.018, 0.25, 0.36),
            m.dark,
            lidX,
            0.918,
            zz,
            0,
            0,
            side * tilt,
          );
          display(lidX + side * 0.01 * Math.cos(tilt), 0.918 + 0.01 * Math.sin(tilt), zz,
            0.34, 0.222, side * Math.PI / 2, -tilt);
        } else if (!front || i % 2 === 0) {
          const role = deskRoles[monitorCount++ % deskRoles.length];
          workstation(xx, zz, side, role, length / places);
          placePaper = role !== "developer";
        }
        if (placePaper) box(
          xx + side * 0.06,
          0.786,
          zz + 0.34,
          0.21,
          0.015,
          0.25,
          m.paper,
          false,
          0.12 * side,
        );
        const pull = i === 0 && side === 1 ? 0.19 : 0;
        chair(
          x + side * (width / 2 + 0.29 + pull),
          zz,
          (side * Math.PI) / 2 + pull * 1.35,
          true,
        );
      }
    }
  }
  addWorkspaceFixtures(storageWall, finishes, m, box, piece, rod);
  const fb = p.frontBench,
    rear = p.rearBenches;
  bench(fb.x, fb.z, fb.width, fb.length, 5, true);
  for (const x of rear.xs) bench(x, rear.z, rear.width, rear.length, 3);
  rod(fb.x + 0.46, 0.895, -1.51, 0.041, 0.236, m.teal);
  rod(fb.x + 0.46, 1.031, -1.51, 0.025, 0.04, m.teal);
  const printerZ = fb.z + fb.length / 5;
  box(fb.x - 0.28, 0.91, printerZ, 0.41, 0.27, 0.49, m.dark);
  box(fb.x - 0.28, 1.05, printerZ, 0.39, 0.019, 0.47, m.seat);
  const cabinetX = p.left + 0.31,
    cabinetZ = split + 0.72;
  box(cabinetX, 0.89, cabinetZ, 0.52, 1.78, 0.96, m.desk, true);
  for (const side of [-1, 1]) {
    box(
      cabinetX + 0.268,
      0.9,
      cabinetZ + side * 0.237,
      0.017,
      1.72,
      0.468,
      m.desk,
    );
    box(
      cabinetX + 0.29,
      0.96,
      cabinetZ + side * 0.055,
      0.034,
      0.16,
      0.02,
      m.dark,
    );
  }
  rod(cabinetX, 1.81, cabinetZ, 0.065, 0.06, m.dark);
  rod(cabinetX, 1.94, cabinetZ, 0.035, 0.21, m.brass, 0.097);
  // Conference table on two white rectangular end frames.
  const { tableX, tableZ, tableWidth, tableLength } = mt;
  const tabletop = new T.MeshStandardMaterial({ color: "#817e76", roughness: 0.5 });
  // Both desks face the lounge. The glass divider runs between the adjoining desks.
  const officeWall = new T.MeshStandardMaterial({ color: "#aaa8a2", roughness: 0.9 });
  const deskZ = split + 1.16;
  for (const [left, right] of [[aisle, dividerX], [dividerX, p.right]]) {
    const x = (left + right) / 2;
    box(x, H / 2, split + 0.078, right - left - 0.045, H - 0.04, 0.022, officeWall);
    for (let rib = left + 0.04; rib < right - 0.02; rib += 0.038)
      box(rib, H / 2, split + 0.093, 0.012, H - 0.04, 0.014, officeWall);
    box(x, 0.755, deskZ, 1.55, 0.036, 0.71, tabletop);
    box(x, 0.53, deskZ - 0.18, 1.43, 0.34, 0.032, m.desk);
    for (const side of [-1, 1])
      for (const end of [-1, 1])
        box(x + side * 0.718, 0.37, deskZ + end * 0.30, 0.045, 0.74, 0.045, m.desk);
    box(x + 0.52, 0.33, deskZ, 0.42, 0.62, 0.55, officeWall);
    collision(x, 0.38, deskZ, 1.55, 0.76, 0.71);
    shadow(x, deskZ, 1.94, 1.24);
    const chairZ = deskZ - 0.73;
    box(x, 0.46, chairZ, 0.52, 0.11, 0.5, m.dark);
    piece(new RoundedBoxGeometry(0.49, 0.68, 0.11, 3, 0.045), m.dark, x, 0.83, chairZ - 0.20, 0, -0.09);
    piece(new RoundedBoxGeometry(0.43, 0.16, 0.14, 3, 0.048), m.dark, x, 1.2, chairZ - 0.24);
    for (const side of [-0.25, 0.25]) {
      box(x + side, 0.56, chairZ, 0.032, 0.2, 0.042, m.metal);
      box(x + side, 0.655, chairZ, 0.061, 0.047, 0.28, m.dark);
    }
    rod(x, 0.25, chairZ, 0.04, 0.34, m.metal);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      box(x + Math.sin(a) * 0.13, 0.09, chairZ + Math.cos(a) * 0.13, 0.045, 0.06, 0.30, m.dark, false, a);
    }
    collision(x, 0.6, chairZ, 0.55, 1.2, 0.55);
    for (const side of [-0.38, 0.38])
      chair(x + side, deskZ + 0.69, 0, false, true);
    box(x - 0.37, 0.784, deskZ, 0.22, 0.016, 0.29, m.paper, false, 0.15);
    rod(x + 0.51, 0.89, deskZ - 0.18, 0.031, 0.23, left === aisle ? m.teal : m.metal);
    const ventZ = deskZ + 0.34;
    for (let i = 0; i < 4; i++) {
      rod(x, H - 0.011 - i * 0.005, ventZ, 0.16 - i * 0.03, 0.012, m.metal);
      rod(x, H - 0.016 - i * 0.005, ventZ, 0.144 - i * 0.03, 0.012, m.ceil);
    }
    box(x - 0.55, H - 0.018, deskZ, 0.027, 0.023, 2.4, m.glow);
  }
  const storageX = p.right - 0.32, storageZ = split + 0.45;
  box(storageX, 1.04, storageZ, 0.46, 2.08, 0.68, officeWall, true);
  for (const side of [-1, 1]) {
    box(storageX - 0.24, 1.04, storageZ + side * 0.17, 0.016, 2.03, 0.33, officeWall);
    box(storageX - 0.254, 1.08, storageZ + side * 0.059, 0.025, 0.14, 0.02, m.dark);
  }
  box(tableX, 0.748, tableZ, tableWidth, 0.044, tableLength, tabletop);
  for (const end of [-1, 1]) {
    const z = tableZ + end * (tableLength / 2 - 0.096);
    for (const side of [-1, 1])
      box(tableX + side * (tableWidth / 2 - 0.056), 0.37, z, 0.045, 0.72, 0.065, m.desk);
    box(tableX, 0.032, z, tableWidth - 0.07, 0.052, 0.065, m.desk);
  }
  collision(tableX, 0.385, tableZ, tableWidth, 0.77, tableLength);
  shadow(tableX, tableZ, tableWidth + 0.9, tableLength + 0.8);
  for (let i = 0; i < 4; i++) {
    const z = tableZ + ((i + 0.5) / 4 - 0.5) * tableLength;
    for (const side of [-1, 1])
      chair(tableX + side * (tableWidth / 2 + 0.27), z, side * Math.PI / 2, true);
    rod(tableX, 0.773, z, 0.045, 0.006, m.desk);
    box(tableX, 0.777, z + 0.015, 0.022, 0.003, 0.009, m.dark);
  }
  // Media cabinet against the solid end wall, opposite the blind.
  const tvX = tableX, cabinetFace = mt.front - 0.49;
  box(tvX, 0.35, mt.front - 0.28, 1.7, 0.65, 0.43, m.desk, true);
  for (const side of [-1, 0, 1]) {
    const x = tvX + side * 0.55;
    box(x, 0.35, cabinetFace - 0.02, 0.542, 0.595, 0.028, m.desk);
    box(x + 0.19, 0.48, cabinetFace - 0.045, 0.017, 0.117, 0.025, m.dark);
  }
  box(tvX + 1.08, 0.34, mt.front - 0.28, 0.39, 0.65, 0.42, tabletop, true);
  box(tvX, 1.14, mt.front - 0.26, 1.46, 0.825, 0.045, m.dark);
  const tvScreen = new T.Mesh(new T.PlaneGeometry(1.42, 0.785), m.screen.clone());
  tvScreen.position.set(tvX, 1.14, mt.front - 0.285);
  tvScreen.rotation.y = Math.PI;
  group.add(tvScreen);
  for (const side of [-1, 1])
    box(tvX + side * 0.52, 0.709, mt.front - 0.26, 0.06, 0.067, 0.22, m.dark);
  box(tvX + 0.68, H - 0.24, mt.front - 0.33, 0.39, 0.19, 0.29, m.desk);
  box(tvX + 0.76, H - 0.24, mt.front - 0.481, 0.09, 0.08, 0.014, m.dark);
  box(tvX + 0.68, H - 0.073, mt.front - 0.33, 0.065, 0.15, 0.065, m.metal);
  // Paired amber pendants at the window end.
  for (const side of [-1, 1]) {
    const x = tableX + side * 0.16, z = tableZ - 1.25, y = 2.03 + side * 0.09;
    rod(x, H - 0.024, z, 0.058, 0.048, m.brass);
    rod(x, (H + y + 0.14) / 2, z, 0.006, H - y - 0.14, m.dark);
    rod(x, y + 0.12, z, 0.028, 0.07, m.brass);
    piece(new T.CylinderGeometry(0.042, 0.104, 0.17, 20, 1, true), m.glass, x, y, z);
    rod(x, y - 0.012, z, 0.026, 0.081, m.warm);
  }
  for (const z of [mt.entryNear - 0.12, tableZ - 0.74]) {
    box(tableX, H - 0.012, z, 0.43, 0.024, 0.43, m.desk);
    for (let i = 0; i < 3; i++) {
      const size = 0.35 - i * 0.095;
      box(tableX, H - 0.028 - i * 0.01, z, size, 0.016, size, m.dark);
      box(tableX, H - 0.035 - i * 0.01, z, size - 0.029, 0.013, size - 0.029, m.desk);
    }
  }
  // Looking in from the aisle, the sofa follows the right-hand wall.
  const { sofaX, sofaZ } = p.lounge;
  for (const offset of [-0.72, 0, 0.72])
    seats.push({ x: sofaX + offset, z: sofaZ - 0.22, yaw: 0, height: 0.49, area: "Lounge", sofa: true });
  box(sofaX, 0.028, -1.67, 2.88, 0.018, 1.65, m.sand);
  box(sofaX, 0.245, sofaZ, 2.86, 0.38, 0.87, m.sofa, true);
  box(sofaX, 0.55, -0.255, 2.88, 0.71, 0.235, m.sofa, true);
  for (const side of [-1, 1])
    box(sofaX + side * 1.38, 0.46, sofaZ, 0.19, 0.43, 0.93, m.sofa, true);
  box(sofaX, 0.438, sofaZ - 0.06, 2.63, 0.104, 0.71, m.sofa);
  const weave = document.createElement("canvas");
  weave.width = weave.height = 64;
  const wg = weave.getContext("2d")!;
  wg.fillStyle = "#b3a99a";
  wg.fillRect(0, 0, 64, 64);
  wg.strokeStyle = "#615f56";
  wg.lineWidth = 7;
  for (let i = -64; i < 96; i += 32) {
    wg.beginPath();
    wg.moveTo(i, 0);
    for (let y = 0; y < 64; y += 16) {
      wg.lineTo(i + y, y + 16);
      wg.lineTo(i + y + 16, y + 16);
    }
    wg.stroke();
  }
  const textile = new T.CanvasTexture(weave);
  textile.colorSpace = T.SRGBColorSpace;
  textile.wrapS = textile.wrapT = T.RepeatWrapping;
  textile.repeat.set(2, 2);
  const cushion = new T.MeshStandardMaterial({ map: textile, roughness: 0.98 });
  for (const side of [-1, 1])
    piece(
      new RoundedBoxGeometry(0.48, 0.47, 0.14, 3, 0.075),
      cushion,
      sofaX + side * 0.85,
      0.695,
      -0.49,
      side * 0.1,
      0.18,
      side * 0.075,
    );
  shadow(sofaX, sofaZ, 3.45, 1.5);
  const tx = p.right - 0.57,
    tz = -2.29;
  const top = new T.CylinderGeometry(1, 1, 0.034, 36);
  top.scale(0.35, 1, 0.48);
  piece(top, m.dark, tx, 0.44, tz);
  const ring = new T.TorusGeometry(1, 0.033, 8, 40);
  ring.rotateX(Math.PI / 2);
  ring.scale(0.32, 0.47, 0.44);
  piece(ring, m.dark, tx, 0.045, tz);
  for (const z of [-0.36, 0.36]) rod(tx, 0.235, tz + z, 0.016, 0.38, m.dark);
  box(tx, 0.47, tz, 0.16, 0.025, 0.235, m.paper, false, -0.1);
  collision(tx, 0.23, tz, 0.7, 0.46, 0.96);
  rod(tx, 0.245, -1.31, 0.26, 0.48, m.seat);
  collision(tx, 0.245, -1.31, 0.52, 0.49, 0.52);
  function plant(x: number, z: number) {
    rod(x, 0.26, z, 0.26, 0.48, m.sand, 0.22);
    collision(x, 0.33, z, 0.5, 0.65, 0.5);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4,
        h = 0.7 + (i % 4) * 0.1;
      rod(
        x + Math.cos(a) * 0.1,
        h / 2,
        z + Math.sin(a) * 0.1,
        0.014,
        h,
        m.leaf,
      );
      const geo = new T.PlaneGeometry(0.25, 0.51, 4, 8),
        v = geo.getAttribute("position");
      for (let k = 0; k < v.count; k++) {
        const u = T.MathUtils.clamp((v.getY(k) + 0.255) / 0.51, 0, 1);
        v.setX(
          k,
          v.getX(k) * (0.045 + 0.95 * Math.pow(Math.sin(Math.PI * u), 0.72)),
        );
        v.setZ(k, u * u * 0.17 + Math.abs(v.getX(k)) * 0.3);
      }
      geo.computeVertexNormals();
      piece(
        geo,
        i % 2 ? m.leaf : m.lightLeaf,
        x + Math.cos(a) * 0.17,
        h,
        z + Math.sin(a) * 0.17,
        -a + 0.65,
        0.37,
      );
    }
    shadow(x, z, 0.92, 0.92);
  }
  plant(-1.33, -0.52);
  // One recessed tray with five staggered glass jars over the front bench.
  for (const sx of [p.left + 0.26, -aisle - 0.21])
    box(sx, H - 0.07, fb.z, 0.27, 0.14, -split - 0.27, m.ceil);
  for (const z of [-0.24, split + 0.25])
    box(
      p.left + bayWidth / 2,
      H - 0.07,
      z,
      bayWidth - 0.34,
      0.14,
      0.28,
      m.ceil,
    );
  for (let i = 0; i < 5; i++) {
    const z = fb.z + (i - 2) * 0.36,
      y = i % 2 ? 2.23 : 2.06;
    rod(fb.x, H - 0.028, z, 0.069, 0.055, m.dark);
    rod(fb.x, (H + y + 0.18) / 2, z, 0.006, H - y - 0.18, m.dark);
    rod(fb.x, y + 0.135, z, 0.023, 0.11, m.brass);
    const jar = new T.LatheGeometry(
      [
        [0.068, -0.108],
        [0.087, -0.102],
        [0.092, -0.066],
        [0.089, 0.038],
        [0.077, 0.087],
        [0.035, 0.101],
      ].map(([r, h]) => new T.Vector2(r, h)),
      24,
    );
    piece(jar, m.glass, fb.x, y, z);
    rod(fb.x, y - 0.01, z, 0.019, 0.093, m.warm);
    rod(fb.x, y + 0.084, z, 0.043, 0.03, m.brass);
  }
  box(0.64, H - 0.025, split / 2, 0.034, 0.035, -split - 0.25, m.glow);
  for (const [x, z] of [
    [-4.7, -1.9],
    [-4.7, -4.55],
    [2.28, -1.75],
    [4.74, -1.73],
    [2.94, -4.94],
    [-3.2, -7.25],
    [0.4, -11.2],
    [3.6, -8.72],
  ]) {
    box(x, H - 0.018, z, 0.15, 0.032, 0.15, m.metal);
    box(x, H - 0.037, z, 0.123, 0.012, 0.123, m.glow);
  }
  for (const x of rear.xs) {
    box(x, 2.39, rear.z, 0.098, 0.08, 1.3, m.dark);
    box(x, 2.345, rear.z, 0.08, 0.012, 1.26, m.glow);
    for (const zz of [-0.54, 0.54])
      rod(x, 2.74, rear.z + zz, 0.006, 0.64, m.dark);
  }
  for (const [mat, list] of bits) {
    const geometry = mergeGeometries(list)!;
    for (const g of list) g.dispose();
    const mesh = new T.Mesh(geometry, mat);
    mesh.castShadow =
      !mat.transparent &&
      ![m.wall, m.plaster, m.ceil, m.tile, m.hallTile].some(
        (shell) => shell === mat,
      );
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  // Replace the pivot child with a GLB while retaining hinge, physics and interaction.
  door.position.set(-half, 0, 0);
  function doorBox(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: T.Material,
    pivot = door,
  ) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = !mat.transparent;
    mesh.receiveShadow = true;
    pivot.add(mesh);
  }
  doorBox(half, 1.25, 0, p.door.width, 2.5, 0.038, m.glass);
  doorBox(
    half,
    0.93,
    0,
    p.door.width - 0.05,
    0.49,
    0.042,
    new T.MeshStandardMaterial({
      color: "#c6d1c9",
      transparent: true,
      opacity: 0.31,
      depthWrite: false,
    }),
  );
  for (const x of [0.012, p.door.width - 0.012])
    doorBox(x, 1.25, 0, 0.025, 2.5, 0.05, m.edge);
  for (const y of [0.035, 2.47])
    doorBox(half, y, 0, p.door.width, 0.055, 0.062, m.metal);
  for (const side of [-1, 1]) {
    for (const y of [0.87, 1.37])
      doorBox(p.door.width - 0.15, y, side * 0.05, 0.037, 0.036, 0.1, m.metal);
  }
  for (const side of [-1, 1]) {
    const pull = new T.Mesh(
      new T.CylinderGeometry(0.025, 0.025, 0.76, 20),
      m.metal,
    );
    pull.position.set(p.door.width - 0.15, 1.18, 0.1 * side);
    pull.castShadow = true;
    door.add(pull);
  }
  for (const y of [0.25, 2.26]) doorBox(0.037, y, 0, 0.1, 0.16, 0.083, m.metal);
  group.add(door);
  function officeLeaf(x: number, z: number) {
    const pivot = new T.Group();
    pivot.position.set(x, 0, z);
    pivot.rotation.y = Math.PI / 2;
    doorBox(doorWidth / 2, doorHeight / 2, 0, doorWidth - 0.012, doorHeight - 0.024, 0.018, m.glass, pivot);
    doorBox(doorWidth / 2, filmY, 0, doorWidth - 0.014, filmHeight, 0.021, privacyFilm, pivot);
    for (const y of [0.065, doorHeight - 0.055])
      doorBox(0.095, y, 0, 0.18, 0.082, 0.052, m.metal, pivot);
    for (const side of [-1, 1]) {
      doorBox(doorWidth - 0.105, 1.07, side * 0.071, 0.028, 0.33, 0.028, m.metal, pivot);
      for (const y of [0.93, 1.21])
        doorBox(doorWidth - 0.105, y, side * 0.038, 0.025, 0.022, 0.075, m.metal, pivot);
    }
    group.add(pivot);
    return pivot;
  }
  const remote = new T.Group();
  doorBox(0, 0, 0, 0.054, 0.019, 0.151, m.dark, remote);
  const powerButton = new T.Mesh(new T.CylinderGeometry(0.009, 0.009, 0.006, 12),
    new T.MeshStandardMaterial({ color: 0xf1513c }));
  powerButton.position.set(0, 0.012, -0.043);
  remote.add(powerButton);
  for (const z of [-0.012, 0.018, 0.048])
    doorBox(0, 0.011, z, 0.032, 0.005, 0.011, m.metal, remote);
  remote.position.set(tableX - tableWidth / 2 + 0.12, 0.781, tableZ + 1.25);
  group.add(remote);
  const aisleLeaf = officeLeaf(aisle, aisleDoorZ);
  officeLeaf(loungeDoorX, lounge.back);
  collision(loungeDoorX, doorHeight / 2, lounge.back - doorWidth / 2, 0.035, doorHeight, doorWidth);
  return {
    group,
    door,
    aisleLeaf,
    meetingLeaf,
    tvScreen,
    remote,
    powerButton,
    curtains,
    obstacles,
    seats,
    dispose() {
      const mats = new Set<T.Material>(),
        textures = new Set<T.Texture>();
      group.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          mats.add(o.material);
        }
      });
      for (const mat of mats) {
        for (const v of Object.values(mat))
          if (v instanceof T.Texture) textures.add(v);
        mat.dispose();
      }
      for (const tx of textures) tx.dispose();
    },
  };
}
