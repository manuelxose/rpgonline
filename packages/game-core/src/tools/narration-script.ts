// Writes the narration script of the campaign book as JSON, for art/scripts/narration_build.py.
// pnpm --filter @aoth/game-core exec tsx src/tools/narration-script.ts > ../../art/narration/ashes.es.script.json
import { ASHES_BOOK } from '../content/ashes-book';
import { ASHES_NARRATION } from '../content/ashes-narration';
import { narrationScript } from '../narration';

process.stdout.write(JSON.stringify({ book: ASHES_BOOK.id, lang: 'es', lines: narrationScript(ASHES_BOOK, ASHES_NARRATION) }, null, 1) + '\n');
