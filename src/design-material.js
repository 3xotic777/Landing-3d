import * as THREE from 'three';

// The drawing records four ink indices at increasing depths behind each point on
// the reference surface. Eyes and appliqués stay on the face as the model turns.
export async function loadDesignMap(design, kind) {
  const map = await new THREE.TextureLoader().loadAsync('/disenos/' + design.key + '-' + kind + '.png');
  map.flipY = false;
  map.generateMipmaps = false;
  map.minFilter = map.magFilter = THREE.NearestFilter;
  map.colorSpace = THREE.NoColorSpace;
  return map;
}

export function paintMaterial(shader, projection, map, surface) {
  Object.assign(shader.uniforms, {
    inkMap: { value: map },
    inkBasis: { value: new THREE.Matrix3().set(...projection.basis) },
    inkScale: { value: new THREE.Vector2(...projection.scale) },
    inkPixels: { value: new THREE.Vector2(map.image.width, map.image.height) },
    inkSurface: { value: surface },
    inkOrigin: { value: new THREE.Vector3(...projection.origin) },
    inkRadius: { value: projection.radius },
  });
  shader.vertexShader = 'varying vec3 designPosition, surfacePosition; uniform mat3 inkBasis; uniform vec3 inkOrigin; uniform float inkRadius;\n'
    + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 point = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
      point = instanceMatrix * point;
      #endif
      vec3 world = (modelMatrix * point).xyz;
      surfacePosition = (vec3(world.x, -world.z, world.y) - inkOrigin) / inkRadius;
      designPosition = inkBasis * surfacePosition;`);
  shader.fragmentShader = (surface ? '#define USE_INK_SURFACE\n' : '') + `varying vec3 designPosition, surfacePosition;
    uniform vec3 inks[4];
    uniform sampler2D inkMap, inkSurface;
    uniform vec2 inkScale, inkPixels;
    vec3 pigmentAt(vec2 texel, vec3 body) {
      vec3 codes = floor(texture2D(inkMap, (texel + .5) / inkPixels).rgb * 255. + .5);
      float depth = (codes.g * 256. + codes.b) / 16383.75 - 2. - designPosition.z;
      #ifdef USE_INK_SURFACE
      return mix(inks[int(mod(codes.r, 4.))], body, clamp((depth - .018) / .04, 0., 1.));
      #else
      float tier = step(.085, depth) + step(.28, depth) + step(.62, depth);
      int ink = int(mod(floor(codes.r / exp2(2. * tier)), 4.));
      return inks[ink];
      #endif
    }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 uvInk = vec2(.5) + .5 * designPosition.xy * inkScale * vec2(1., -1.);
      vec2 pixel = clamp(uvInk, 0., 1.) * inkPixels - .5;
      vec2 cell = floor(pixel), subpixel = fract(pixel);
      vec3 body = vec3(1.);
      #ifdef USE_INK_SURFACE
      // 96 depth slices of the sculpture, arranged in a 12 by 8 texture.
      vec3 voxel = clamp(floor((surfacePosition + 1.) * 48.), 0., 95.);
      vec2 tile = vec2(mod(voxel.z, 12.), floor(voxel.z / 12.));
      vec2 surfaceUV = (tile * 96. + voxel.xy + .5) / vec2(1152., 768.);
      body = inks[int(floor(texture2D(inkSurface, surfaceUV).r * 3. + .5))];
      #endif
      vec3 lower = mix(pigmentAt(cell, body), pigmentAt(cell + vec2(1., 0.), body), subpixel.x);
      vec3 upper = mix(pigmentAt(cell + vec2(0., 1.), body), pigmentAt(cell + 1., body), subpixel.x);
      diffuseColor.rgb *= mix(lower, upper, subpixel.y);`);
}
