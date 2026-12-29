/**
 * The bows of the bestiary under the heroes' shots. Each figure was built with its own: where the string rests, which way the limbs run and
 * what the arrow hangs from. A shared clip says where both hands are; this puts string and arrow between them.
 */
import * as THREE from 'three';
import { fist, type Body } from './refit';

/** `turn`: from this bow's own frame to the heroes' (limbs along y, the arrow flies along +z); `rest`: the middle of the string, in its own frame; `arrow`: what the arrow
 * on the string hangs from, or `hand` for those who always go with one in the fist and shoot that very one. */
interface Bow { turn: THREE.Quaternion; rest: THREE.Vector3; arrow: 'Nock' | 'Root' | 'hand' }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), Z = V(0, 0, 1);
/** The frame whose `up` and `ahead` are the heroes' y and z. */
const frame = (up: THREE.Vector3, ahead: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 0).crossVectors(up, ahead), up, ahead)).invert();
const BOWS: Record<string, Bow> = {
  grave_archer: { turn: new THREE.Quaternion(), rest: V(0, 0, -.123), arrow: 'Nock' },
  goblin_archer: { turn: frame(V(0, 0, 1), V(.028, -.064, 0).normalize()), rest: V(-.028, .064, 0), arrow: 'Root' },
  ossuary_archer: { turn: new THREE.Quaternion(), rest: V(0, 0, -.176), arrow: 'hand' },
};
/** How near the line of the bow the hand comes before it has the string. */
const CAUGHT = .07;

type Read = { evaluate(t: number): number[] };
const reader = (track: THREE.KeyframeTrack) => (track as unknown as { createInterpolant(): Read }).createInterpolant();
/** Puts the string and the arrow of `kind` in a clip fitted to its body. */
export function string(kind: string, name: string, clip: THREE.AnimationClip, body: Body) {
  const bow = BOWS[kind]!, by = (n: string) => clip.tracks.find((t) => t.name === n), drop = (...n: string[]) => { clip.tracks = clip.tracks.filter((t) => !n.includes(t.name)); };
  const shows = by('Arrow.scale')!, nock = by('Nock.position')!, left = by('WeaponL.quaternion')!, shot = /^(shoot|snap|heart)/.test(name), stab = name === 'arrow_stab', fist_ = kind !== 'goblin_archer', q = new THREE.Quaternion(), p = V(0, 0, 0);
  if (bow.arrow === 'Root') { left.values = left.values.slice(); for (let i = 0; i < left.values.length; i += 4) q.fromArray(left.values, i).multiply(bow.turn).toArray(left.values, i); }
  const times = nock.times, n = times.length, on = reader(shows), as_ = reader(by('WeaponR.quaternion')!), back = bow.turn.clone().invert(), of = (k: number) => new Float32Array(n * k);
  const rests = of(3), at = of(3), turn = of(4), seen = of(3), held = of(3), points = of(4), none = V(0, 0, 0); let caught = false;
  for (let i = 0; i < n; i++) {
    // the arrow is in the hand from the quiver to the string; those who stab with one take it out for that, or had it already
    const t = times[i]!, out = shot ? on.evaluate(t)[0]! > .5 : stab && !fist_ && t > .1 && t < clip.duration - .16, hand = p.fromArray(nock.values, i * 3), to = hand.clone().negate().normalize();
    caught = shot && out && (caught || Math.hypot(hand.x, hand.y) < CAUGHT);
    const rest = caught ? hand.clone().applyQuaternion(back) : bow.rest, spare = bow.arrow === 'Nock' ? caught : out; rest.toArray(rests, i * 3); seen.fill(spare ? 1 : 0, i * 3, i * 3 + 3); held.fill(!shot || (bow.arrow === 'hand' ? out : out && !caught) ? 1 : 0, i * 3, i * 3 + 3);
    if (bow.arrow === 'hand') { const f = fist(clip, body, t, 'R'), aim = fist(clip, body, t, 'L').at.sub(f.at).normalize(); q.fromArray(as_.evaluate(t)); if (caught) q.multiply(f.turn.clone().invert().multiply(new THREE.Quaternion().setFromUnitVectors(f.along, aim)).multiply(f.turn)); q.toArray(points, i * 4); }
    else if (bow.arrow === 'Nock') { (caught ? none : hand.clone().sub(rest)).toArray(at, i * 3); q.setFromUnitVectors(Z, to).toArray(turn, i * 4); }
    else if (stab) { const f = fist(clip, body, t, 'R'); f.at.addScaledVector(f.along, -.12).toArray(at, i * 3); q.setFromUnitVectors(Z, f.along).toArray(turn, i * 4); }
    else { const f = fist(clip, body, t, 'L'); f.turn.multiply(back); f.at.add(hand.clone().applyQuaternion(f.turn)).toArray(at, i * 3); q.setFromUnitVectors(Z, to.applyQuaternion(f.turn)).toArray(turn, i * 4); }
  }
  drop('Arrow.scale', 'Nock.position'); const put = (track: string, v: Float32Array) => clip.tracks.push(new (track.endsWith('quaternion') ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack)(track, times, v));
  put('Nock.position', rests);
  if (fist_) put('WeaponR.scale', held);
  if (bow.arrow === 'hand') { drop('WeaponR.quaternion'); put('WeaponR.quaternion', points); }
  else { put('Arrow.scale', seen); put('Arrow.position', at); put('Arrow.quaternion', turn); }
}
