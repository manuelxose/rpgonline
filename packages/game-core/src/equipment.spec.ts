import {describe,it,expect} from 'vitest';
import {HERO_IDS,createGame,compareGear,applyCommand,abilityRange,attackDiceOf,ABILITIES,ITEMS,MAPS} from './index';

const state = () => createGame({seed:4,owners:Object.fromEntries(HERO_IDS.map(id=>[id,'p1']))});
describe('Botín de campaña',()=>{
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
