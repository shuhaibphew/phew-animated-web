import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { duration, shotAt, shots } from "./fruitcoShots";

type BottlePhoto = { top: number; bottom: number; neckX: number; baseX: number; radius: number; clearBase?: boolean };
const strawberry: BottlePhoto = { top: 55, bottom: 961, neckX: 373, baseX: 369, radius: 166 };
const tropical: BottlePhoto = { top: 38, bottom: 350, neckX: 320, baseX: 291, radius: 55 };
// Coordinates in the original collection photograph, in display order on the two tiers.
const range = [
  [181, 520, 197, 195, 60], [116, 437, 339, 340, 58], [190, 526, 480, 480, 59],
  [230, 536, 597, 601, 54], [421, 762, 131, 132, 64], [438, 797, 268, 269, 64],
  [435, 797, 548, 548, 64],
];
const silhouette = [[0, .69], [.009, .83], [.025, .93], [.075, .96], [.25, 1],
  [.34, .99], [.48, .91], [.63, .76], [.78, .58], [.825, .52], [.864, .40],
  [.900, .365], [.923, .365], [.936, .39]];

function bottle(map: T.Texture<HTMLImageElement>, source: BottlePhoto, silver: T.Material) {
  const group = new T.Group();
  const height = 2.7;
  const pixels = source.bottom - source.top;
  const radius = height * source.radius / pixels;
  const geometry = new T.LatheGeometry(silhouette.map(([h, r]) => new T.Vector2(r * radius, h * height)), 80);
  const pos = geometry.getAttribute("position"), uv = geometry.getAttribute("uv");
  // Project the photographed front onto the bottle profile. The printed type and fruit
  // artwork follow the glass as it turns, with the same proportions as the packshot.
  for (let i = 0; i < uv.count; i++) {
    const level = pos.getY(i) / height;
    const cx = T.MathUtils.lerp(source.baseX, source.neckX, level);
    const sampleWidth = source.clearBase ? T.MathUtils.lerp(.27, .96, T.MathUtils.smoothstep(level, .22, .35)) : .96;
    const x = cx + pos.getX(i) * pixels / height * sampleWidth;
    uv.setXY(i, x / map.image.width, 1 - (source.bottom - level * pixels) / map.image.height);
  }
  const body = new T.Mesh(geometry, new T.MeshStandardMaterial({ map, roughness: .32, metalness: .025, envMapIntensity: .32 }));
  body.castShadow = true;
  group.add(body);
  const lidRadius = radius * .43;
  const cap = new T.Mesh(new T.CylinderGeometry(lidRadius, lidRadius, .17, 56), silver);
  cap.position.y = 2.607;
  group.add(cap);
  for (const y of [2.50, 2.535, 2.67]) {
    const rim = new T.Mesh(new T.TorusGeometry(lidRadius, .013, 6, 56), silver);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = y;
    group.add(rim);
  }
  const ribs = new T.InstancedMesh(new T.CylinderGeometry(.006, .006, .088, 4), silver, 64);
  const matrix = new T.Matrix4();
  for (let i = 0; i < ribs.count; i++) {
    const a = i * Math.PI * 2 / ribs.count;
    ribs.setMatrixAt(i, matrix.makeTranslation(Math.sin(a) * lidRadius, 2.625, Math.cos(a) * lidRadius));
  }
  group.add(ribs);
  const clasp = new T.CatmullRomCurve3([[.14,2.62,0],[.22,2.58,.005],[.23,2.47,.01],
    [.29,2.29,.025],[.26,2.25,.03],[.20,2.33,.03],[.18,2.49,.025],[.17,2.56,.01]]
    .map(([x,y,z])=>new T.Vector3(x,y,z)));
  group.add(new T.Mesh(new T.TubeGeometry(clasp, 36, .009, 6, false), silver));
  return group;
}

function block(parent: T.Group, geometry: T.BufferGeometry, color: string, x: number, y: number, z: number) {
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, roughness: .79 }));
  mesh.position.set(x,y,z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function plinth(parent: T.Group, x: number, z: number, radius: number, height: number, color: string) {
  const base = block(parent, new T.CylinderGeometry(radius, radius, height, 112), color, x, height / 2, z);
  const ridge = new T.InstancedMesh(new T.CylinderGeometry(.024, .024, height * .96, 7), base.material, 112);
  const matrix = new T.Matrix4();
  for (let i = 0; i < ridge.count; i++) {
    const a = i * Math.PI * 2 / ridge.count;
    ridge.setMatrixAt(i, matrix.makeTranslation(x + Math.cos(a)*radius, height/2, z + Math.sin(a)*radius));
  }
  ridge.receiveShadow = true;
  parent.add(ridge);
}

export async function createFruitcoFilm(canvas: HTMLCanvasElement) {
  const loader = new T.TextureLoader();
  const maps = await Promise.all(shots.map(s => loader.loadAsync("/media/work/fruitco/" + s.id + ".webp")));
  const renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: "low-power"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const env = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const studio = pmrem.fromScene(env, .045);
  pmrem.dispose();
  env.dispose();
  const scene = new T.Scene();
  scene.environment = studio.texture;
  scene.environmentIntensity = .4;
  for (const map of maps) { map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; }
  const camera = new T.PerspectiveCamera(34, 1, .05, 80);
  scene.add(new T.HemisphereLight(0xfff4ef, 0xe6bdb7, 1.5));
  const key = new T.DirectionalLight(0xfff1db, 2.25);
  key.position.set(-3.8, 6.5, 4.5);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left:-6, right:6, top:6, bottom:-6 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias=.015;
  scene.add(key);
  const silver = new T.MeshStandardMaterial({ color: "#c4c2c0", metalness: .9, roughness: .28, envMapIntensity: 2.2 });
  const sets = shots.map(()=>new T.Group());
  scene.add(...sets);
  const palette = ["#e9a9aa","#f2bb68","#c0dce6","#edbd61"];
  sets.forEach((set,i)=>{
    const floor = block(set,new T.PlaneGeometry(120,120),palette[i],0,-.015,0);
    floor.rotation.x = -Math.PI/2;
    floor.castShadow = false;
  });
  const heroes = [bottle(maps[0],strawberry,silver),bottle(maps[1],tropical,silver)];
  for (let i=0;i<2;i++) {
    const set=sets[i];
    plinth(set,0,0,1.04,.37,i ? "#f0aa55" : "#dc8181");
    heroes[i].position.y=.37;
    set.add(heroes[i]);
    // An offset circular flat and stepped wings catch the grazing studio light.
    const disk=block(set,new T.CylinderGeometry(2.1,2.1,.10,96),i ? "#ffda83" : "#f5bfc1",-.92,2.0,-2.7);
    disk.rotation.x=Math.PI/2;
    for(let j=0;j<3;j++) block(set,new T.BoxGeometry(.62,.34*(j+1),2.7),i ? "#daa151" : "#c77d80",2.0+j*.62,.17*(j+1),-.95);
  }

  const print = new T.Mesh(new T.PlaneGeometry(5,5*371/732), new T.MeshBasicMaterial({map:maps[2]}));
  const mount = block(sets[2],new T.BoxGeometry(5.08,5*371/732+.08,.065),"#faf3df",0,1.55,0);
  print.position.z=.034;
  mount.add(print);

  const lineup = new T.Group();
  sets[3].add(lineup);
  plinth(sets[3],0,-.74,2.04,.68,"#f0bf83");
  range.forEach(([top,bottom,neckX,baseX,radius],i)=>{
    const model = bottle(maps[3],{top,bottom,neckX,baseX,radius,clearBase:i<4},silver);
    model.scale.setScalar(.71);
    model.position.set(i<4 ? (i-1.5)*.9 : (i-5)*.99, i<4 ? .68 : 0, i<4 ? -.84 : 1.72);
    lineup.add(model);
  });
  const background = new T.Color();
  scene.background = background;
  const haze = new T.Fog(palette[0],10,22);
  scene.fog = haze;
  let lastWidth = 0, lastHeight = 0;
  function render(time: number) {
    const width=canvas.clientWidth, height=canvas.clientHeight;
    if (!width || !height) return;
    if(width!==lastWidth || height!==lastHeight) {
      lastWidth=width;lastHeight=height;
      renderer.setSize(width,height,false);
      camera.aspect=width/height;
      const portrait=width/height<1;
      camera.setViewOffset(width,height,portrait ? 0 : -width*.135,portrait ? -height*.008 : height*.012,width,height);
      camera.updateProjectionMatrix();
    }
    const index=shotAt(time);
    const phase=(time-shots[index].start)/((shots[index+1]?.start ?? duration)-shots[index].start);
    const ease=T.MathUtils.smoothstep(phase,0,1);
    sets.forEach((set,i)=>{set.visible=i===index;});
    background.set(palette[index]);
    haze.color.copy(background);
    if(index<2) {
      const direction=index ? -1 : 1;
      heroes[index].rotation.y=direction*(-.19+.46*ease);
      const distance=(index ? 6.05+.62*ease : 6.65-.68*ease)*Math.max(1,.65/camera.aspect);
      const angle=direction*(.19-.34*ease);
      camera.position.set(Math.sin(angle)*distance,2.38-.42*ease,Math.cos(angle)*distance);
      camera.lookAt(0,1.55+.1*ease,0);
    } else if(index===2) {
      const distance=Math.max(4.95,(camera.aspect<1 ? 7.7 : 11.5)/camera.aspect);
      mount.rotation.y=-.10+.18*ease;
      camera.position.set(-.38+.76*ease,1.75,distance-.22*ease);
      camera.lookAt(0,1.54,0);
    } else {
      const distance=Math.max(7.45,(camera.aspect<1 ? 7.95 : 10.4)/camera.aspect)+.47*(1-ease);
      camera.position.set(1.65-2.16*ease,2.37+.38*ease,distance);
      camera.lookAt(0,1.0,-.04);
    }
    renderer.render(scene,camera);
  }
  return { render, dispose() {
    const materials=new Set<T.Material>();
    scene.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();materials.add(o.material);if(o instanceof T.InstancedMesh)o.dispose();}});
    materials.forEach(m=>m.dispose()); maps.forEach(map=>map.dispose());
    key.shadow.dispose(); studio.dispose(); renderer.dispose();
  }};
}
