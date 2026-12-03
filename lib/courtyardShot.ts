import * as T from "three";
import { courtyardWindow } from "./plan";

// The camera goes through the upper half of the aisle-side pane. The visitor stays inside.
export function createCourtyardShot(camera: T.PerspectiveCamera, fromWindow: boolean) {
  const z = courtyardWindow.z;
  const start = camera.position.clone(), orientation = camera.quaternion.clone();
  const lens = camera.fov;
  const path = new T.CatmullRomCurve3(fromWindow ? [
    start,
    new T.Vector3(1.12, 2.04, z + (start.z < z ? 0.02 : 1.25)),
    new T.Vector3(0.98, 1.93, z + 0.83),
    new T.Vector3(0.62, 1.88, z + 0.92),
    new T.Vector3(0.18, 1.75, z + 1.05),
  ] : [
    start,
    new T.Vector3(1.15, 1.94, z + 1.0),
    new T.Vector3(1.12, 2.04, z + 0.02),
    new T.Vector3(0.94, 2.35, z - 1.8),
    new T.Vector3(0.15, 2.78, z - 4.8),
    new T.Vector3(-0.82, 2.68, z - 5.45),
  ]);
  const aim = new T.Vector3();
  let elapsed = 0;
  return {
    fromWindow,
    advance(dt: number, portrait: boolean) {
      elapsed = Math.min(9, elapsed + dt);
      const t = elapsed / 9;
      const travel = T.MathUtils.smootherstep(t, 0, 0.97);
      path.getPointAt(travel, camera.position);
      // Start on the low sun, then ease down toward the canopy.
      const tilt = T.MathUtils.smootherstep(t, 0.49, 0.98);
      aim.set(-0.32 - 0.22 * tilt, 0.18 - 0.66 * tilt, -1).add(camera.position);
      camera.lookAt(aim);
      camera.quaternion.slerp(orientation, 1 - T.MathUtils.smootherstep(t, 0, 0.23));
      const settle = T.MathUtils.smootherstep(t, 0, 0.46);
      camera.fov = T.MathUtils.lerp(lens, portrait ? 65 : 53, settle);
      camera.updateProjectionMatrix();
      return t;
    },
    restore() {
      camera.position.copy(start);
      camera.quaternion.copy(orientation);
      camera.fov = lens;
      camera.updateProjectionMatrix();
    },
  };
}
