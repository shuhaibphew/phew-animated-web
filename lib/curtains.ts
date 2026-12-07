import * as T from "three";
import { createCourtyardExterior } from "./courtyardExterior";
import { courtyardWindow as win, plan } from "./plan";

export function createCurtains(courtyard: T.Texture<HTMLImageElement>) {
  const group = new T.Group();
  const width = win.right - win.left, height = win.head - win.sill;
  const pane = width / win.panes;
  const exterior = createCourtyardExterior(courtyard);
  group.add(exterior.group);

  const weave = document.createElement("canvas");
  weave.width = 64;
  weave.height = 128;
  const pen = weave.getContext("2d")!;
  pen.fillStyle = "#d99c9f";
  pen.fillRect(0, 0, 64, 128);
  pen.fillStyle = "#b87980";
  pen.fillRect(0, 84, 64, 44);
  pen.fillStyle = "rgba(255,242,226,.24)";
  for (let x = 0; x < 64; x += 4) pen.fillRect(x, 0, 1, 128);
  for (let y = 0; y < 128; y += 4) pen.fillRect(0, y, 64, 1);
  const textile = new T.CanvasTexture(weave);
  textile.wrapS = textile.wrapT = T.RepeatWrapping;
  textile.colorSpace = T.SRGBColorSpace;
  textile.anisotropy = 4;
  const fabric = new T.MeshStandardMaterial({ map: textile, roughness: 0.98 });
  const metal = new T.MeshStandardMaterial({ color: "#77635d", roughness: 0.4, metalness: 0.45 });
  const clothGeometry = new T.PlaneGeometry(pane - 0.012, 1).translate(0, -0.5, 0);
  const barGeometry = new T.CylinderGeometry(0.018, 0.018, pane - 0.012, 12).rotateZ(Math.PI / 2);
  const cassetteGeometry = new T.BoxGeometry(width + 0.04, 0.105, 0.14);
  function addBank(left: number, fabric: T.MeshStandardMaterial) {
    const cassette = new T.Mesh(cassetteGeometry, metal);
    cassette.position.set(left + width / 2, win.head + 0.014, win.z + 0.12);
    group.add(cassette);
    return Array.from({ length: win.panes }, (_, i) => {
      const x = left + (i + 0.5) * pane;
      const cloth = new T.Mesh(clothGeometry, fabric);
      cloth.position.set(x, win.head, win.z + 0.122);
      cloth.scale.y = height;
      const hem = new T.Mesh(barGeometry, metal);
      hem.position.set(x, win.sill, cloth.position.z);
      group.add(cloth, hem);
      return { cloth, hem };
    });
  }
  const fixedFabric = fabric.clone();
  fixedFabric.map = textile.clone();
  fixedFabric.map.repeat.set(7, height / 0.18);
  addBank(plan.left, fixedFabric);
  const panels = addBank(win.left, fabric);
  // A looped pull at the aisle end makes the control visible from the desks.
  const cord = new T.CurvePath<T.Vector3>();
  const cordX = win.right - 0.068, cordZ = win.z + 0.16;
  const lower = 1.32, bend = 0.024;
  const cordPoint = (dx: number, y: number) => new T.Vector3(cordX + dx, y, cordZ);
  cord.add(new T.LineCurve3(cordPoint(-bend, win.head), cordPoint(-bend, lower)));
  cord.add(new T.QuadraticBezierCurve3(cordPoint(-bend, lower), cordPoint(0, lower - bend * 2), cordPoint(bend, lower)));
  cord.add(new T.LineCurve3(cordPoint(bend, lower), cordPoint(bend, win.head)));
  const chainGeometry = new T.TubeGeometry(cord, 100, 0.004, 5, false);
  chainGeometry.translate(-cordX, -win.head, -cordZ);
  const chain = new T.Mesh(chainGeometry, metal);
  chain.position.set(cordX, win.head, cordZ);
  group.add(chain);
  function setPull(stroke: number) {
    const tension = T.MathUtils.smootherstep(stroke, 0.18, 0.34) *
      (1 - T.MathUtils.smootherstep(stroke, 0.75, 1));
    chain.rotation.set(-0.026 * tension, 0, -0.022 * tension);
  }

  // Repeating UVs keep the stripes the same size as fabric winds onto the roller.
  function setOpening(amount: number) {
    const drop = T.MathUtils.lerp(height, 0.055, amount);
    exterior.setExposure(1.12 + 0.55 * Math.sin(Math.PI * amount));
    textile.repeat.set(7, drop / 0.18);
    for (const { cloth, hem } of panels) {
      cloth.scale.y = drop;
      hem.position.y = win.head - drop;
    }
  }
  setOpening(0);
  return { group, setOpening, setPull };
}
