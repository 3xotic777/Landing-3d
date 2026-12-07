import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadPiece } from './models.js';
import toolpath from './print-path.json';

// Studio scene used to render the lightweight film on the cover.
export async function makePrinter(canvas, width = 960, height = 680) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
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
  const camera = new T.OrthographicCamera(
    (-3.5 * width) / height,
    (3.5 * width) / height,
    3.5,
    -3.5,
    0.1,
    90,
  );
  camera.position.set(5.7, 4.9, 9.8);
  camera.lookAt(0, 2.08, 0);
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
  const floor = box(0, -0.57, 0, 80, 0.4, 80, mat('#191919', 0.18, 0.84));
  box(0, -0.25, 0, 5.05, 0.45, 4.4, black, scene, 0.12);
  for (const x of [-1.9, 1.9])
    for (const z of [-1.65, 1.65]) cyl(x, 0.035, z, 0.16, 0.16, 0.16, silver);
  box(0, 0.12, 0, 4.84, 0.16, 4.05, silver);
  box(0, 0.224, 0, 4.83, 0.075, 4.04, mat('#323938', 0.65, 0.58));
  const grid = new T.GridHelper(4, 20, 0x707673, 0x575e5a);
  grid.position.y = 0.263;
  scene.add(grid);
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
  const head = new T.Group();
  gantry.add(head);
  box(0, 0.55, 0.29, 0.95, 0.83, 0.77, black, head, 0.095);
  box(0, 0.64, 0.683, 0.83, 0.58, 0.05, dark, head, 0.045);
  const fan = cyl(-0.095, 0.64, 0.725, 0.235, 0.235, 0.07, rail, head);
  fan.rotation.x = Math.PI / 2;
  for (let k = 0; k < 7; k++) {
    const ang = (k * Math.PI * 2) / 7;
    const blade = box(
      -0.095 + 0.103 * Math.sin(ang),
      0.64 + 0.103 * Math.cos(ang),
      0.77,
      0.096,
      0.169,
      0.025,
      dark,
      head,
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
  box(0, 0.21, 0.26, 0.36, 0.18, 0.37, gold, head);
  cyl(0, 0.084, 0.26, 0.126, 0.028, 0.16, gold, head, 6);
  box(0.02, 1.005, 0.29, 0.47, 0.065, 0.45, black, head);
  cyl(0.01, 1.066, 0.3, 0.084, 0.082, 0.093, silver, head);
  let tube, wire;
  const piece = await loadPiece('dragon-cristal');
  piece.position.y = 0.268;
  scene.add(piece);
  const clip = new T.Plane(new T.Vector3(0, -1, 0), 2);
  piece.traverse((o) => {
    if (!o.isMesh) return;
    o.material.color.set('#00C2B5');
    o.material.roughness = 0.46;
    o.material.clippingPlanes = [clip];
    o.material.clipShadows = true;
  });
  scene.add(new T.HemisphereLight(0xcfe6df, 0x242724, 1.02));
  const light = new T.DirectionalLight(0xffead1, 3.2);
  light.position.set(-4.8, 8, 6);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.normalBias = 0.012;
  scene.add(light);
  const rim = new T.DirectionalLight(0x9afdea, 2.7);
  rim.position.set(2, 4, -5);
  scene.add(rim);
  const fill = new T.DirectionalLight(0xb6c4c8, 1.2);
  fill.position.set(5, 3, 5);
  scene.add(fill);
  const tubing = mat('#b9c2aa', 0.12, 0.55);
  function draw(t) {
    const index = t * (toolpath.length - 1),
      idx = Math.floor(index),
      fraction = index - idx;
    const here = toolpath[idx],
      next = toolpath[Math.min(idx + 1, toolpath.length - 1)];
    const [x, y, z] = here.map((v, i) =>
      T.MathUtils.lerp(v, next[i], fraction),
    );
    clip.constant = 0.268 + y;
    gantry.position.set(0, clip.constant + 0.002, z - 0.26);
    head.position.x = x;
    for (const old of [tube, wire])
      if (old) {
        scene.remove(old);
        old.geometry.dispose();
      }
    tube = line(
      [
        [x + 0.01, clip.constant + 1.09, z + 0.04],
        [x + 0.13, clip.constant + 1.95, z - 0.08],
        [1.6, 5.45, -0.8],
        [2.49, 4.9, -1.44],
        [2.64, 2.8, -1.5],
      ],
      tubing,
      0.045,
    );
    wire = line(
      [
        [x - 0.23, clip.constant + 0.97, z - 0.03],
        [x - 0.5, clip.constant + 1.47, z - 0.16],
        [-1.72, clip.constant + 1.75, -0.75],
        [-2.6, clip.constant + 0.47, -1.29],
      ],
      black,
      0.075,
    );
    renderer.render(scene, camera);
  }
  return draw;
}
