import { describe, expect, it } from 'vitest';
import {
  ABILITIES, CAMPAIGN_MAPS, HERO_IDS, advanceCampaign, applyCommand, attackDiceOf, autoplay, canAdvanceCampaign,
  fatigueCostOf, isCampaignComplete, maxHpOf, resumeCampaign, retryDungeon, startCampaign, type GameCommand, type GameState,
} from './index';

const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p1']));
const won = (s: GameState): GameState => ({ ...structuredClone(s), phase: 'victory' });
function ok(s: GameState, cmd: GameCommand, player = 'p1') {
  const r = applyCommand(s, player, cmd);
  if (!r.ok) throw new Error(`${cmd.type}: ${r.error}`);
  return r.state;
}

describe('campaign', () => {
  it('starts in the crypt with a level-1 party and three dungeons in order', () => {
    const s = startCampaign({ seed: 3, owners });
    expect(CAMPAIGN_MAPS).toEqual(['crypt_of_ashes', 'drowned_forges', 'hollow_sanctum']);
    expect(s.mapId).toBe('crypt_of_ashes');
    expect(s.campaign!.index).toBe(0);
    expect(s.units.kael.level).toBe(1);
    expect(s.units.kael.maxHp).toBe(14);
  });

  it('only a victory advances; the party levels up, keeps its gear and camps in the next dungeon', () => {
    let s = startCampaign({ seed: 3, owners });
    expect(canAdvanceCampaign(s)).toBe(false);
    expect(() => advanceCampaign(s, 1)).toThrow();
    s.units.kael.equipment.weapon = 'iron_sword';
    s.units.sylra.inventory.push('healing_potion');
    const next = advanceCampaign(won(s), 11);
    expect(next.mapId).toBe('drowned_forges');
    expect(next.phase).toBe('camp');
    expect(next.revision).toBeGreaterThan(s.revision);
    expect(next.campaign!.pending).toEqual([...HERO_IDS]);
    expect(next.campaign!.history).toEqual([{ mapId: 'crypt_of_ashes', rounds: s.round }]);
    expect(next.units.kael.level).toBe(2);
    expect(next.units.kael.equipment.weapon).toBe('iron_sword');
    expect(next.units.sylra.inventory).toContain('healing_potion');
    expect(next.units.eldric.maxHp).toBe(8 + 2);
    expect(next.units.eldric.hp).toBe(next.units.eldric.maxHp);
    expect(next.units.kael.heroicUsed).toBe(false);
  });

  it('camp: owners pick one non-heroic upgrade each; nothing else happens until all have chosen', () => {
    let s = advanceCampaign(won(startCampaign({ seed: 3, owners: { ...owners, sylra: 'p2' } })), 5);
    expect(applyCommand(s, 'p1', { type: 'move', heroId: 'kael', to: { x: 3, y: 3 } }).ok).toBe(false);
    expect(applyCommand(s, 'p1', { type: 'upgrade', heroId: 'sylra', abilityId: 'precise_shot' }).error).toMatch(/no te pertenece/);
    expect(applyCommand(s, 'p1', { type: 'upgrade', heroId: 'kael', abilityId: 'unbreakable' }).error).toMatch(/no se puede mejorar/);
    expect(applyCommand(s, 'p1', { type: 'upgrade', heroId: 'kael', abilityId: 'precise_shot' }).ok).toBe(false);
    s = ok(s, { type: 'upgrade', heroId: 'kael', abilityId: 'sword_strike' });
    expect(applyCommand(s, 'p1', { type: 'upgrade', heroId: 'kael', abilityId: 'shield_bash' }).error).toMatch(/ya eligió/);
    s = ok(s, { type: 'upgrade', heroId: 'eldric', abilityId: 'teleport' });
    s = ok(s, { type: 'upgrade', heroId: 'maelis', abilityId: 'healing_light' });
    expect(s.phase).toBe('camp');
    s = ok(s, { type: 'upgrade', heroId: 'sylra', abilityId: 'precise_shot' }, 'p2');
    expect(s.phase).toBe('heroes');
    expect(s.campaign!.pending).toEqual([]);
    // effects: one more die on dice abilities, one less fatigue on the others
    expect(attackDiceOf(s.units.kael, ABILITIES.sword_strike)).toHaveLength(4);
    expect(attackDiceOf(s.units.maelis, ABILITIES.healing_light)).toHaveLength(2);
    expect(fatigueCostOf(s.units.eldric, ABILITIES.teleport)).toBe(0);
    expect(fatigueCostOf(s.units.eldric, ABILITIES.fireball)).toBe(1);
    // the party now stored is what a retry restores
    expect(s.campaign!.party.kael.upgrades).toEqual(['sword_strike']);
  });

  it('equipment can be changed while camping', () => {
    const base = startCampaign({ seed: 3, owners });
    base.units.kael.inventory.push('reinforced_shield');
    const s = ok(advanceCampaign(won(base), 5), { type: 'equip', heroId: 'kael', itemId: 'reinforced_shield' });
    expect(s.units.kael.equipment.offhand).toBe('reinforced_shield');
  });

  it('a defeat retries the same dungeon with the party as it entered, not as it fell', () => {
    let s = advanceCampaign(won(startCampaign({ seed: 3, owners })), 5);
    for (const h of HERO_IDS) s = ok(s, { type: 'upgrade', heroId: h, abilityId: h === 'kael' ? 'sword_strike' : h === 'sylra' ? 'precise_shot' : h === 'eldric' ? 'arcane_bolt' : 'healing_light' });
    const fallen = structuredClone(s);
    fallen.phase = 'defeat';
    fallen.units.kael.inventory.push('arcane_ring'); // picked up during the failed attempt
    const again = retryDungeon(fallen, 99);
    expect(again.mapId).toBe('drowned_forges');
    expect(again.phase).toBe('heroes');
    expect(again.units.kael.upgrades).toEqual(['sword_strike']);
    expect(again.units.kael.inventory).not.toContain('arcane_ring');
    expect(again.units.kael.maxHp).toBe(maxHpOf(again.units.kael));
    expect(again.revision).toBeGreaterThan(fallen.revision);
  });

  it('a saved checkpoint resumes in camp with the choices already made, or at the dungeon entrance', () => {
    let s = advanceCampaign(won(startCampaign({ seed: 3, owners })), 5);
    s = ok(s, { type: 'upgrade', heroId: 'kael', abilityId: 'sword_strike' });
    const midCamp = resumeCampaign({ seed: 8, owners: { ...owners, kael: 'p9' }, campaign: structuredClone(s.campaign!) });
    expect(midCamp.mapId).toBe('drowned_forges');
    expect(midCamp.phase).toBe('camp');
    expect(midCamp.campaign!.pending).toEqual(['sylra', 'eldric', 'maelis']);
    expect(midCamp.units.kael.upgrades).toEqual(['sword_strike']);
    expect(midCamp.units.kael.level).toBe(2);
    expect(midCamp.owners.kael).toBe('p9');
    for (const h of ['sylra', 'eldric', 'maelis']) s = ok(s, { type: 'upgrade', heroId: h, abilityId: h === 'sylra' ? 'precise_shot' : h === 'eldric' ? 'arcane_bolt' : 'healing_light' });
    const entrance = resumeCampaign({ seed: 8, owners, campaign: structuredClone(s.campaign!) });
    expect(entrance.phase).toBe('heroes');
    expect(entrance.units.eldric.upgrades).toEqual(['arcane_bolt']);
    expect(() => resumeCampaign({ seed: 1, owners, campaign: { ...s.campaign!, index: 7 } })).toThrow();
  });

  it('the bot completes the whole campaign under normal rules (genuine playthrough)', () => {
    let s = startCampaign({ seed: 1, owners });
    for (let guard = 0; guard < 6 && !isCampaignComplete(s); guard++) {
      s = autoplay(s, { maxCommands: 4000 }).state;
      if (canAdvanceCampaign(s)) s = advanceCampaign(s, 100 + guard);
      else if (s.phase === 'defeat') s = retryDungeon(s, 200 + guard);
    }
    expect(isCampaignComplete(s)).toBe(true);
    expect(s.mapId).toBe('hollow_sanctum');
    expect(s.campaign!.history.map((h) => h.mapId)).toEqual(['crypt_of_ashes', 'drowned_forges']);
    expect(s.units.kael.level).toBe(3);
    expect(s.units.kael.upgrades).toHaveLength(2);
  });
});
