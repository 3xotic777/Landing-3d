import { Color, ShaderMaterial } from 'three';

// Keep the decoration in object space. One petal spans two of the thirty
// flutes, following their twist all the way from the foot to the lip.
const finish = `
float inkEdge(float distanceToEdge) {
  float aa = max(0.00005, 0.55 * fwidth(distanceToEdge));
  return 1.0 - smoothstep(-aa, aa, distanceToEdge);
}

vec3 bowlFinish(vec3 point, vec3 n) {
  float t = clamp(point.z / 0.95, 0.0, 1.0);
  float angle = atan(-point.y, point.x);
  float flute = 30.0 * angle - 2.0 * t;
  float radius = (0.43 + 0.94 * sin(1.28 * t)) * (1.0 + 0.035 * cos(flute));
  float wall = length(point.xy) / radius;
  float inside = inkEdge(wall - 0.977) * step(0.01, t);
  float wave = abs(sin(flute / 4.0));
  float crown = 0.25 + 0.53 * pow(max(0.0, 1.0 - pow(wave, 1.41)), 0.62);
  float edge = t - crown;
  vec3 clay = mix(pigment[0], pigment[3], inkEdge(edge));
  clay = mix(clay, pigment[2], inkEdge(abs(edge - 0.006) - 0.010));
  float tip = abs(cos(flute / 4.0));
  float overlap = t - 0.545 + 0.39 * pow(tip, 1.38);
  clay = mix(clay, pigment[0], inkEdge(overlap));
  clay = mix(clay, pigment[2], inkEdge(abs(overlap) - 0.011));
  float leaf = abs((t - 0.50) * 6.2);
  float sprout = wave * 4.8 + pow(leaf, 1.75);
  clay = mix(clay, pigment[2], inkEdge(sprout - 1.0));
  float dew = length(vec2(tip * 11.0, (t - 0.69) * 26.0));
  clay = mix(clay, pigment[2], inkEdge(dew - 1.0));
  clay = mix(clay, pigment[3], inkEdge(t - 0.105));
  clay = mix(clay, pigment[2], inkEdge(abs(t - 0.105) - 0.012));

  // The inside and the outside meet on a narrow ochre stripe at the rim.
  clay = mix(clay, pigment[1], inside);
  float rim = inkEdge(0.981 - t) * inkEdge(0.977 - wall);
  clay = mix(clay, pigment[2], rim);

  // Soft lateral light in camera space, with the mouth shaded towards its base.
  vec3 key = normalize(vec3(-0.68, 0.88, 0.82));
  vec3 fill = normalize(vec3(0.74, 0.52, 0.58));
  float diffuse = 0.67 + 0.25 * max(0.0, dot(n, key)) + 0.09 * max(0.0, dot(n, fill))
    + 0.05 * max(0.0, n.z) + 0.02 * max(0.0, n.y);
  vec3 bounce = normalize(vec3(-0.50, -0.34, 0.86));
  float lateral = 0.83 + 0.23 * dot(n, bounce) + 0.08 * max(0.0, dot(n, key));
  float light = mix(lateral, diffuse, inside);
  float sheen = 0.124 * pow(max(0.0, dot(n, normalize(key + vec3(0, 0, 1)))), 20.0)
    + 0.081 * pow(max(0.0, dot(n, normalize(fill + vec3(0, 0, 1)))), 14.0);
  float shade = mix(0.88 + 0.12 * smoothstep(0.0, 0.45, t), 0.93 + 0.07 * t, inside);
  return (clay * light + (1.0 - clay * 0.74) * sheen) * shade;
}
`;

export function pleatedBowlMaterial(inks) {
  return new ShaderMaterial({
    uniforms: {
      pigment: { value: inks.map(([, hex]) => new Color(hex).convertLinearToSRGB()) },
    },
    vertexShader: `
      varying vec3 localPoint;
      varying vec3 viewNormal;
      void main() {
        localPoint = vec3(position.x, -position.z, position.y);
        viewNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 pigment[4];
      varying vec3 localPoint;
      varying vec3 viewNormal;
      ${finish}
      void main() {
        gl_FragColor = vec4(bowlFinish(localPoint, normalize(viewNormal)), 1.0);
      }
    `,
    toneMapped: false,
  });
}
