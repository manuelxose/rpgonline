/** Grid step for an arrow key after `yawIndex` quarter turns of the camera (axis-aligned, so every square is reachable). */
export function cursorStep(yawIndex: number, dir: 'up' | 'down' | 'left' | 'right'): [number, number] {
  const a = (yawIndex * Math.PI) / 2;
  const fx = Math.round(-Math.sin(a)) || 0, fy = Math.round(-Math.cos(a)) || 0; // screen-up on the grid; || 0 drops -0
  return dir === 'up' ? [fx, fy] : dir === 'down' ? [-fx || 0, -fy || 0] : dir === 'right' ? [-fy || 0, fx] : [fy, -fx || 0];
}
