import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Soft studio reflections, so steel, gold and wet stone read as materials. Drawn again if the graphics context is lost: what was
 *  rendered to a texture does not come back with it, and the scene would stay a third darker until the page was reloaded. */
export function studioReflections(renderer: THREE.WebGLRenderer, scene: THREE.Scene, intensity: number) {
  const draw = () => {
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
    scene.environment?.dispose();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose(); pmrem.dispose();
  };
  draw();
  scene.environmentIntensity = intensity;
  renderer.domElement.addEventListener('webglcontextrestored', draw);
}
