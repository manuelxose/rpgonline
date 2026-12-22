import { sceneOf, type Beat, type CampaignBook, type Scene } from './campaign-book';
import type { Lang } from './i18n';

/**
 * Narration of the campaign book, kept apart from the story itself.
 * The story says what is told (`Scene.beats`); a direction says how; a manifest, written by the audio pipeline
 * (art/scripts/narration_build.py), says which recording tells it and when each paragraph starts.
 * A recording whose text no longer matches the page is ignored: the page then paces itself without voice.
 */

export type NarrationKind =
  | 'campaign-intro' | 'chapter-opening' | 'narrative-scene' | 'character-intro' | 'encounter' | 'campsite' | 'merchant'
  | 'incident' | 'discovery' | 'decision' | 'dungeon-entrance' | 'boss-intro' | 'victory' | 'defeat' | 'chapter-ending' | 'epilogue' | 'cinematic';

export type NarrationMood = 'intimate' | 'solemn' | 'ominous' | 'tense' | 'warm' | 'triumphant' | 'grim';

/** How a scene should be told. Only performance: never text. */
export interface NarrationDirection {
  kind: NarrationKind;
  mood: NarrationMood;
  /** Reading speed, 1 = the profile's own. */
  rate: number;
  /** Silence between paragraphs, ms. */
  pause: number;
  /** Music bed under the voice, by name in the client; none when absent. */
  music?: string;
  /** `enter`: starts when the page opens. `manual`: only when asked for. */
  trigger: 'enter' | 'manual';
}

/** One recording of one scene, as written by the pipeline. */
export interface NarrationCue {
  /** Scene id, `scene#choice` for what a decision brings, or the line's own (`Beat.id`). */
  id: string;
  lang: Lang;
  /** Hash of the exact text recorded: a cue whose hash differs from the page is stale. */
  hash: string;
  profile: string;
  /** `temporary`: generic placeholder voice. `final`: the campaign narrator. */
  status: 'temporary' | 'final';
  version: number;
  /** Processed voice, relative to the manifest. Music and ambience are separate layers, mixed live. */
  src: string;
  duration: number;
  /** Start and end of each paragraph in the recording, seconds: the subtitles follow them. */
  beats: [number, number][];
  direction: NarrationDirection;
  engine: string;
}

export interface NarrationManifest { book: string; lang: Lang; cues: Record<string, NarrationCue> }

/** One entry of the script the pipeline records. */
export interface NarrationLine { id: string; title: string; beats: string[]; hash: string; direction: NarrationDirection }

/** FNV-1a over the paragraphs: cheap, stable across runtimes, enough to notice an edited text. */
export function narrationHash(beats: readonly (Beat | string)[]): string {
  let h = 0x811c9dc5;
  for (const ch of beats.map((b) => (typeof b === 'string' ? b : b.text)).join('\n')) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const BY_LAYOUT: Record<Scene['layout'], NarrationKind> = { chapter: 'chapter-opening', encounter: 'encounter', dialogue: 'character-intro', plate: 'narrative-scene', panorama: 'narrative-scene' };
const MOOD: Record<NarrationKind, NarrationMood> = {
  'campaign-intro': 'ominous', 'chapter-opening': 'solemn', 'narrative-scene': 'intimate', 'character-intro': 'intimate', encounter: 'tense',
  campsite: 'warm', merchant: 'warm', incident: 'tense', discovery: 'ominous', decision: 'intimate', 'dungeon-entrance': 'ominous',
  'boss-intro': 'grim', victory: 'triumphant', defeat: 'grim', 'chapter-ending': 'solemn', epilogue: 'solemn', cinematic: 'solemn',
};

/** The direction of a scene: the book's own, or one derived from its layout. */
export function directionOf(id: string, scene: Scene, own: Record<string, Partial<NarrationDirection>> = {}): NarrationDirection {
  const kind = own[id]?.kind ?? (id.startsWith('incident:') ? 'incident' : id.includes('#') ? 'decision' : BY_LAYOUT[scene.layout]);
  return { kind, mood: MOOD[kind], rate: 1, pause: 650, trigger: 'enter', ...own[id] };
}

/**
 * Everything in the book that can be told aloud: scenes, incidents and the outcome of each decision.
 * Lines with an id are recorded one by one, because not every party reads all of them.
 */
export function narrationScript(book: CampaignBook, own: Record<string, Partial<NarrationDirection>> = {}): NarrationLine[] {
  const ids = [...Object.keys(book.scenes), ...book.incidents.flatMap((i) => Object.keys(i.effects).map((icon) => `incident:${i.id}:${icon}`))];
  return ids.flatMap((id) => {
    const s = sceneOf(book, id);
    const line = (key: string, beats: Beat[], id = key): NarrationLine => ({ id, title: s.title, beats: beats.map((b) => b.text), hash: narrationHash(beats), direction: directionOf(key, s, own) });
    const takes = (key: string, beats: Beat[]) => (beats.every((b) => b.id) ? beats.map((b) => line(key, [b], b.id)) : [line(key, beats)]);
    return [...takes(id, s.beats), ...(s.choices ?? []).filter((c) => c.outcome?.length).flatMap((c) => takes(`${id}#${c.id}`, c.outcome!))];
  });
}

/** The recording for these paragraphs, only if it still tells exactly them. */
export function cueFor(m: NarrationManifest | null | undefined, id: string, beats: readonly Beat[]): NarrationCue | null {
  const c = m?.cues[id];
  return c && c.hash === narrationHash(beats) && c.beats.length === beats.length ? c : null;
}

/** How many paragraphs have started by second `t` of the recording (at least one). */
export const beatsAt = (c: NarrationCue, t: number) => Math.max(1, c.beats.filter(([start]) => start <= t + 0.05).length);
