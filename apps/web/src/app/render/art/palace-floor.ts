import * as THREE from 'three';

let texture: THREE.Texture | undefined;
/** Polished limestone with brass and teal stone inlay, shared by both storeys. */
export function palaceFloor() {
  if (!texture) {
    texture = new THREE.TextureLoader().load('/assets/textures/tower/palace-floor.webp');
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
  }
  return new THREE.MeshStandardMaterial({ map: texture, roughness: .48, metalness: .08 });
}
