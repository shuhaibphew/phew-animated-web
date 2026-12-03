import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Point = [number, number, number];
type Ring = [
  height: number,
  halfWidth: number,
  halfDepth: number,
  depthOffset?: number,
];
type Color = string;
export type VisitorPose = {
  seated: number;
  seatHeight?: number;
  hideHead?: boolean;
  remote?: { position: THREE.Vector3; yaw: number; reach: number; grip: number; press: number };
  doorReach: number;
  /** Progress through a single reach, downward pull and release. */
  curtainPull: number;
};

const C = {
  skin: "#a46d50",
  lip: "#845445",
  hair: "#302a26",
  curl: "#3c332c",
  canvas: "#9d583c",
  cuff: "#824831",
  stitch: "#c17b54",
  shirt: "#e4d7c4",
  denim: "#374748",
  hem: "#475654",
  bag: "#344239",
  strap: "#464238",
  trim: "#6a6152",
  brass: "#b79b65",
  leather: "#d3c6ae",
  sole: "#8b8477",
};

// Every ring is an elliptical cross-section in metres, listed from bottom to top.
function shell(rings: Ring[], segments = 20) {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const [height, width, depth, offset = 0] of rings) {
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      vertices.push(width * Math.sin(a), height, offset + depth * Math.cos(a));
    }
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * segments + s;
      const b = r * segments + ((s + 1) % segments);
      indices.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  const end = (rings.length - 1) * segments;
  for (let s = 1; s < segments - 1; s++) {
    indices.push(0, s + 1, s, end, end + s, end + s + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** A rigged visitor in metres, forward along -Z. Speed blends from idle (0) to walking (1). */
export function createVisitor() {
  const model = new THREE.Group();
  model.name = "Studio visitor";
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
  });
  const pieces = new Map<THREE.Group, THREE.BufferGeometry[]>();
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  const matrix = new THREE.Matrix4();
  function joint(parent: THREE.Group, at: Point = [0, 0, 0]) {
    const node = new THREE.Group();
    node.position.set(...at);
    parent.add(node);
    return node;
  }
  function add(
    parent: THREE.Group,
    geometry: THREE.BufferGeometry,
    color: Color,
    at: Point = [0, 0, 0],
    scale: Point = [1, 1, 1],
    rotation: Point = [0, 0, 0],
  ) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    g.deleteAttribute("uv");
    matrix.compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
      new THREE.Vector3(...scale),
    );
    g.applyMatrix4(matrix);
    const { r, g: green, b } = new THREE.Color(color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) {
      colors[i] = r;
      colors[i + 1] = green;
      colors[i + 2] = b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const list = pieces.get(parent) ?? [];
    list.push(g);
    pieces.set(parent, list);
    if (geometry !== sphere) geometry.dispose();
  }
  function oval(
    parent: THREE.Group,
    color: Color,
    at: Point,
    scale: Point,
    rotation?: Point,
  ) {
    add(parent, sphere, color, at, scale, rotation);
  }
  function seam(
    parent: THREE.Group,
    color: Color,
    points: Point[],
    radius: number,
  ) {
    const path = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p)),
    );
    add(
      parent,
      new THREE.TubeGeometry(
        path,
        Math.max(6, points.length * 2),
        radius,
        5,
        false,
      ),
      color,
    );
  }
  function panel(parent: THREE.Group, color: Color, points: Point[]) {
    const center = points
      .reduce((p, v) => p.add(new THREE.Vector3(...v)), new THREE.Vector3())
      .divideScalar(points.length);
    const vertices: number[] = [];
    for (let i = 0; i < points.length; i++) {
      vertices.push(
        ...center.toArray(),
        ...points[i],
        ...points[(i + 1) % points.length],
      );
      vertices.push(
        ...center.toArray(),
        ...points[(i + 1) % points.length],
        ...points[i],
      );
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    g.computeVertexNormals();
    add(parent, g, color);
  }
  const hips = joint(model, [0, 0.85, 0]);
  add(
    hips,
    shell([
      [-0.064, 0.145, 0.091],
      [0.01, 0.161, 0.101],
      [0.09, 0.151, 0.099],
      [0.14, 0.135, 0.085],
    ]),
    C.denim,
  );
  const torso = joint(hips, [0, 0.115, 0]);
  add(
    torso,
    shell([
      [-0.043, 0.155, 0.102],
      [0.005, 0.167, 0.111],
      [0.13, 0.16, 0.11],
      [0.29, 0.177, 0.121, -0.002],
      [0.38, 0.191, 0.1],
      [0.428, 0.14, 0.078],
      [0.447, 0.07, 0.059],
    ]),
    C.canvas,
  );
  add(
    torso,
    shell([
      [-0.054, 0.155, 0.102],
      [-0.032, 0.157, 0.105],
    ]),
    C.cuff,
  );
  panel(torso, C.shirt, [
    [-0.064, 0.423, -0.064],
    [0.065, 0.423, -0.064],
    [0.06, 0.354, -0.098],
    [0.018, 0.233, -0.12],
    [-0.016, 0.235, -0.12],
    [-0.06, 0.357, -0.098],
  ]);
  for (const side of [-1, 1]) {
    panel(torso, C.cuff, [
      [side * 0.048, 0.43, -0.062],
      [side * 0.116, 0.409, -0.05],
      [side * 0.09, 0.355, -0.103],
      [side * 0.034, 0.322, -0.115],
    ]);
    panel(torso, C.cuff, [
      [side * 0.095, 0.223, -0.1],
      [side * 0.147, 0.228, -0.073],
      [side * 0.146, 0.166, -0.075],
      [side * 0.116, 0.15, -0.093],
      [side * 0.092, 0.167, -0.1],
    ]);
  }
  seam(
    torso,
    C.stitch,
    [
      [-0.172, 0.337, 0.035],
      [-0.13, 0.325, 0.079],
      [0, 0.316, 0.115],
      [0.13, 0.325, 0.079],
      [0.172, 0.337, 0.035],
    ],
    0.0025,
  );
  seam(
    torso,
    C.cuff,
    [
      [0, 0.316, 0.115],
      [0, 0.223, 0.118],
      [0, 0.071, 0.112],
      [0, -0.025, 0.108],
    ],
    0.0025,
  );
  seam(
    torso,
    C.cuff,
    [
      [0.005, 0.236, -0.121],
      [0.006, 0.132, -0.112],
      [0.007, -0.037, -0.103],
    ],
    0.0035,
  );
  for (const y of [0.194, 0.115, 0.038])
    oval(torso, C.brass, [0.013, y, -0.116], [0.005, 0.005, 0.0025]);
  add(
    torso,
    shell([
      [0.415, 0.052, 0.047],
      [0.45, 0.048, 0.047],
      [0.532, 0.054, 0.05],
    ]),
    C.skin,
  );

  const head = joint(torso, [0, 0.546, -0.009]);
  add(
    head,
    shell([
      [-0.027, 0.04, 0.055, -0.018],
      [0.002, 0.069, 0.074, -0.009],
      [0.051, 0.088, 0.084, -0.005],
      [0.111, 0.088, 0.093],
      [0.159, 0.076, 0.082],
      [0.18, 0.043, 0.056],
    ]),
    C.skin,
  );
  oval(head, C.skin, [0, 0.069, -0.086], [0.019, 0.029, 0.025]);
  seam(
    head,
    C.lip,
    [
      [-0.023, 0.025, -0.085],
      [0, 0.022, -0.09],
      [0.023, 0.025, -0.085],
    ],
    0.002,
  );
  for (const side of [-1, 1]) {
    oval(head, C.skin, [side * 0.088, 0.061, 0.002], [0.015, 0.029, 0.018]);
    oval(head, "#875444", [side * 0.099, 0.061, 0.001], [0.005, 0.016, 0.01]);
    const eyeX = side * 0.037;
    oval(head, "#d4c1ac", [eyeX, 0.087, -0.086], [0.013, 0.0052, 0.005]);
    oval(head, "#402e25", [eyeX, 0.087, -0.090], [0.0054, 0.005, 0.0028]);
    oval(head, "#e8d8c2", [eyeX - 0.0015, 0.089, -0.092], [0.0015, 0.0015, 0.001]);
    seam(head, "#6b4334", [[eyeX - 0.012, 0.088, -0.087],
      [eyeX, 0.092, -0.09], [eyeX + 0.012, 0.088, -0.085]], 0.0015);
    seam(
      head,
      C.hair,
      [
        [side * 0.018, 0.101, -0.092],
        [side * 0.037, 0.106, -0.088],
        [side * 0.057, 0.101, -0.075],
      ],
      0.0035,
    );
  }
  // Sculpt the hairline up at the forehead and down around the nape.
  const hairCap = new THREE.SphereGeometry(
    1,
    24,
    14,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.73,
  );
  const hp = hairCap.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i),
      y = hp.getY(i),
      z = hp.getZ(i);
    const edge = (1 - y) / 1.66;
    hp.setXYZ(
      i,
      x * 0.094,
      0.107 +
        y * 0.097 -
        Math.max(0, z) * edge * 0.055 +
        Math.max(0, -z) * edge * 0.031,
      z * 0.097 + 0.004,
    );
  }
  hairCap.computeVertexNormals();
  add(head, hairCap, C.hair);
  oval(head, C.hair, [0, 0.075, 0.095], [0.069, 0.064, 0.046]);
  oval(
    head,
    C.curl,
    [0.006, 0.064, 0.126],
    [0.047, 0.04, 0.029],
    [-0.2, 0, -0.15],
  );
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.023;
    seam(
      head,
      i % 2 ? C.hair : C.curl,
      [
        [x, 0.158, -0.077 + Math.abs(x) * 0.46],
        [x * 0.91, 0.198 - Math.abs(x) * 0.2, -0.026],
        [x * 0.6, 0.192, 0.047],
        [x * 0.32, 0.132, 0.093],
      ],
      0.0042,
    );
  }

  const arms = [-1, 1].map((side) => {
    const shoulder = joint(torso, [side * 0.177, 0.371, 0.001]);
    shoulder.rotation.z = side * 0.106;
    add(
      shoulder,
      shell([
        [-0.233, 0.053, 0.056],
        [-0.186, 0.055, 0.059],
        [-0.067, 0.065, 0.067],
        [-0.017, 0.069, 0.068],
        [0.026, 0.051, 0.051],
        [0.036, 0.019, 0.019],
      ]),
      C.canvas,
    );
    const elbow = joint(shoulder, [0, -0.214, 0]);
    add(
      elbow,
      shell([
        [-0.151, 0.041, 0.043],
        [-0.126, 0.048, 0.05],
        [-0.062, 0.053, 0.053],
        [-0.012, 0.055, 0.056],
        [0.018, 0.044, 0.045],
      ]),
      C.canvas,
    );
    add(
      elbow,
      shell([
        [-0.16, 0.041, 0.043],
        [-0.131, 0.05, 0.052],
        [-0.12, 0.049, 0.051],
      ]),
      C.cuff,
    );
    add(
      elbow,
      shell([
        [-0.239, 0.027, 0.027],
        [-0.217, 0.033, 0.036],
        [-0.165, 0.036, 0.037],
        [-0.148, 0.039, 0.04],
      ]),
      C.skin,
    );
    const wrist = joint(elbow, [0, -0.226, 0]);
    oval(wrist, C.skin, [0, -0.026, 0], [0.023, 0.041, 0.037]);
    const thumb = joint(wrist, [-side * 0.012, -0.026, -0.031]);
    thumb.name = "thumb";
    oval(
      thumb,
      C.skin,
      [0, 0, 0],
      [0.013, 0.03, 0.012],
      [0.23, 0, side * 0.14],
    );
    const fingers = joint(wrist, [0, -0.05, 0]);
    fingers.name = "fingers";
    for (const [i, length] of [0.043, 0.048, 0.045, 0.036].entries()) {
      oval(fingers, C.skin, [0, -length * 0.4, (i - 1.5) * 0.015],
        [0.0105, length * 0.60, 0.0085], [0, 0, -side * 0.15]);
    }
    return { shoulder, elbow, wrist, thumb, fingers, side };
  });

  // One continuous strap disappears around the sides of the jacket into the bag.
  for (const face of [-1, 1]) {
    const path: Point[] = [
      [-0.115, 0.422, face * 0.064],
      [-0.073, 0.323, face * 0.111],
      [0.012, 0.212, face * 0.123],
      [0.095, 0.109, face * 0.103],
      [0.15, 0.031, face * 0.061],
    ];
    panel(torso, C.strap, [
      ...path.map(([x, y, z]): Point => [x - 0.012, y, z]),
      ...path
        .slice()
        .reverse()
        .map(([x, y, z]): Point => [x + 0.012, y, z]),
    ]);
  }
  const bag = joint(torso, [0.141, 0.002, 0.026]);
  bag.rotation.z = -0.12;
  add(
    bag,
    shell([
      [-0.118, 0.035, 0.077],
      [-0.103, 0.051, 0.099],
      [-0.015, 0.054, 0.106],
      [0.03, 0.047, 0.098],
      [0.044, 0.037, 0.085],
    ]),
    C.bag,
  );
  panel(bag, C.strap, [
    [0.049, 0.029, -0.078],
    [0.054, 0.024, 0.081],
    [0.055, -0.039, 0.085],
    [0.055, -0.061, 0.065],
    [0.055, -0.062, -0.063],
    [0.055, -0.047, -0.085],
  ]);
  oval(bag, C.brass, [0.055, -0.042, 0.008], [0.004, 0.007, 0.009]);

  const thighLength = 0.396,
    shinLength = 0.387;
  const legs = [-1, 1].map((side) => {
    const thigh = joint(hips, [side * 0.09, 0, 0]);
    add(
      thigh,
      shell([
        [-0.408, 0.061, 0.061],
        [-0.369, 0.067, 0.069],
        [-0.226, 0.075, 0.084],
        [-0.061, 0.089, 0.098],
        [0.006, 0.084, 0.093],
        [0.041, 0.068, 0.074],
      ]),
      C.denim,
    );
    const knee = joint(thigh, [0, -thighLength, 0]);
    add(
      knee,
      shell([
        [-0.369, 0.049, 0.054, 0.004],
        [-0.323, 0.053, 0.058, 0.007],
        [-0.183, 0.057, 0.07, 0.014],
        [-0.084, 0.066, 0.076, 0.011],
        [0, 0.065, 0.066],
        [0.027, 0.047, 0.05],
      ]),
      C.denim,
    );
    add(
      knee,
      shell([
        [-0.37, 0.05, 0.055, 0.005],
        [-0.348, 0.052, 0.058, 0.006],
      ]),
      C.hem,
    );
    const ankle = joint(knee, [0, -shinLength, 0]);
    add(
      ankle,
      shell([
        [-0.08, 0.06, 0.119, -0.04],
        [-0.072, 0.063, 0.124, -0.04],
        [-0.05, 0.064, 0.124, -0.04],
      ]),
      C.sole,
    );
    add(
      ankle,
      shell([
        [-0.053, 0.063, 0.123, -0.039],
        [-0.029, 0.061, 0.119, -0.038],
        [-0.004, 0.057, 0.092, -0.024],
        [0.035, 0.05, 0.056, 0.011],
        [0.049, 0.044, 0.045, 0.011],
      ]),
      C.leather,
    );
    for (let i = 0; i < 3; i++)
      seam(
        ankle,
        C.shirt,
        [
          [-0.025, 0.023 - i * 0.009, -0.054 - i * 0.013],
          [0, 0.028 - i * 0.009, -0.055 - i * 0.013],
          [0.025, 0.023 - i * 0.009, -0.054 - i * 0.013],
        ],
        0.0035,
      );
    return { thigh, knee, ankle, side };
  });

  for (const [parent, list] of pieces) {
    const mesh = new THREE.Mesh(mergeGeometries(list)!, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    list.forEach((g) => g.dispose());
  }
  sphere.dispose();

  const palmTarget = new THREE.Vector3();
  let phase = 0,
    lastTime = 0,
    blend = 0;
  function animate(time: number, speed: number, pose?: VisitorPose) {
    const dt = THREE.MathUtils.clamp(time - lastTime, 0, 0.1);
    lastTime = time;
    const target = THREE.MathUtils.clamp(speed, 0, 1);
    blend = THREE.MathUtils.damp(blend, target, 13, dt);
    if (blend > 0.005) phase += dt * (4.7 + 2.1 * blend);
    const { clamp, lerp, smootherstep } = THREE.MathUtils;
    const seated = clamp(pose?.seated ?? 0, 0, 1);
    const seatHeight = pose?.seatHeight ?? 0.63;
    const door = clamp(pose?.doorReach ?? 0, 0, 1) * (1 - seated);
    const stroke = clamp(pose?.curtainPull ?? 0, 0, 1);
    const pull = smootherstep(stroke, 0, 0.3) * (1 - smootherstep(stroke, 0.77, 1)) * (1 - seated);
    const lowering = smootherstep(stroke, 0.30, 0.77);
    const walk = blend * (1 - seated) * (1 - Math.max(door, pull));
    const breathing = Math.sin(time * 1.8);
    const weightTransfer = 4 * seated * (1 - seated);
    hips.position.y = lerp(0.85, seatHeight + 0.067, seated) + walk * 0.013 * Math.cos(phase * 2);
    hips.position.x = 0.012 * Math.sin(phase) * walk + 0.012 * pull;
    hips.rotation.y = 0.061 * Math.sin(phase) * walk;
    torso.position.y = 0.115 + breathing * 0.003;
    torso.rotation.y = -hips.rotation.y * 1.75 + 0.17 * door + 0.09 * pull;
    torso.rotation.x = -0.027 * walk - 0.25 * weightTransfer - 0.065 * seated
      - 0.10 * door - (0.045 + 0.035 * lowering) * pull;
    head.rotation.y =
      0.022 * Math.sin(time * 0.7) * (1 - walk) - torso.rotation.y * 0.36 - 0.15 * pull;
    head.rotation.x = 0.01 * breathing + 0.11 * weightTransfer - 0.07 * door
      + lerp(0.29, -0.095, lowering) * pull;
    bag.rotation.x = 0.043 * Math.cos(phase) * walk + 0.11 * weightTransfer;
    for (const { thigh, knee, ankle, side } of legs) {
      const step = phase + (side === 1 ? Math.PI : 0);
      // The controller places the root over the front of the cushion. Move
      // the ankle targets forward as the hips move back and solve down to the floor.
      const z = -Math.cos(step) * 0.205 * walk - (0.36 + side * 0.022) * seated;
      const lift = Math.max(0, -Math.sin(step)) * 0.083 * walk;
      const roll = 0.084 * Math.cos(step) * walk;
      const support =
        0.08 * Math.cos(roll) +
        Math.max(0.08 * Math.sin(roll), -0.16 * Math.sin(roll));
      const down = hips.position.y - support - lift;
      const d = THREE.MathUtils.clamp(
        Math.hypot(down, z),
        0.1,
        thighLength + shinLength - 0.0001,
      );
      const upper = Math.acos(
        THREE.MathUtils.clamp(
          (thighLength ** 2 + d * d - shinLength ** 2) / (2 * thighLength * d),
          -1,
          1,
        ),
      );
      const bend = Math.acos(
        THREE.MathUtils.clamp(
          (d * d - thighLength ** 2 - shinLength ** 2) /
            (2 * thighLength * shinLength),
          -1,
          1,
        ),
      );
      thigh.rotation.x = Math.atan2(-z, down) + upper;
      knee.rotation.x = -bend;
      ankle.rotation.x = -thigh.rotation.x - knee.rotation.x + roll;
    }
    for (const { shoulder, elbow, wrist, thumb, fingers, side } of arms) {
      const step = phase + (side === 1 ? Math.PI : 0);
      const reachingHand = side === 1;
      const push = reachingHand ? door : 0;
      const grasp = reachingHand ? pull : 0;
      shoulder.rotation.x = lerp(0.02 - 0.31 * Math.cos(step) * walk, 0.09, seated)
        + 1.0 * push - 0.15 * (reachingHand ? 0 : door + pull);
      shoulder.rotation.z = side * (0.106 + 0.013 * breathing - 0.17 * seated - 0.05 * push);
      elbow.rotation.x = lerp(0.095 + (0.16 - 0.1 * Math.cos(step)) * walk, 0.54, seated)
        + 0.26 * push + 0.37 * Math.sin(Math.PI * push);
      if (grasp > 0) {
        // Keep the palm on a nearly vertical line while the elbow folds. These
        // lengths measure from shoulder to elbow and from elbow to the grip.
        const upperArm = 0.214, forearm = 0.266;
        const down = lerp(-0.335, 0.027, lowering), forward = 0.285;
        const distance = Math.hypot(down, forward);
        const upper = Math.atan2(forward, down) - Math.acos(clamp(
          (upperArm ** 2 + distance ** 2 - forearm ** 2) / (2 * upperArm * distance), -1, 1));
        const bend = Math.acos(clamp(
          (distance ** 2 - upperArm ** 2 - forearm ** 2) / (2 * upperArm * forearm), -1, 1));
        shoulder.rotation.x = lerp(shoulder.rotation.x, upper, grasp);
        shoulder.rotation.z = lerp(shoulder.rotation.z, side * 0.06, grasp);
        elbow.rotation.x = lerp(elbow.rotation.x, bend, grasp);
      }
      thumb.rotation.x = 0;
      thumb.position.y = -0.026;
      wrist.rotation.y = -side * (0.25 * seated + 0.94 * push + 0.48 * grasp);
      wrist.rotation.x = -0.36 * push - 0.20 * grasp;
      fingers.rotation.z = -side * (0.19 + 0.13 * seated + 0.36 * push + 1.05 * grasp);
    }
    head.visible = !pose?.hideHead;
    if (pose?.remote) reachForRemote(pose.remote);
  }
  function reachForRemote({ position, yaw, reach, grip, press }: NonNullable<VisitorPose["remote"]>) {
    const { shoulder, elbow, wrist, fingers, thumb } = arms[1];
    // Solve in torso space to keep the shoulder attached throughout the chair swivel.
    palmTarget.copy(position);
    palmTarget.x += 0.024 * Math.cos(yaw);
    palmTarget.z += 0.024 * Math.sin(yaw);
    palmTarget.y -= 0.014;
    torso.worldToLocal(palmTarget).sub(shoulder.position);
    const forward = Math.hypot(palmTarget.x, palmTarget.z);
    const upper = -elbow.position.y, lower = -wrist.position.y + 0.041;
    const distance = THREE.MathUtils.clamp(palmTarget.length(), Math.abs(upper - lower) + 0.001, upper + lower - 0.001);
    const shoulderBend = Math.acos((upper * upper + distance * distance - lower * lower) / (2 * upper * distance));
    const elbowBend = Math.acos((distance * distance - upper * upper - lower * lower) / (2 * upper * lower));
    shoulder.rotation.set(
      THREE.MathUtils.lerp(shoulder.rotation.x, Math.atan2(forward, -palmTarget.y) - shoulderBend, reach),
      Math.atan2(-palmTarget.x, -palmTarget.z) * reach, shoulder.rotation.z * (1 - reach), "YXZ");
    elbow.rotation.x = THREE.MathUtils.lerp(elbow.rotation.x, elbowBend, reach);
    wrist.rotation.y *= 1 - reach;
    fingers.rotation.z = -0.2 - 1.05 * grip;
    thumb.rotation.x = -0.48 * grip + 0.5 * press;
    thumb.position.y = -0.026 - 0.006 * press;
  }
  animate(0, 0);
  return { model, animate };
}
