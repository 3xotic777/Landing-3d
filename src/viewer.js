import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadPiece, lights } from './models.js';

export async function showModel(host, id, { still = false } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#c7c1b5');
  scene.fog = new THREE.FogExp2('#c7c1b5', 0.057);
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: still,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 60);
  let obj;
  try {
    obj = await loadPiece(id);
  } catch (err) {
    renderer.dispose();
    throw err;
  }
  scene.add(obj);
  lights(scene);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: '#b6b0a4', roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.015;
  ground.receiveShadow = true;
  scene.add(ground);
  const box = new THREE.Box3().setFromObject(obj, true),
    size = box.getSize(new THREE.Vector3());
  const target = new THREE.Vector3(0, size.y * 0.49, 0),
    distance = Math.max(size.y, size.x * 0.89, size.z * 0.81) * 2.45;
  camera.position.set(
    distance * 0.28,
    target.y + distance * 0.2,
    distance * 0.92,
  );
  camera.lookAt(target);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target);
  controls.enablePan = false;
  controls.minDistance = distance * 0.58;
  controls.maxDistance = distance * 2;
  controls.maxPolarAngle = Math.PI * 0.488;
  controls.update();
  host.replaceChildren(renderer.domElement);
  const draw = () => renderer.render(scene, camera);
  const resize = () => {
    if (!host.clientWidth || !host.clientHeight) return;
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    draw();
  };
  const canvas = renderer.domElement;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let frameId = 0,
    previous = 0;
  function animate(now) {
    if (!previous) previous = now;
    controls.update(Math.min((now - previous) / 1000, 0.05));
    previous = now;
    frameId = requestAnimationFrame(animate);
  }
  function motion() {
    cancelAnimationFrame(frameId);
    previous = 0;
    controls.autoRotate = !still && !preference.matches;
    controls.autoRotateSpeed = 0.7;
    if (controls.autoRotate) frameId = requestAnimationFrame(animate);
  }
  if (!still) {
    canvas.tabIndex = 0;
    canvas.setAttribute(
      'aria-label',
      'Modelo 3D. Arrastra o usa las flechas para girar. Usa más y menos para acercar o alejar.',
    );
    canvas.addEventListener('keydown', (event) => {
      const offset = camera.position.clone().sub(target),
        spherical = new THREE.Spherical().setFromVector3(offset);
      switch (event.key) {
        case 'ArrowLeft':
          spherical.theta -= 0.12;
          break;
        case 'ArrowRight':
          spherical.theta += 0.12;
          break;
        case 'ArrowUp':
          spherical.phi = Math.max(0.1, spherical.phi - 0.09);
          break;
        case 'ArrowDown':
          spherical.phi = Math.min(
            controls.maxPolarAngle,
            spherical.phi + 0.09,
          );
          break;
        case '+':
        case '=':
          spherical.radius = Math.max(
            controls.minDistance,
            spherical.radius * 0.9,
          );
          break;
        case '-':
          spherical.radius = Math.min(
            controls.maxDistance,
            spherical.radius * 1.1,
          );
          break;
        default:
          return;
      }
      event.preventDefault();
      camera.position.copy(target).add(offset.setFromSpherical(spherical));
      controls.update();
      draw();
    });
    controls.addEventListener('start', () => {
      controls.autoRotate = false;
      cancelAnimationFrame(frameId);
    });
    preference.addEventListener('change', motion);
    motion();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  controls.addEventListener('change', draw);
  resize();
  return {
    renderer,
    dispose() {
      cancelAnimationFrame(frameId);
      preference.removeEventListener('change', motion);
      ro.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const material of [o.material].flat().filter(Boolean)) {
          for (const value of Object.values(material))
            if (value?.isTexture) value.dispose();
          material.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
