import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const output = fileURLToPath(new URL('../../apps/web/public/assets/illustrations/', import.meta.url));
mkdirSync(output, {recursive:true});
const seen = new Set();
function extract(sheet, xs, ys, names) {
  const path = fileURLToPath(new URL('./illustration-source/' + sheet + '.png', import.meta.url));
  const cols = xs.length - 1;
  assert.equal(names.length, cols * (ys.length - 1));
  names.forEach((name, i) => {
    assert(!seen.has(name));
    seen.add(name);
    const x = i % cols, y = Math.floor(i / cols);
    const rect = [xs[x+1]-xs[x]-6, ys[y+1]-ys[y]-6, xs[x]+3, ys[y]+3];
    execFileSync('ffmpeg', ['-loglevel','error','-y','-i',path,'-vf','crop=' + rect.join(':') + ',scale=256:256:flags=lanczos','-c:v','libwebp','-quality','90',output+name+'.webp']);
  });
}
extract('abilities',[0,280,560,841,1121,1402],[0,280,560,824,1122],[
 'sword_strike','shield_bash','protective_stance','interception','unbreakable',
 'precise_shot','double_shot','disengage','detect_trap','rain_of_arrows',
 'arcane_bolt','fireball','frost_nova','teleport','arcane_cataclysm',
 'sacred_strike','healing_light','divine_shield','purification','second_dawn',
]);
extract('relics',[0,313,627,940,1254],[0,312,626,918,1254],[
 'hollow_guard','grave_archer','ashen_cultist','crypt_brute',
 'varkhul','brannoc','seradyn','defeat',
 'healing_potion','antidote','iron_sword','reinforced_shield',
 'enchanted_bow','arcane_ring','sacred_amulet','backpack',
]);
assert.equal(seen.size, 36);
