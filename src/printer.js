import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadPiece } from './models.js';
import {
  applyPainting,
  loadPainting,
  samplePainting,
} from './design-material.js';

export const duration = 17;
const { lerp, smoothstep } = T.MathUtils;

// Follow the outer edge of the current slice. Working in world space keeps
// the tip on the same plane as the cut, including the base and the horns.
function traceDragon(piece) {
  const { min, max } = new T.Box3().setFromObject(piece, true);
  const count = 360;
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const angle = 2 * Math.PI * ((8.5 * i) / count - 0.2);
    return {
      y: lerp(min.y, max.y, i / count),
      dx: Math.cos(angle),
      dz: Math.sin(angle),
      x: 0,
      z: 0,
      score: -Infinity,
    };
  });
  const a = new T.Vector3(),
    b = new T.Vector3();
  piece.traverse((mesh) => {
    if (!mesh.isMesh) return;
    // applyPainting gives each face three consecutive vertices.
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      a.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(pos, i % 3 === 2 ? i - 2 : i + 1).applyMatrix4(
        mesh.matrixWorld,
      );
      if (a.y >= b.y) continue;
      const first = Math.ceil((count * (a.y - min.y)) / (max.y - min.y));
      for (let k = first; k <= count && points[k].y <= b.y; k++) {
        const p = points[k],
          f = (p.y - a.y) / (b.y - a.y);
        const x = lerp(a.x, b.x, f),
          z = lerp(a.z, b.z, f);
        const score = x * p.dx + z * p.dz - 2 * Math.abs(x * p.dz - z * p.dx);
        if (score > p.score) Object.assign(p, { x, z, score });
      }
    }
  });
  // Ease through travel moves between separate islands of a layer.
  let path = points.map(({ x, z }) => new T.Vector3(x, 0, z));
  for (let pass = 0; pass < 11; pass++) {
    path = path.map((p, i) =>
      p
        .clone()
        .lerp(path[Math.max(i - 1, 0)], 1 / 3)
        .lerp(path[Math.min(i + 1, count)], 1 / 4),
    );
  }
  const curve = new T.CatmullRomCurve3(path);
  return (fraction) =>
    curve.getPoint(fraction).setY(lerp(min.y, max.y, fraction));
}

// Use the winding count of the cut mesh to fill only solid areas of each
// layer. Looking down at the first few layers should never reveal a shell.
function capSlices(piece, plane, scene) {
  for (const side of [T.BackSide, T.FrontSide]) {
    const op =
      side === T.BackSide ? T.IncrementWrapStencilOp : T.DecrementWrapStencilOp;
    const mask = new T.MeshBasicMaterial({
      side,
      depthWrite: false,
      depthTest: false,
      colorWrite: false,
      clippingPlanes: [plane],
      stencilWrite: true,
      stencilZPass: op,
    });
    const faces = piece.clone();
    faces.traverse((o) => {
      if (!o.isMesh) return;
      o.material = mask;
      o.castShadow = o.receiveShadow = false;
      o.renderOrder = 1;
    });
    scene.add(faces);
  }
  const cap = new T.Mesh(
    new T.PlaneGeometry(4, 4),
    new T.MeshStandardMaterial({
      color: '#bcafff',
      roughness: 0.6,
      stencilWrite: true,
      stencilFunc: T.NotEqualStencilFunc,
      stencilRef: 0,
    }),
  );
  cap.material.onBeforeCompile = (shader) => {
    shader.defines.USE_UV = '';
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      'diffuseColor.rgb *= 0.91 + 0.09 * cos((vUv.x + vUv.y) * 632.0);',
    );
  };
  cap.receiveShadow = true;
  cap.renderOrder = 2;
  cap.rotation.x = -Math.PI / 2;
  scene.add(cap);
  return cap;
}

// Studio scene used to render the lightweight film on the cover.
export async function makePrinter(canvas, width = 1440, height = 960) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    stencil: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.localClippingEnabled = true;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    bg = '#171717';
  scene.background = new T.Color(bg);
  scene.fog = new T.FogExp2(bg, 0.038);
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.45;
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 90);
  const mat = (color, metalness = 0.4, roughness = 0.32) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const black = mat('#222827', 0.72),
    rail = mat('#4e5858', 0.84),
    dark = mat('#101413', 0.2, 0.65),
    silver = mat('#9ea8a3', 0.9, 0.25),
    gold = mat('#c59954', 0.74),
    teal = mat('#43ccb4', 0.38);
  function body(geometry, material, x, y, z, parent = scene) {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function box(x, y, z, w, h, d, m, parent = scene, r = 0.025) {
    return body(
      new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 3, h / 3, d / 3)),
      m,
      x,
      y,
      z,
      parent,
    );
  }
  function cyl(x, y, z, r1, r2, h, m, parent = scene, n = 32) {
    return body(new T.CylinderGeometry(r1, r2, h, n), m, x, y, z, parent);
  }
  function line(points, m, r = 0.018, parent = scene) {
    return body(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        36,
        r,
        8,
        false,
      ),
      m,
      0,
      0,
      0,
      parent,
    );
  }
  box(0, -0.57, 0, 80, 0.4, 80, mat('#191919', 0.18, 0.84));
  box(0, -0.25, 0, 5.05, 0.45, 4.4, black, scene, 0.12);
  for (const x of [-1.9, 1.9])
    for (const z of [-1.65, 1.65]) cyl(x, 0.035, z, 0.16, 0.16, 0.16, silver);
  box(0, 0.12, 0, 4.84, 0.16, 4.05, silver);
  box(0, 0.224, 0, 4.83, 0.075, 4.04, mat('#323938', 0.38, 0.64));
  const grid = new T.GridHelper(4, 20, 0x707673, 0x575e5a);
  grid.position.y = 0.263;
  scene.add(grid);
  const marks = new T.MeshBasicMaterial({ color: '#9bcdc4' });
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      box(x * 1.48, 0.263, z * 1.6, 0.26, 0.001, 0.018, marks);
      box(x * 1.6, 0.263, z * 1.48, 0.018, 0.001, 0.26, marks);
    }
  }
  for (const x of [-2.12, 2.12])
    for (const z of [-1.68, 1.68])
      cyl(x, 0.27, z, 0.072, 0.072, 0.013, black, scene, 6);
  // Grooves, guide rods and fasteners on the machined aluminium gantry.
  for (const x of [-2.64, 2.64]) {
    box(x, 2.95, -1.42, 0.31, 6.5, 0.37, black);
    for (const offset of [-0.095, 0.09])
      box(x + offset, 2.96, -1.21, 0.024, 6.49, 0.025, rail);
    cyl(x - 0.18, 2.8, -1.18, 0.042, 0.042, 5.9, silver);
    box(x, 0.05, -1.42, 0.49, 0.6, 0.7, black);
  }
  box(0, 5.97, -1.42, 5.58, 0.35, 0.38, black);
  const gantry = new T.Group();
  scene.add(gantry);
  box(0, 0.55, 0, 5.75, 0.28, 0.28, black, gantry);
  for (const off of [-0.073, 0.073])
    box(0, 0.55 + off, 0.154, 5.74, 0.038, 0.033, silver, gantry);
  box(0, 0.53, 0.17, 5.7, 0.042, 0.032, dark, gantry);
  const rails = new T.Group();
  scene.add(rails);
  for (const x of [-2.64, 2.64]) {
    box(x, 0.55, -1.42, 0.49, 0.57, 0.57, black, rails);
    box(x, 0.55, -0.16, 0.23, 0.28, 2.79, black, rails);
    box(x, 0.69, -0.16, 0.088, 0.05, 2.79, silver, rails);
    box(x, 0.55, 0, 0.42, 0.42, 0.5, black, gantry);
    box(x, 0.55, 0.25, 0.19, 0.04, 0.04, teal, gantry);
  }
  const head = new T.Group();
  gantry.add(head);
  box(0, 0.59, 0.29, 0.95, 0.75, 0.77, black, head, 0.095);
  box(0, 0.64, 0.683, 0.83, 0.58, 0.05, dark, head, 0.045);
  const fan = cyl(-0.095, 0.64, 0.725, 0.235, 0.235, 0.07, rail, head);
  fan.rotation.x = Math.PI / 2;
  const rotor = new T.Group();
  head.add(rotor);
  rotor.position.set(-0.095, 0.64, 0.77);
  for (let k = 0; k < 7; k++) {
    const ang = (k * Math.PI * 2) / 7;
    const blade = box(
      0.103 * Math.sin(ang),
      0.103 * Math.cos(ang),
      0,
      0.096,
      0.169,
      0.025,
      dark,
      rotor,
      0.018,
    );
    blade.rotation.z = -ang - 0.45;
  }
  const hub = cyl(-0.095, 0.64, 0.79, 0.068, 0.068, 0.024, black, head);
  hub.rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++)
    box(0.236, 0.53 + i * 0.07, 0.724, 0.15, 0.021, 0.022, rail, head);
  for (const sx of [-0.36, 0.36])
    for (const sy of [0.4, 0.86]) {
      const screw = cyl(sx, sy, 0.733, 0.033, 0.033, 0.025, silver, head, 6);
      screw.rotation.x = Math.PI / 2;
    }
  box(0, 0.237, 0.26, 0.36, 0.124, 0.37, gold, head);
  cyl(0, 0.093, 0.26, 0.126, 0.028, 0.18, gold, head, 6);
  box(0.02, 1.005, 0.29, 0.47, 0.065, 0.45, black, head);
  cyl(0.01, 1.066, 0.3, 0.084, 0.082, 0.093, silver, head);
  const diode = new T.MeshBasicMaterial({
    color: '#24ffdc',
    toneMapped: false,
  });
  box(0.235, 0.825, 0.723, 0.14, 0.026, 0.024, diode, head);
  box(0, 0.274, 0.678, 0.36, 0.032, 0.027, diode, head);
  const tipLight = new T.PointLight(0x94fff9, 0, 0.85, 2);
  tipLight.position.set(0, 0.105, 0.41);
  head.add(tipLight);
  let tube, wire;
  const [piece, painting] = await Promise.all([
    loadPiece('dragon-cristal'),
    loadPainting('dragon-cristal'),
  ]);
  applyPainting(piece, painting);
  piece.position.y = 0.264 - new T.Box3().setFromObject(piece, true).min.y;
  scene.add(piece);
  const trace = traceDragon(piece);
  const clip = new T.Plane(new T.Vector3(0, -1, 0), 0);
  const cap = capSlices(piece, clip, scene);
  const enamel = new T.MeshStandardMaterial({
    map: painting.texture,
    roughness: 0.46,
    toneMapped: false,
    fog: false,
    clippingPlanes: [clip],
    clipShadows: true,
    side: T.DoubleSide,
  });
  enamel.color.setScalar(0.56);
  enamel.onBeforeCompile = (shader) => samplePainting(shader, painting.texture);
  piece.traverse((o) => {
    if (!o.isMesh) return;
    o.material.dispose();
    o.material = enamel;
  });
  scene.add(new T.HemisphereLight(0xfffaff, 0x8894c4, 1.1));
  const light = new T.DirectionalLight(0xfff4e7, 2.25);
  light.position.set(-4.8, 8, 6);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.normalBias = 0.007;
  light.shadow.radius = 3;
  scene.add(light);
  const rim = new T.DirectionalLight(0x8ffff5, 1.85);
  rim.position.set(2, 4, -5);
  scene.add(rim);
  const fill = new T.DirectionalLight(0xeaeeff, 1.1);
  fill.position.set(5, 3, 5);
  scene.add(fill);
  const tubing = mat('#e4efff', 0.12, 0.55);
  // A low studio light separates the dark machine from the backdrop.
  const bounce = new T.PointLight(0x2ad4c1, 14, 12);
  bounce.position.set(0.4, 2.2, -4.4);
  scene.add(bounce);
  // A short dissolve back to the actual opening frame closes the loop.
  const opening = document.createElement('canvas');
  opening.width = width;
  opening.height = height;
  const startFrame = new T.CanvasTexture(opening);
  startFrame.colorSpace = T.SRGBColorSpace;
  const dissolve = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({
      map: startFrame,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  dissolve.position.z = -1;
  const overlay = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2);
  const parked = new T.Vector3(0.06, 0.69, -0.09);
  const finish = trace(1);
  function draw(t) {
    const time = t * duration;
    const progress = T.MathUtils.clamp((time - 0.65) / 12.2, 0, 1);
    const tip = trace(progress);
    clip.constant = tip.y;
    if (!progress) clip.constant -= 0.01;
    if (progress === 1) clip.constant += 0.01;
    cap.visible = progress > 0 && progress < 1;
    cap.position.y = clip.constant;
    cap.material.color.set(progress < 0.122 ? '#6353bb' : '#cbd6ff');
    tip.lerp(parked, 1 - smoothstep(time, 0, 0.65));
    tip.y += 0.35 * smoothstep(time, 12.85, 13.42);
    const retract = smoothstep(time, 13.1, 14.16);
    const x = lerp(tip.x, 1.87, retract);
    const z = lerp(tip.z, -0.75, retract);
    const y = lerp(tip.y, finish.y + 1.17, retract);
    gantry.position.set(0, y, z - 0.26);
    rails.position.y = y;
    head.position.x = x;
    rotor.rotation.z = -time * 11;
    tipLight.intensity =
      0.096 *
      smoothstep(time, 0.1, 0.63) *
      (1 - smoothstep(time, 12.85, 13.25));

    // Pull back as the gantry rises, then move in for the finished enamel.
    const rise = smoothstep(progress, 0.04, 1);
    const reveal = smoothstep(time, 12.95, 16.4);
    const size = 3.94 + 1.7 * rise - 0.83 * reveal;
    const target = 0.93 + 0.89 * rise - 0.11 * reveal;
    const azimuth = 0.48 - 0.27 * rise - 0.29 * reveal;
    const elevation = 0.338 - 0.17 * rise;
    const radius = 11 * Math.cos(elevation);
    camera.position.set(
      radius * Math.sin(azimuth),
      target + 11 * Math.sin(elevation),
      radius * Math.cos(azimuth),
    );
    camera.lookAt(0, target, 0);
    camera.left = (-0.57 * size * width) / height;
    camera.right = (0.43 * size * width) / height;
    camera.top = size / 2;
    camera.bottom = -size / 2;
    camera.updateProjectionMatrix();
    for (const old of [tube, wire])
      if (old) {
        scene.remove(old);
        old.geometry.dispose();
      }
    tube = line(
      [
        [x + 0.01, y + 1.09, z + 0.04],
        [x + 0.13, y + 1.95, z - 0.08],
        [1.6, 5.45, -0.8],
        [2.49, 4.9, -1.44],
        [2.64, 2.8, -1.5],
      ],
      tubing,
      0.045,
    );
    wire = line(
      [
        [x - 0.23, y + 0.97, z - 0.03],
        [x - 0.5, y + 1.47, z - 0.16],
        [-1.72, y + 1.75, -0.75],
        [-2.6, y + 0.47, -1.29],
      ],
      black,
      0.075,
    );
    renderer.render(scene, camera);
    if (time > duration - 0.55) {
      dissolve.material.opacity = smoothstep(time, duration - 0.55, duration);
      renderer.autoClear = false;
      renderer.render(dissolve, overlay);
      renderer.autoClear = true;
    }
  }
  draw(0);
  opening.getContext('2d').drawImage(canvas, 0, 0);
  return draw;
}
