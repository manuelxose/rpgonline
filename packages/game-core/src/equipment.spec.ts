import {describe,it,expect} from 'vitest';
import {HERO_IDS,createGame,compareGear,applyCommand,abilityRange,attackDiceOf,ABILITIES,ITEMS,MAPS,restoreClassGear,startCampaign,HEROES} from './index';

const state = () => createGame({seed:4,owners:Object.fromEntries(HERO_IDS.map(id=>[id,'p1']))});
describe('Botín de campaña',()=>{
  it('lleva el equipo de cada miniatura y una provisión desde el primer turno',()=>{
    const solo=state(), campaign=startCampaign({seed:4,owners:solo.owners});
    for (const id of HERO_IDS) {
      const u=solo.units[id], kit=campaign.campaign!.party[id];
      expect(u.equipment).toEqual(kit.equipment);
      expect(u.inventory).toEqual(kit.inventory);
      expect(u.inventory).toEqual([id==='sylra'?'antidote':'healing_potion']);
      expect(ITEMS[u.equipment.weapon!].classSkill).toBe(HEROES[id].basic);
      for (const [slot,item] of Object.entries(u.equipment)) {
        expect(ITEMS[item!].slot).toBe(slot);
        expect(HEROES[id].abilities).toContain(ITEMS[item!].classSkill);
      }
    }
    expect(solo.units.kael.equipment.offhand).toBe('guard_shield');
    expect(solo.units.maelis.equipment.offhand).toBe('solar_relic');
  });
  it('recupera cartas antiguas sin reponer pociones ni volver a equipar cartas guardadas',()=>{
    const s=state(), u=s.units.kael;
    u.equipment={weapon:'iron_sword'};
    u.inventory=[];
    restoreClassGear(s);
    expect(u.equipment).toEqual({weapon:'iron_sword',offhand:'guard_shield'});
    expect(u.inventory).toEqual(['guard_blade']);
    const next=applyCommand(s,'p1',{type:'unequip',heroId:'kael',slot:'offhand'}).state;
    restoreClassGear(next);
    expect(next.units.kael.equipment.offhand).toBeUndefined();
    expect(next.units.kael.inventory).toEqual(['guard_blade','guard_shield']);
  });
  it('el botín de todos los mapas incluye rareza',()=>{
    for(const map of Object.values(MAPS)) for(const id of Object.values(map.loot).flat())
      expect(ITEMS[id].rarity).toMatch(/^(common|uncommon|rare|relic)$/);
  });
  it('calcula pérdidas y ganancias sin mutar el equipo',()=>{
    const s=state(),u=s.units.sylra;
    u.equipment.weapon='iron_sword';
    expect(compareGear(u,'enchanted_bow')).toEqual([{stat:'meleeDice',delta:-1},{stat:'rangedDice',delta:1},{stat:'range',delta:1}]);
    expect(u.equipment.weapon).toBe('iron_sword');
    expect(compareGear(u,'iron_sword')).toEqual([]);
    expect(compareGear(u,'antidote')).toEqual([]);
  });
  it('el alcance y los dados del arco coinciden con la simulación',()=>{
    const s=state();s.units.sylra.inventory.push('enchanted_bow');
    const u=applyCommand(s,'p1',{type:'equip',heroId:'sylra',itemId:'enchanted_bow'}).state.units.sylra;
    expect(abilityRange(u,ABILITIES.precise_shot)).toBe(8);
    expect(attackDiceOf(u,ABILITIES.precise_shot)).toHaveLength(4);
  });
});
