"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { applyDaylight, polishedFloor } from "../lib/daylight";
import { loadFinishes, type Finishes } from "../lib/materials";
import { buildOffice } from "../lib/office";
import { createVisitor } from "../lib/visitor";
import { courtyardWindow, plan, route, locationAt } from "../lib/plan";
import type { SceneProps, Action } from "../lib/types";
const init = R.init();
const damp = (v: number, target: number, k: number, dt: number) =>
  target + (v - target) * Math.exp(-k * dt);
const angleDiff = (a: number, b: number) =>
  Math.atan2(Math.sin(a - b), Math.cos(a - b));
function createGame(finishes: Finishes) {
  const office = buildOffice(finishes),
    visitor = createVisitor(),
    world = new R.World({ x: 0, y: 0, z: 0 });
  for (const b of office.obstacles) {
    world.createCollider(
      R.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2)
        .setTranslation(b.x, b.y, b.z)
        .setRotation({
          x: 0,
          y: Math.sin(b.angle / 2),
          z: 0,
          w: Math.cos(b.angle / 2),
        }),
    );
  }
  const half = plan.door.width / 2,
    hinge = world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1.25, 0),
    );
  world.createCollider(R.ColliderDesc.cuboid(half, 1.25, 0.035), hinge);
  const { doorWidth, doorHeight, aisleDoorZ } = plan.offices;
  const aisleHinge = world.createRigidBody(
    R.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(plan.aisleHalfWidth, 0, aisleDoorZ)
      .setRotation(office.aisleLeaf.quaternion),
  );
  world.createCollider(
    R.ColliderDesc.cuboid(doorWidth / 2, doorHeight / 2, 0.018)
      .setTranslation(doorWidth / 2, doorHeight / 2, 0),
    aisleHinge,
  );
  const body = world.createRigidBody(
    R.RigidBodyDesc.kinematicPositionBased().setTranslation(
      plan.spawn.x,
      0.87,
      plan.spawn.z,
    ),
  );
  const curtainOpening = new T.Uniform(0);
  applyDaylight(office.group, finishes["window-light"], curtainOpening);
  applyDaylight(visitor.model, finishes["window-light"], curtainOpening);
  const reflection = polishedFloor(finishes.terrazzo);
  const ink = document.createElement("canvas");
  ink.width = ink.height = 64;
  const brush = ink.getContext("2d")!,
    gradient = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(31,24,17,.46)");
  gradient.addColorStop(0.5, "rgba(31,24,17,.22)");
  gradient.addColorStop(1, "rgba(31,24,17,0)");
  brush.fillStyle = gradient;
  brush.fillRect(0, 0, 64, 64);
  const contactMap = new T.CanvasTexture(ink),
    contact = new T.Mesh(
      new T.PlaneGeometry(0.85, 0.65),
      new T.MeshBasicMaterial({
        map: contactMap,
        transparent: true,
        depthWrite: false,
      }),
    );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.022;
  visitor.model.add(contact);
  const player = world.createCollider(
      R.ColliderDesc.capsule(0.545, 0.295),
      body,
    ),
    controller = world.createCharacterController(0.014);
  world.step();
  return {
    office,
    visitor,
    world,
    hinge,
    aisleHinge,
    curtainOpening,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)"),
    body,
    player,
    controller,
    contactMap,
    reflection,
    finishes,
  };
}
function World(props: SceneProps) {
  const latest = useRef(props);
  latest.current = props;
  const [cameraProbe] = useState(() => new R.Ball(0.14));
  const game = useRef<ReturnType<typeof createGame> | null>(null);
  const { gl, scene, camera, size, setDpr } = useThree();
  const landscape = T.MathUtils.smoothstep(
    size.width / Math.max(1, size.height),
    0.5,
    1.1,
  );
  const standardFov = T.MathUtils.lerp(
    props.firstPerson ? 82 : 77,
    props.firstPerson ? 67 : 49,
    landscape,
  );
  const targetFov =
    standardFov +
    (props.wideAngle
      ? T.MathUtils.lerp(13, props.firstPerson ? 12 : 18, landscape)
      : 0);
  const keys = useRef(new Set<string>());
  const [debug] = useState(() =>
    new URLSearchParams(location.search).has("inspect"),
  );
  const state = useRef({
    yaw: plan.spawn.yaw,
    pitch: 0.069,
    vx: 0,
    vz: 0,
    walkYaw: plan.spawn.yaw,
    distance: 2.5,
    doorAngle: 0,
    open: false,
    aisleDoorOpen: false,
    curtainsOpen: false,
    curtainTravel: 0,
    time: 0,
    stage: 0,
    fast: false,
    hold: 0.35,
    finished: false,
    lastAction: props.input.current.interact,
    lastSkip: props.input.current.skip,
    lastStatus: "",
    debugTime: 0,
    frameCount: 0,
    frameSeconds: 0,
    lastShadowTime: -1,
    lastShadowAngle: -1,
  });
  useEffect(() => {
    let dead = false;
    let env: T.WebGLRenderTarget | undefined;
    let glassEnvironment: T.WebGLRenderTarget | undefined;
    const contextLost = (e: Event) => {
      e.preventDefault();
      latest.current.onFailure();
    };
    gl.domElement.addEventListener("webglcontextlost", contextLost);
    const clear = () => {
      keys.current.clear();
      latest.current.input.current.x = 0;
      latest.current.input.current.forward = 0;
    };
    const keyDown = (e: KeyboardEvent) => {
      const pr = latest.current;
      if (pr.paused || pr.guided || e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "KeyE",
        ].includes(e.code)
      ) {
        e.preventDefault();
        keys.current.add(e.code);
        if (e.code === "KeyE" && !e.repeat) pr.input.current.interact++;
      }
    };
    const keyUp = (e: KeyboardEvent) => {
      keys.current.delete(e.code);
    };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    Promise.all([init, loadFinishes()])
      .then(([, finishes]) => {
        if (dead) {
          Object.values(finishes).forEach((map) => map.dispose());
          return;
        }
        const g = createGame(finishes);
        game.current = g;
        scene.add(g.office.group, g.visitor.model, g.reflection);

        g.visitor.model.position.set(plan.spawn.x, 0, plan.spawn.z);
        const pm = new T.PMREMGenerator(gl),
          room = new RoomEnvironment();
        env = pm.fromScene(room, 0.02);
        scene.environment = env.texture;
        scene.environmentIntensity = 0.22;
        // Capture the actual lit architecture for the glazing and brushed hardware.
        const cube = new T.WebGLCubeRenderTarget(128, {
          type: T.HalfFloatType,
        });
        const probe = new T.CubeCamera(0.06, 42, cube);
        probe.position.set(0.21, 1.57, 0.45);
        g.reflection.visible = g.visitor.model.visible = false;
        gl.shadowMap.needsUpdate = true;
        probe.update(gl, scene);
        glassEnvironment = pm.fromCubemap(cube.texture);
        const view = glassEnvironment.texture;
        g.office.group.traverse((object) => {
          if (!(object instanceof T.Mesh)) return;
          const mat = object.material;
          if (
            mat instanceof T.MeshStandardMaterial &&
            (mat instanceof T.MeshPhysicalMaterial || mat.metalness > 0.5)
          ) {
            mat.envMap = view;
            mat.envMapIntensity = 1.5;
            mat.needsUpdate = true;
          }
        });
        cube.dispose();
        gl.shadowMap.needsUpdate = true;
        g.reflection.visible = g.visitor.model.visible = true;
        room.dispose();
        pm.dispose();
      })
      .catch((error) => {
        console.error("Studio initialization failed", error);
        if (!dead) latest.current.onFailure();
      });
    return () => {
      dead = true;
      gl.domElement.removeEventListener("webglcontextlost", contextLost);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
      const g = game.current;
      if (g) {
        scene.remove(g.office.group, g.visitor.model, g.reflection);
        g.reflection.geometry.dispose();
        g.reflection.dispose();
        g.finishes["window-light"].dispose();
        g.office.dispose();
        g.visitor.model.traverse((o) => {
          if (o instanceof T.Mesh) {
            o.geometry.dispose();
            if (!Array.isArray(o.material)) o.material.dispose();
          }
        });
        g.contactMap.dispose();
        g.world.free();
        game.current = null;
      }
      scene.environment = null;
      env?.dispose();
      glassEnvironment?.dispose();
    };
  }, [gl, scene]);
  useFrame((_, rawDt) => {
    const g = game.current;
    if (!g) return;
    const s = state.current,
      pr = latest.current,
      input = pr.input.current,
      dt = Math.min(rawDt, 0.06);
    if (camera instanceof T.PerspectiveCamera && camera.fov !== targetFov) {
      const next = damp(camera.fov, targetFov, 9, dt);
      camera.fov = Math.abs(targetFov - next) < 0.02 ? targetFov : next;
      camera.updateProjectionMatrix();
    }
    // Reduce only the canvas resolution when sustained frame time exceeds budget.
    if (!pr.paused && !document.hidden && rawDt < 1) {
      s.frameCount++;
      s.frameSeconds += rawDt;
      if (s.frameCount >= 24 && s.frameSeconds >= 2) {
        const mean = s.frameSeconds / s.frameCount,
          current = gl.getPixelRatio();
        const limit = Math.min(window.devicePixelRatio || 1, 1.5);
        const next =
          mean > 0.044
            ? Math.max(0.7, current - 0.2)
            : mean < 0.018
              ? Math.min(limit, current + 0.1)
              : current;
        if (Math.abs(next - current) > 0.02) setDpr(next);
        s.frameCount = s.frameSeconds = 0;
      }
    }
    const pos = g.body.translation(),
      frozen = pr.paused || (pr.guided && pr.guidePaused);
    let tx = 0,
      tz = 0,
      action: Action = "";
    const area = locationAt(pos.x, pos.z);
    if (!s.open && Math.abs(pos.z) < 1.95 && Math.abs(pos.x) < 1.68)
      action = "Enter studio";
    if (!pr.guided && !s.aisleDoorOpen &&
        Math.abs(pos.x - plan.aisleHalfWidth) < 1.15 &&
        Math.abs(pos.z - (plan.offices.aisleDoorZ - plan.offices.doorWidth / 2)) < 0.7)
      action = "Open office door";
    if (
      area === "Meeting room" &&
      Math.abs(pos.x - plan.meeting.tableX) < plan.meeting.tableWidth / 2 + 0.78 &&
      Math.abs(pos.z - plan.meeting.tableZ) < plan.meeting.tableLength / 2 + 0.62
    )
      action = "Discuss your project";
    if (!pr.guided && area === "Shared workspace" &&
        pos.z < courtyardWindow.z + 2.45 &&
        pos.x > courtyardWindow.left && pos.x < courtyardWindow.right)
      action = s.curtainsOpen ? "Close curtains" : "Open curtains";
    if (frozen) {
      keys.current.clear();
      s.vx = s.vz = 0;
      input.x = input.forward = 0;
    }
    if (!frozen) {
      s.time += dt;
      if (pr.guided && !s.finished) {
        if (s.lastSkip !== input.skip) {
          s.fast = true;
          s.hold = 0;
        }
        const w = route[s.stage];
        const dx = w.x - pos.x,
          dz = w.z - pos.z,
          dist = Math.hypot(dx, dz);
        if (s.hold > 0) s.hold -= dt;
        else if (dist < 0.075) {
          s.fast = false;
          if (s.stage === 0) s.open = true;
          const atWindow = "openCurtains" in w;
          if (atWindow) s.curtainsOpen = true;
          if (s.stage === route.length - 1) {
            s.finished = true;
            pr.onFinish();
          } else {
            s.stage++;
            s.hold = atWindow ? 3.15 : s.stage === 1 ? 0.85 : 0.49;
          }
        } else {
          const speed = Math.min(s.fast ? 8 : 1.65, dist / Math.max(0.08, dt));
          tx = (dx / dist) * speed;
          tz = (dz / dist) * speed;
        }
        const look = s.hold > 0 && s.stage > 0 ? route[s.stage - 1].look : w.look;
        s.yaw += angleDiff(look, s.yaw) * (1 - Math.exp(-3 * dt));
        s.pitch = damp(s.pitch, 0.088, 4, dt);
      } else if (!pr.guided) {
        s.yaw += input.dx * 0.005;
        s.pitch = T.MathUtils.clamp(
          s.pitch + input.dy * 0.003,
          pr.firstPerson ? -1.27 : -0.22,
          pr.firstPerson ? 1.27 : 0.68,
        );
        const k = keys.current,
          f =
            input.forward +
            Number(k.has("KeyW") || k.has("ArrowUp")) -
            Number(k.has("KeyS") || k.has("ArrowDown")),
          right =
            input.x +
            Number(k.has("KeyD") || k.has("ArrowRight")) -
            Number(k.has("KeyA") || k.has("ArrowLeft"));
        const norm = Math.max(1, Math.hypot(f, right));
        tx = ((Math.sin(s.yaw) * f + Math.cos(s.yaw) * right) / norm) * 2.5;
        tz = ((-Math.cos(s.yaw) * f + Math.sin(s.yaw) * right) / norm) * 2.5;
        if (input.interact !== s.lastAction) {
          if (action === "Enter studio") s.open = true;
          if (action === "Open office door") s.aisleDoorOpen = true;
          if (action === "Open curtains" || action === "Close curtains")
            s.curtainsOpen = action === "Open curtains";
          if (action === "Discuss your project") {
            tx = tz = s.vx = s.vz = 0;
            keys.current.clear();
            pr.onContact();
          }
        }
      }
    }
    input.dx = input.dy = 0;
    s.lastAction = input.interact;
    s.lastSkip = input.skip;
    const curtainTarget = Number(s.curtainsOpen);
    if (!frozen && s.curtainTravel !== curtainTarget) {
      const step = g.reducedMotion.matches ? 1 : dt / 1.85;
      s.curtainTravel += T.MathUtils.clamp(curtainTarget - s.curtainTravel, -step, step);
      g.curtainOpening.value = T.MathUtils.smoothstep(s.curtainTravel, 0, 1);
      g.office.curtains.setOpening(g.curtainOpening.value);
    }
    if (!frozen)
      s.doorAngle = damp(s.doorAngle, s.open ? Math.PI * 0.505 : 0, 5.4, dt);
    const half = plan.door.width / 2;
    g.office.door.rotation.y = s.doorAngle;
    g.hinge.setNextKinematicTranslation({
      x: -half + half * Math.cos(s.doorAngle),
      y: 1.25,
      z: -half * Math.sin(s.doorAngle),
    });
    g.hinge.setNextKinematicRotation({
      x: 0,
      y: Math.sin(s.doorAngle / 2),
      z: 0,
      w: Math.cos(s.doorAngle / 2),
    });
    if (!frozen && s.aisleDoorOpen && g.office.aisleLeaf.rotation.y > 0) {
      const angle = damp(g.office.aisleLeaf.rotation.y, 0, 5.4, dt);
      g.office.aisleLeaf.rotation.y = angle < 0.002 ? 0 : angle;
      g.aisleHinge.setNextKinematicRotation(g.office.aisleLeaf.quaternion);
      gl.shadowMap.needsUpdate = true;
    }
    s.vx = damp(s.vx, tx, tx === 0 ? 19 : 10, dt);
    s.vz = damp(s.vz, tz, tz === 0 ? 19 : 10, dt);
    g.controller.computeColliderMovement(g.player, {
      x: s.vx * dt,
      y: 0,
      z: s.vz * dt,
    });
    const motion = g.controller.computedMovement();
    const x = pos.x + motion.x,
      z = pos.z + motion.z;
    g.body.setNextKinematicTranslation({ x, y: 0.87, z });
    g.world.timestep = dt || 1 / 60;
    g.world.step();
    g.visitor.model.position.set(x, 0, z);
    const speed = Math.hypot(motion.x, motion.z) / Math.max(0.001, dt);
    if (
      s.time - s.lastShadowTime > 1 / 24 &&
      (speed > 0.025 || Math.abs(s.doorAngle - s.lastShadowAngle) > 0.006)
    ) {
      gl.shadowMap.needsUpdate = true;
      s.lastShadowTime = s.time;
      s.lastShadowAngle = s.doorAngle;
    }
    if (speed > 0.06)
      s.walkYaw +=
        angleDiff(Math.atan2(motion.x, -motion.z), s.walkYaw) *
        (1 - Math.exp(-13 * dt));
    g.visitor.model.rotation.y = -s.walkYaw;
    g.visitor.animate(s.time, Math.min(1, speed / 2.5));
    if (pr.firstPerson) {
      // The eyes stay inside the capsule even when looking into a nearby wall.
      camera.position.set(x, 1.6, z);
      camera.rotation.set(-s.pitch, -s.yaw, 0, "YXZ");
    } else {
      s.pitch = T.MathUtils.clamp(s.pitch, -0.22, 0.68);
      const dir = {
          x: -Math.sin(s.yaw - 0.22) * Math.cos(s.pitch),
          y: Math.sin(s.pitch),
          z: Math.cos(s.yaw - 0.22) * Math.cos(s.pitch),
        },
        pivot = { x, y: 1.52, z };
      const tight = T.MathUtils.smoothstep(Math.abs(z - 0.03), 0.3, 2.0),
        desired = 1.0 + tight * (pr.wideAngle ? 2.35 : 1.7);
      const hit = g.world.castShape(
        pivot,
        { x: 0, y: 0, z: 0, w: 1 },
        dir,
        cameraProbe,
        0.035,
        desired,
        true,
        undefined,
        undefined,
        g.player,
      );
      const maximum = hit ? Math.max(0.04, hit.time_of_impact - 0.06) : desired;
      s.distance = Math.min(maximum, damp(s.distance, maximum, 4.2, dt));
      camera.position.set(
        x + dir.x * s.distance,
        pivot.y + dir.y * s.distance,
        z + dir.z * s.distance,
      );
      const entranceOffset =
        T.MathUtils.smoothstep(z, -0.5, 1.8) *
        T.MathUtils.smoothstep(size.width / size.height, 0.85, 1.45);
      const shoulder =
        (0.38 - 0.35 * entranceOffset) * Math.min(1, s.distance / 1.5);
      camera.lookAt(
        x + Math.sin(s.yaw) * 0.62 + Math.cos(s.yaw) * shoulder,
        1.48,
        z - Math.cos(s.yaw) * 0.62 + Math.sin(s.yaw) * shoulder,
      );
    }
    const visible = !pr.firstPerson && s.distance > 0.47;
    if (g.visitor.model.visible !== visible) {
      g.visitor.model.visible = visible;
      gl.shadowMap.needsUpdate = true;
    }
    const status = [area, action, s.stage].join("/");
    if (status !== s.lastStatus) {
      s.lastStatus = status;
      pr.onStatus({ area, action, stage: s.stage, ready: true });
    }
    if (debug && (s.debugTime -= dt) <= 0) {
      s.debugTime = 0.08;
      gl.domElement.dataset.visit = JSON.stringify({
        x,
        z,
        yaw: s.yaw,
        door: s.doorAngle,
        curtainOpening: g.curtainOpening.value,
        firstPerson: pr.firstPerson,
        fov: camera instanceof T.PerspectiveCamera ? camera.fov : null,
        avatarVisible: g.visitor.model.visible,
        dist: pr.firstPerson ? 0 : s.distance,
        camera: camera.position.toArray(),
        area,
        action,
        stage: s.stage,
      });
    }
  });
  return null;
}
export default function StudioScene(props: SceneProps) {
  return (
    <Canvas
      frameloop={props.paused ? "demand" : "always"}
      dpr={[1, 1.5]}
      shadows
      camera={{ position: [0, 1.95, 5.22], near: 0.035, far: 55, fov: 62 }}
      gl={(defaults) => {
        try {
          return new T.WebGLRenderer({
            ...defaults,
            canvas: defaults.canvas as HTMLCanvasElement,
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
          });
        } catch (error) {
          queueMicrotask(props.onFailure);
          throw error;
        }
      }}
      fallback="WebGL is required for the 3D studio."
      onCreated={({ gl }) => {
        gl.toneMapping = T.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.94;
        gl.shadowMap.type = T.PCFShadowMap;
        gl.shadowMap.autoUpdate = false;
      }}
    >
      <color attach="background" args={["#6a5949"]} />
      <fog attach="fog" args={["#938574", 9, 37]} />
      <hemisphereLight args={["#ffebd4", "#525760", 0.29]} />
      <directionalLight
        position={[-8, 7, 10]}
        intensity={4.7}
        color="#fff1db"
        castShadow
        shadow-mapSize-width={1536}
        shadow-mapSize-height={1536}
        shadow-bias={-0.0002}
        shadow-normalBias={0.012}
        shadow-radius={2.4}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={14}
        shadow-camera-bottom={-13}
        shadow-camera-near={0.1}
        shadow-camera-far={46}
      />
      <pointLight
        position={[-2.8, 3.42, 2.3]}
        intensity={6.2}
        color="#ffb574"
        distance={9}
      />
      <pointLight
        position={[1.1, 3.28, 2.4]}
        intensity={5.5}
        color="#ffd4a4"
        distance={7}
      />
      <pointLight
        position={[0.1, 3.35, -2.3]}
        intensity={14.5}
        color="#ffa861"
        distance={9}
      />
      <pointLight
        position={[-3.25, 2.92, -3.16]}
        intensity={13}
        color="#f4f6ff"
        distance={10}
      />
      <pointLight
        position={[3.72, 2.96, -1.85]}
        intensity={7.8}
        color="#fff6e9"
        distance={8}
      />
      <pointLight
        position={[-2.12, 3.02, -10.2]}
        intensity={20}
        color="#cfdfff"
        distance={13}
      />
      <pointLight
        position={[3.7, 2.97, -10.6]}
        intensity={12}
        color="#fbd8c5"
        distance={8}
      />
      <World {...props} />
    </Canvas>
  );
}
