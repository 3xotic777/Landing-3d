import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadPiece, lights } from './models.js';
import { isStoredModel } from './glb.js';
import { loadPainting, applyPainting, samplePainting } from './design-material.js';
import { pleatedBowlMaterial } from './pleated-bowl.js';

export async function showModel(host, id, { still = false, colors, design, pose } = {}) {
  const scene = new THREE.Scene();
  const bowl = id === 'cuenco';
  const petals = bowl && design?.pattern === 'petals';
  const backdrop = colors ? '#dcd7ca' : '#c7c1b5';
  if (!petals) {
    scene.background = new THREE.Color(backdrop);
    scene.fog = new THREE.FogExp2(backdrop, 0.057);
  }
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: petals,
    preserveDrawingBuffer: still,
  });
  renderer.setPixelRatio(Math.min(petals ? Math.max(1.5, devicePixelRatio) : devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = !petals;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 60);
  let obj, painting;
  try {
    obj = await loadPiece(id);
    if (design?.paintedMesh) {
      painting = await loadPainting(design.key);
      applyPainting(obj, painting);
    }
  } catch (err) {
    painting?.texture.dispose();
    obj?.traverse((mesh) => {
      mesh.geometry?.dispose();
      for (const material of [mesh.material].flat()) material?.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
    throw err;
  }
  scene.add(obj);
  if (!petals) lights(scene);
  if (painting) {
    // View the filament swatches under neutral light, with soft fill in the recesses.
    for (const light of scene.children.filter((child) => child.isLight)) {
      light.color.set(0xffffff);
      if (light.isHemisphereLight) {
        light.groundColor.set(0xffffff);
        light.intensity = design.satin ? 1.12 : 1.5;
      } else if (light.isDirectionalLight) {
        light.intensity *= design.satin ? 0.91 : 0.72;
      }
    }
    if (design.satin) {
      // Light the raised scales across the shadow side as the camera turns.
      const rim = new THREE.DirectionalLight(0xffffff, 0.9);
      rim.position.set(5, 0.6, 1.2);
      scene.add(rim);
    }
  }
  if (!petals) {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 100),
      new THREE.MeshStandardMaterial({ color: colors ? '#d4cfc3' : '#b6b0a4', roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.015;
    ground.receiveShadow = true;
    scene.add(ground);
  }
  const box = new THREE.Box3().setFromObject(obj, true),
    size = box.getSize(new THREE.Vector3());
  // Each band follows a real horizontal print layer and stays put as the camera moves.
  const inks = { value: Array.from({ length: 4 }, () => new THREE.Color()) };
  const count = { value: 1 };
  if (petals) {
    obj.material.dispose();
    obj.material = pleatedBowlMaterial(design.inks);
  } else if (colors) {
    const filament = new THREE.MeshStandardMaterial({ roughness: 0.68, side: THREE.DoubleSide });
    if (painting) {
      filament.map = painting.texture;
      filament.roughness = design.satin ? 0.48 : 0.9;
      filament.toneMapped = false;
      filament.fog = false;
    }
    filament.customProgramCacheKey = () => painting ? 'painted-triangles' : 'filament-layers';
    filament.onBeforeCompile = (shader) => {
      if (painting) return samplePainting(shader, painting.texture);
      Object.assign(shader.uniforms, { inks, inkCount: count, inkBase: { value: box.min.y },
        inkHeight: { value: Math.max(size.y, 0.0001) } });
      shader.vertexShader = 'varying float printY;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         vec4 layerPosition = vec4(transformed, 1.);
         #ifdef USE_INSTANCING
         layerPosition = instanceMatrix * layerPosition;
         #endif
         printY = (modelMatrix * layerPosition).y;`);
      shader.fragmentShader = 'varying float printY; uniform vec3 inks[4]; uniform float inkCount, inkBase, inkHeight;\n'
        + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          float band = floor(clamp((printY-inkBase)/inkHeight, 0., .99999) * inkCount);
          diffuseColor.rgb *= inks[int(band)];`);
    };
    const shadedFilament = filament.clone();
    // Imported meshes carry the lighting baked into their original neutral finish.
    shadedFilament.vertexColors = !painting;
    shadedFilament.onBeforeCompile = filament.onBeforeCompile;
    shadedFilament.customProgramCacheKey = filament.customProgramCacheKey;
    const old = new Set();
    obj.traverse((mesh) => {
      if (mesh.isMesh) {
        [mesh.material].flat().forEach((material) => old.add(material));
        mesh.material = !isStoredModel(id) && mesh.geometry.hasAttribute('color') ? shadedFilament : filament;
      }
    });
    for (const material of old) {
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      material.dispose();
    }
  }
  const target = new THREE.Vector3(0, size.y * 0.49, 0),
    distance = Math.max(size.y, size.x * 0.89, size.z * 0.81) * 2.45;
  camera.position.set(
    distance * 0.28,
    target.y + distance * (bowl ? 0.275 : 0.2),
    distance * 0.92,
  );
  camera.lookAt(target);
  if (pose?.camera) camera.position.fromArray(pose.camera);
  else if (Number.isFinite(pose?.azimuth)) {
    const radius = Math.hypot(camera.position.x, camera.position.z);
    camera.position.x = radius * Math.sin(pose.azimuth);
    camera.position.z = radius * Math.cos(pose.azimuth);
  }
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target);
  controls.enablePan = false;
  controls.minDistance = distance * 0.58;
  controls.maxDistance = distance * 2;
  controls.maxPolarAngle = Math.PI * 0.488;
  controls.update();
  host.classList.toggle('pleated-bowl', petals);
  host.replaceChildren(renderer.domElement);
  const draw = () => {
    if (bowl) {
      // Leave space for the full rim as the orbital camera approaches the top.
      const overhead = Math.cos(controls.getPolarAngle());
      const zoom = Math.min(camera.aspect, 1.17 - 0.18 * overhead ** 4);
      if (camera.zoom !== zoom) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
      }
    }
    renderer.render(scene, camera);
  };
  function setColors(next) {
    next.forEach((hex, i) => inks.value[i].set(hex));
    count.value = next.length;
    draw();
  }
  if (colors) setColors(colors);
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
    getPose: () => ({ camera: camera.position.toArray(), azimuth: controls.getAzimuthalAngle() }),
    setColors,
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
