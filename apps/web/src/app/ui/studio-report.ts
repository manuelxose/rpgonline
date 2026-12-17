import * as THREE from 'three';

export function saveFile(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
}

/** Scene buffer and texture estimate. Does not include driver allocations or framebuffers. */
export function inspectScene(renderer: THREE.WebGLRenderer, scene: THREE.Scene, fps: number, loadMs: number) {
  const maps = new Map<string, string>();
  const materials = new Set<string>();
  const buffers = new Set<ArrayBufferLike>();
  let bytes = 0;
  let meshes = 0;
  scene.traverseVisible(o => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line || o instanceof THREE.Sprite)) return;
    if (o instanceof THREE.Mesh) meshes++;
    for (const attr of [...Object.values(o.geometry.attributes) as THREE.BufferAttribute[], o.geometry.index]) {
      if (attr?.array && !buffers.has(attr.array.buffer)) {
        buffers.add(attr.array.buffer);
        bytes += attr.array.buffer.byteLength;
      }
    }
    for (const m of [o.material].flat()) {
      if (m instanceof THREE.MeshStandardMaterial) {
        materials.add((m.name || m.type) + ' · #' + m.color.getHexString() + ' · M' + m.metalness.toFixed(2) + ' R' + m.roughness.toFixed(2));
      }
      for (const tex of Object.values(m)) {
        if (!(tex instanceof THREE.Texture) || maps.has(tex.uuid) || !tex.image?.width) continue;
        const {width, height} = tex.image;
        maps.set(tex.uuid, width+'×'+height);
        bytes += width * height * 4 * (tex.generateMipmaps ? 4/3 : 1);
      }
    }
  });
  const i = renderer.info;
  return { fps:Math.round(fps), frameMs:fps ? +(1000/fps).toFixed(2) : null, loadMs:Math.round(loadMs),
    calls:i.render.calls, triangles:i.render.triangles, meshes, geometries:i.memory.geometries,
    textures:i.memory.textures, resolutions:[...new Set(maps.values())], estimatedMiB:+(bytes/1048576).toFixed(2),
    materials:[...materials] };
}
