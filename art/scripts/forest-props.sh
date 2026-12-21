#!/usr/bin/env bash
# Forest props: cuts the prop sheets (docs/art/forest-props, 3 x 2 objects each) into one image per object, sends each to
# fal's Trellis (about $0.02 a run) and prepares the meshes for the game (tools/forest-prep.mjs). Finished files are kept.
#   FAL_ENV=<.env with FAL_KEY> bash art/scripts/forest-props.sh
set -euo pipefail
OUT=apps/web/public/assets/models/environment/forest; TMP=test-results/trellis/props; mkdir -p "$TMP"
# name:height in game units[:triangles], in sheet order (rocks, wood, camp)
PROPS="boulder_a:0.7 rock_tall:1.0 rock_slab:0.32 rubble_pile:0.3 boulder_fern:0.65 rock_pair:0.7 stump:0.5 log:0.38 roots:0.35 fern:0.45 deadwood:0.28 mushrooms:0.32 camp_fire:0.35:4000 camp_wagon:1.3:4000 camp_tent:1.0:4000 ruin_wall:1.2:4000 ruin_den:1.1:4000 camp_bench:0.5:4000"
python - "$TMP" $PROPS <<'PY'
import sys
from PIL import Image
tmp, props = sys.argv[1], sys.argv[2:]
for s, sheet in enumerate(['rocks', 'wood', 'camp']):
    im = Image.open(f'docs/art/forest-props/{sheet}.png').convert('RGB'); w, h = im.width // 3, im.height // 2
    for i in range(6): im.crop(((i % 3) * w, (i // 3) * h, (i % 3 + 1) * w, (i // 3 + 1) * h)).save(f"{tmp}/{props[s * 6 + i].split(':')[0]}.png")
PY
one() {
  local n h t; IFS=: read -r n h t <<<"$1"
  [ -f "$TMP/$n.glb" ] || node ${FAL_ENV:+--env-file="$FAL_ENV"} art/scripts/trellis.mjs "$TMP/$n.png" "$TMP/$n.glb" --texture 1024 >/dev/null
  [ -f "$OUT/$n.glb" ] || node tools/forest-prep.mjs "$TMP/$n.glb" "$OUT/$n.glb" "$h" "${t:-2500}" 0
}
for p in $PROPS; do one "$p" & while [ "$(jobs -r | wc -l)" -ge 4 ]; do sleep 1; done; done; wait
ls -la "$OUT" | awk '{print $5, $9}'
