import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { makeMaterials, type Finishes } from "./materials";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { plan as p, type Obstacle } from "./plan";

export function buildOffice(finishes: Finishes) {
  const group = new T.Group(),
    door = new T.Group(),
    m = makeMaterials(finishes),
    obstacles: Obstacle[] = [];
  const bits = new Map<T.Material, T.BufferGeometry[]>(),
    matrix = new T.Matrix4(),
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
      (mat === m.seat || mat === m.desk || mat === m.sand) &&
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
  box(0, 0.004, p.passageEnd / 2, 2.68, 0.012, -p.passageEnd, m.wood);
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
  for (const x of [p.left, p.right])
    box(x, H / 2, p.studioBack / 2, 0.15, H, -p.studioBack, m.wall, true);
  box(0, H / 2, p.studioBack, p.right - p.left, H, 0.15, m.wall, true);
  // Glass partitions have a thin green polished edge, black shoes and visible mullions.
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
      ? [0.055, 1.03, 2.05, H - 0.045]
      : [0.045, H - 0.045])
      box(
        x,
        h,
        z,
        len,
        gridded ? 0.055 : 0.028,
        0.06,
        gridded ? m.dark : m.metal,
        false,
        a,
      );
    const count = Math.ceil(len / (gridded ? 1.2 : 1.5));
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
    if (frost) {
      const mat = new T.MeshStandardMaterial({
        color: "#c3d0cb",
        roughness: 0.8,
        transparent: true,
        opacity: 0.53,
        depthWrite: false,
      });
      box(x, 1.04, z, len, 0.88, 0.038, mat, false, a);
    }
  }
  partition(1.48, -0.15, 1.48, -4.9, false, true);
  const mt = p.meeting;
  partition(mt.left, mt.front, p.right, mt.front, true);
  partition(mt.left, mt.front, mt.left, mt.entryNear, true);
  partition(mt.left, mt.entryFar, mt.left, mt.back, true);
  // Pink zebra blinds and black window frames along the far elevation.
  for (let i = 0; i < 9; i++) {
    const x = -5.46 + i * 1.36;
    box(x, 1.78, -18.89, 1.28, 2.1, 0.05, m.blue);
    for (let k = 0; k < 18; k++)
      box(
        x,
        0.79 + k * 0.111,
        -18.83,
        1.25,
        0.077,
        0.03,
        k % 2 === 0 ? m.blinds : m.pink,
      );
    box(x + 0.667, 1.76, -18.82, 0.045, 2.16, 0.085, m.dark);
    box(x, 2.87, -18.83, 1.34, 0.07, 0.12, m.dark);
  }
  // Side glazing over the rear row catches the afternoon sky through rose blinds.
  for (let i = 0; i < 6; i++) {
    const z = -7.85 - i * 1.63,
      x = p.left + 0.1;
    box(x, 1.83, z, 0.045, 1.89, 1.56, m.blue);
    for (let k = 0; k < 15; k++)
      box(
        x + 0.034,
        1.01 + k * 0.115,
        z,
        0.026,
        0.087,
        1.53,
        k % 2 ? m.pink : m.blinds,
      );
    box(x + 0.055, 1.83, z + 0.795, 0.068, 1.99, 0.045, m.dark);
    box(x + 0.07, 0.855, z, 0.17, 0.052, 1.59, m.sand);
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
  function chair(x: number, z: number, a: number) {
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
    for (const sx of [-0.232, 0.232]) {
      b(sx, 0.62, 0.02, 0.035, 0.21, 0.035, m.metal);
      b(sx, 0.705, 0, 0.064, 0.04, 0.28, m.dark);
    }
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
    collision(x, 0.51, z, 0.53, 1.02, 0.54, a);
    shadow(x, z, 1.02, 0.93);
  }
  function table(x: number, z: number, w: number, d: number, meeting = false) {
    box(x, 0.76, z, w, 0.075, d, meeting ? m.sand : m.desk, true);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        box(
          x + sx * (w / 2 - 0.09),
          0.36,
          z + sz * (d / 2 - 0.1),
          0.06,
          0.72,
          0.06,
          meeting ? m.dark : m.desk,
        );
    collision(x, 0.38, z, w, 0.75, d);
    shadow(x, z, w + 1, d + 0.8);
  }
  function bench(x: number, z: number) {
    table(x, z, 2.03, 3.25);
    box(x, 0.93, z, 0.04, 0.3, 3.14, m.sand);
    for (const side of [-1, 1])
      for (const v of [-0.78, 0.78]) {
        const xx = x + side * 0.39,
          zz = z + v;
        box(xx, 1.13, zz, 0.06, 0.44, 0.73, m.dark);
        box(xx + side * 0.033, 1.13, zz, 0.007, 0.39, 0.67, m.screen);
        box(xx, 0.89, zz, 0.04, 0.19, 0.07, m.metal);
        box(xx, 0.813, zz, 0.21, 0.02, 0.26, m.metal);
        box(x + side * 0.71, 0.813, zz, 0.17, 0.025, 0.44, m.seat);
        for (let row = 0; row < 4; row++)
          box(
            x + side * (0.659 + row * 0.035),
            0.829,
            zz,
            0.014,
            0.007,
            0.357,
            m.dark,
          );
        const mouse = new T.SphereGeometry(1, 10, 6);
        mouse.scale(0.054, 0.026, 0.034);
        piece(mouse, m.seat, x + side * 0.73, 0.824, zz + side * 0.34);
        if (v > 0) {
          rod(x + side * 0.61, 0.862, zz - 0.54, 0.039, 0.118, m.paper);
          rod(x + side * 0.61, 0.922, zz - 0.54, 0.032, 0.003, m.walnut);
        } else {
          box(
            x + side * 0.66,
            0.816,
            zz - 0.53,
            0.22,
            0.029,
            0.28,
            m.sand,
            false,
            0.11,
          );
          box(
            x + side * 0.66,
            0.834,
            zz - 0.53,
            0.215,
            0.009,
            0.274,
            m.paper,
            false,
            0.11,
          );
        }
        chair(x + side * 1.42, zz, (side * Math.PI) / 2);
      }
  }
  bench(-3.59, -3.0);
  bench(-3.59, -8.62);
  bench(-3.59, -15.09);
  table(mt.tableX, mt.tableZ, 1.48, 2.95, true);
  for (const side of [-1, 1])
    for (const off of [-0.87, 0.78])
      chair(mt.tableX + side * 1.06, mt.tableZ + off, (side * Math.PI) / 2);
  box(4.28, 0.808, -15.7, 0.45, 0.025, 0.32, m.paper);
  // Lounge sofa, rug, wire table, cushions and reading ottoman.
  box(4.37, 0.018, -5.2, 3.19, 0.018, 4.4, m.sand);
  box(5.38, 0.37, -5.26, 1.04, 0.47, 3.16, m.sand, true);
  box(5.84, 0.7, -5.26, 0.18, 0.72, 3.2, m.desk, true);
  for (const zz of [-6.79, -3.73])
    box(5.39, 0.58, zz, 1.09, 0.45, 0.2, m.desk, true);
  for (let i = 0; i < 3; i++) {
    box(5.36, 0.61, -6.23 + i * 0.96, 0.84, 0.15, 0.91, m.desk);
    box(5.68, 0.86, -6.23 + i * 0.96, 0.21, 0.44, 0.76, m.sand);
  }
  shadow(5.37, -5.26, 1.7, 3.65);
  rod(3.43, 0.49, -5.14, 0.53, 0.05, m.dark);
  for (let i = 0; i < 14; i++) {
    const a = i * 0.449;
    rod(
      3.43 + Math.cos(a) * 0.43,
      0.26,
      -5.14 + Math.sin(a) * 0.43,
      0.012,
      0.43,
      m.dark,
    );
  }
  rod(3.43, 0.055, -5.14, 0.46, 0.025, m.dark);
  collision(3.43, 0.27, -5.14, 1.02, 0.54, 1.02);
  rod(3.77, 0.26, -7.08, 0.36, 0.48, m.seat);
  collision(3.77, 0.26, -7.08, 0.7, 0.52, 0.7);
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
  plant(-1.46, -1.13);
  plant(5.62, -9.72);
  plant(5.59, -17.93);
  for (const z of [-3, -8.65, -15.1]) {
    // Recessed ceiling tray, pendant canopy, and return-air grille.
    for (const dx of [-1.36, 1.36])
      box(-3.59 + dx, H - 0.075, z, 0.15, 0.15, 3.9, m.ceil);
    for (const dz of [-1.92, 1.92])
      box(-3.59, H - 0.075, z + dz, 2.8, 0.15, 0.13, m.ceil);
    box(-3.59, H - 0.035, z, 1.7, 0.055, 0.13, m.dark);
    box(0.85, H - 0.014, z + 0.72, 0.53, 0.027, 0.43, m.metal);
    for (let j = 0; j < 6; j++)
      box(0.85, H - 0.031, z + 0.56 + j * 0.061, 0.42, 0.012, 0.018, m.dark);
    for (const xx of [-0.95, 2.8, 5.1]) {
      rod(xx, H - 0.02, z + 0.8, 0.079, 0.042, m.metal);
      rod(xx, H - 0.044, z + 0.8, 0.059, 0.009, m.glow);
    }
  }
  for (const z of [-3, -8.65, -15.1]) {
    for (let i = 0; i < 4; i++) {
      const xx = -4.28 + i * 0.47,
        yy = 2.23 + (i % 2) * 0.14;
      rod(xx, (H + yy) / 2, z, 0.009, H - yy, m.dark);
      rod(xx, yy, z, 0.107, 0.2, m.metal, 0.045);
      rod(xx, yy - 0.103, z, 0.088, 0.012, m.glow);
      const bulb = new T.SphereGeometry(0.041, 12, 8);
      piece(bulb, m.glow, xx, yy - 0.109, z);
    }
    box(0.12, H - 0.043, z, 0.045, 0.05, 2.48, m.warm);
  }
  for (const z of [-6, -11, -16]) {
    box(3.8, 2.63, z, 1.48, 0.08, 0.085, m.dark);
    box(3.8, 2.586, z, 1.43, 0.014, 0.07, m.glow);
    for (const xx of [3.19, 4.4]) rod(xx, 2.85, z, 0.008, 0.43, m.dark);
  }
  for (const [mat, list] of bits) {
    const geometry = mergeGeometries(list)!;
    for (const g of list) g.dispose();
    const mesh = new T.Mesh(geometry, mat);
    mesh.castShadow =
      !mat.transparent &&
      ![m.wall, m.ceil, m.tile, m.hallTile].some((shell) => shell === mat);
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
  ) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = !mat.transparent;
    mesh.receiveShadow = true;
    door.add(mesh);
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
  return {
    group,
    door,
    obstacles,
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
