import * as THREE from 'three';
import { isLayerImage, type GameMap, type UndergroundEnvironment } from '@aoth/game-core';

/** Radial paintings, looking down the shaft. Reconstruct the camera ray even
 * at grazing angles, so the outside of a flat plane is never in view. */
export function undergroundDome(map: GameMap, env: UndergroundEnvironment) {
  const loader = new THREE.TextureLoader();
  const back = env.background ?? env.theme;
  const rim = env.foreground ?? back;
  function layer(key: string | undefined) {
    if (!key || key === 'none') return null;
    const url = isLayerImage(key) ? key.replace(/^assets\//, '/assets/') : '/assets/underground/' + key + '.webp';
    const texture = loader.load(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  const background = layer(back);
  const foreground = rim === back ? background : layer(rim);
  const angle = THREE.MathUtils.degToRad((env.rotation ?? 0) - 45);
  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: {
      backgroundMap: { value: background },
      foregroundMap: { value: foreground },
      center: { value: new THREE.Vector3(map.width / 2, 0, map.height / 2) },
      spin: { value: new THREE.Vector2(Math.cos(angle), Math.sin(angle)) },
      shift: { value: new THREE.Vector2(env.offsetX ?? 0, env.offsetY ?? 0) },
      depth: { value: env.depth ?? 1 },
      parallax: { value: env.parallax ?? 1 },
      zoom: { value: env.scale ?? 1 },
      haze: { value: new THREE.Color(env.fogColor ?? '#101319') },
      density: { value: env.fogDensity ?? 1 },
      exposure: { value: ({ crypt: .32, mine: .23, forge: .29, sanctum: .12, none: 1 })[env.theme ?? 'crypt'] },
    },
    defines: { SAME_LAYER: background === foreground ? 1 : 0 },
    vertexShader: `
      varying vec2 farUV, nearUV;
      varying float rim;
      uniform vec3 center;
      uniform vec2 spin, shift;
      uniform float depth, parallax, zoom;

      // Positive intersection with a concentric sphere, unit radius.
      vec3 shell(vec3 eye, vec3 ray) {
        float b = dot(eye, ray);
        return eye + ray * (sqrt(b*b + 1. - dot(eye,eye)) - b);
      }

      // Equidistant fisheye. Compress the last few degrees smoothly inside the image circle.
      vec2 projectDome(vec3 p) {
        vec2 lateral = vec2(p.x, -p.z);
        float r = max(length(lateral), .00001);
        float theta = atan(r, -p.y);
        vec2 uv = mat2(spin.x,spin.y,-spin.y,spin.x) * lateral * (theta/r);
        uv = (uv - shift*.6) / zoom;
        float d = max(length(uv), .00001);
        float radius = d < 1.54 ? d*.25 : .49 - .105 * exp(-(d-1.54)/.42);
        return .5 + uv * (radius/d);
      }
      void main() {
        vec3 viewRay = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.);
        vec3 dir = normalize(viewRay * mat3(viewMatrix));
        vec3 eye = (cameraPosition - center) * parallax / depth;
        eye /= sqrt(34.*34. + 1.22*dot(eye,eye));
        vec3 farRay = shell(eye*.76, dir);
        vec3 nearRay = shell(eye, dir);
        rim = smoothstep(.12, .38, length(projectDome(farRay)-.5));
        #if SAME_LAYER
          // The central abyss and surrounding galleries share a continuous painting.
          farUV = projectDome(mix(farRay, nearRay, rim));
        #else
          farUV = projectDome(farRay);
          nearUV = projectDome(nearRay);
        #endif
        gl_Position = vec4(position.xy, 1., 1.);
      }`,
    fragmentShader: `
      varying vec2 farUV, nearUV;
      varying float rim;
      uniform sampler2D backgroundMap, foregroundMap;
      uniform vec3 haze;
      uniform float density, exposure;
      void main() {
        vec4 art = texture2D(backgroundMap, farUV);
        #if !SAME_LAYER
          vec4 edge = texture2D(foregroundMap, nearUV);
          art = mix(art, edge, rim * edge.a);
        #endif
        float veil = 1. - exp(-density * (.22 + .26 * (1.-rim)));
        gl_FragColor = vec4(mix(art.rgb * exposure, haze, veil), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 48, 28), material);
  mesh.name = 'underground-dome';
  mesh.frustumCulled = false;
  mesh.renderOrder = 100;
  material.addEventListener('dispose', () => {
    background?.dispose();
    if (foreground !== background) foreground?.dispose();
  });
  return mesh;
}
