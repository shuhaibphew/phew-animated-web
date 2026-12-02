import { courtyardWindow as win, plan } from "./plan";
import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

/** Project window light onto the actual world geometry, including the moving visitor.
 * The directional light still supplies the BRDF, contact shadows and metal highlights.
 */
export function applyDaylight(root: T.Object3D, windowMask: T.Texture, curtainOpening: T.Uniform<number>) {
  const materials = new Set<T.MeshStandardMaterial>();
  root.traverse((object) => {
    if (
      object instanceof T.Mesh &&
      object.material instanceof T.MeshStandardMaterial
    )
      materials.add(object.material);
  });
  for (const mat of materials) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.studioWindow = { value: windowMask };
      shader.uniforms.curtainOpening = curtainOpening;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 studioPosition;",
        )
        .replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nstudioPosition = (modelMatrix * vec4(transformed, 1.)).xyz;",
        );
      const lighting = T.ShaderChunk.lights_fragment_begin.replace(
        "getDirectionalLightInfo( directionalLight, directLight );",
        "getDirectionalLightInfo( directionalLight, directLight );\ndirectLight.color *= studioDaylight(studioPosition);",
      );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
        varying vec3 studioPosition;
        uniform sampler2D studioWindow;
        uniform float curtainOpening;
        // Trace back to the roller's lower rail and the black window frame.
        float courtyardSun(vec3 p) {
          float depth = p.z - ${win.z.toFixed(3)};
          vec2 hit = vec2(p.x - .24 * depth, p.y + .54 * depth);
          float penumbra = .018 + .012 * max(depth, 0.);
          float rail = mix(${win.sill}, ${win.head - 0.055}, curtainOpening);
          float edge = min(min(hit.x - ${win.left.toFixed(3)}, ${win.right} - hit.x),
                           min(hit.y - ${win.sill}, rail - hit.y));
          float pane = (hit.x - ${win.left.toFixed(3)}) / ${((win.right-win.left)/win.panes).toFixed(3)};
          float frame = min(abs(fract(pane + .5) - .5) * ${((win.right-win.left)/win.panes).toFixed(3)}, abs(hit.y - 1.54));
          return smoothstep(-penumbra, penumbra, edge) * smoothstep(.007, .025 + penumbra, frame)
                 * smoothstep(0.,.08,depth) * smoothstep(0.,.05,curtainOpening);
        }
        vec3 studioDaylight(vec3 p) {
          // Parallel rays meet the stone and the plaster at the same mullion.
          vec2 at = vec2((p.x + .76 * p.z + 1.03) / 4.6, (p.y - .59 * p.z + 1.38) / 4.5);
          float sun = texture2D(studioWindow, vec2(at.x, clamp(at.y, .002, .998))).r;
          float entrance = smoothstep(-2.5, .12, p.z);
          float studio = .11 + .54 * exp(-.075 * abs(p.z - ${plan.studioBack + 0.12}));
          float blinds = smoothstep(.08,.33, abs(fract((p.x + .76*p.z + p.y*.31)*.86)-.5));
          float sideWindow = texture2D(studioWindow,vec2((p.z-.48*p.x)/4.2,clamp((p.y+.38*(p.x - ${plan.left}))*.24+.1,0.,1.))).r;
          vec3 indoor = mix(vec3(1.0,.79,.69),vec3(.76,.85,1.),smoothstep(1.,7.,-p.z));
          return mix(indoor * studio * mix(.21,.65,blinds) + vec3(.85,.49,.28)*sideWindow * exp(-.48 * abs(p.z - ${plan.studioBack.toFixed(3)})), vec3(1.,.52,.27) * sun * (.36 + .74 * exp(-.048*(p.x-1.2)*(p.x-1.2))), entrance);
        }`,
        )
        .replace("#include <lights_fragment_begin>", lighting)
        .replace(
          "#include <aomap_fragment>",
          `#include <aomap_fragment>
          float sill = min(abs(studioPosition.y), abs(3.05 - studioPosition.y));
          float perimeter = min(abs(abs(studioPosition.x)-${plan.right - 0.075}),min(abs(studioPosition.z - ${plan.studioBack + 0.075}), abs(studioPosition.z)));
          float joint = 1. - .36 * exp(-4.*(sill + perimeter));
          reflectedLight.indirectDiffuse *= joint;
          float ceiling = smoothstep(2.91,3.045,studioPosition.y) * smoothstep(-2.,.4,studioPosition.z);
          float bounce = exp(-.042*pow(abs(studioPosition.x-.8),2.)-.20*pow(abs(studioPosition.z-.45),2.));
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.29,.135,.057) * ceiling * bounce;
          float officeCeiling = smoothstep(2.87,3.045,studioPosition.y)*(1.-smoothstep(-1.4,0.,studioPosition.z));
          float skyBounce = .18+.30*exp(-.38*abs(studioPosition.x+5.7))+.32*exp(-.29*abs(studioPosition.z - ${plan.studioBack + 0.12}));
          reflectedLight.indirectDiffuse += diffuseColor.rgb*vec3(.86,.80,.72)*officeCeiling*skyBounce;
          float exposure = courtyardSun(studioPosition);
          vec3 sunDirection = normalize(mat3(viewMatrix) * vec3(-.24, .54, -1.));
          float facing = max(dot(normal, sunDirection), 0.);
          float warmBounce = curtainOpening * exp(-.38 * length(studioPosition.xz - vec2(${((win.left+win.right)/2).toFixed(3)},${win.z.toFixed(3)})));
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(2.8,1.72,.94) * exposure * facing;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.32,.15,.085) * warmBounce;
        `,
        );
    };
    mat.customProgramCacheKey = () => "studio-window-daylight-v2";
  }
}

/** A reduced-resolution planar reflection of the actual hall, softened by stone texture. */
export function polishedFloor(stone: T.Texture) {
  const floor = new Reflector(new T.PlaneGeometry(24, 25.6), {
    textureWidth: 384,
    textureHeight: 256,
    multisample: 0,
    clipBias: 0.002,
    shader: {
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        stone: { value: null },
      },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 reflection; varying vec3 surface;
        void main(){ surface=(modelMatrix*vec4(position,1.)).xyz;
        reflection=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D stone;
        varying vec4 reflection; varying vec3 surface;
        void main(){if(surface.z<0. && (abs(surface.x)>${plan.right} || surface.z<${plan.studioBack.toFixed(3)})) discard; vec2 uv=reflection.xy/reflection.w;
          float grain=texture2D(stone,surface.xz/.92).r;
          vec2 blur=vec2(.0018,.0032)*(1.+grain*2.);
          uv+=vec2(grain-.32,grain-.32)*.004;
          vec3 glow=texture2D(tDiffuse,uv).rgb*.36;
          glow+=(texture2D(tDiffuse,uv+blur).rgb+texture2D(tDiffuse,uv-blur).rgb+
          texture2D(tDiffuse,uv+vec2(blur.x,-blur.y)).rgb+texture2D(tDiffuse,uv+vec2(-blur.x,blur.y)).rgb)*.16;
          float grazing=1.-clamp(normalize(cameraPosition-surface).y,0.,1.);
          gl_FragColor=vec4(glow,(.09+.45*grazing*grazing)*mix(.34,1.,smoothstep(-.5,.3,surface.z)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  const mat = floor.material as T.ShaderMaterial;
  mat.uniforms.stone.value = stone;
  mat.transparent = true;
  mat.depthWrite = false;
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(-4.5, 0.016, -6.2);
  floor.renderOrder = 1;
  const render = floor.onBeforeRender.bind(floor);
  let previous = -Infinity;
  floor.onBeforeRender = (...args) => {
    const now = performance.now();
    if (now - previous < 80) return;
    previous = now;
    render(...args);
  };
  return floor;
}
