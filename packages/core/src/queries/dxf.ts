// Dotaz dxf.inspect (Z4): co je v souboru DXF – bloky s rozměry, hladiny × barvy, co se přeskočí. Podklad pro
// volby dxf.import (dialog importu ukazuje totéž).
import { openDxf } from '../commands/dxf/import.ts';
import { S } from '../commands/schema.ts';
import { dxfInfo } from '../dxf/info.ts';
import { defineQuery } from './types.ts';

export const dxfInspect = defineQuery<{ content: string }, unknown>({
  name: 'dxf.inspect',
  label: 'Obsah DXF',
  description:
    'Přečte textové DXF (content = obsah souboru) a vrátí jednotky (guessed = odhad), navržený druh a bloky ke ' +
    'značkám: block (jméno, „*Model_Space“ = celý výkres), šířka a výška v mm, směr z názvu, počet čar, kolikrát je ' +
    'vložený, suggested, co se přeskočí, případně error; lines = hladiny × barvy s počtem čar a perem pro lineMap. ' +
    'Nic nezapisuje; import dxf.import.',
  group: 'Anotace',
  params: S.object({ content: { type: 'string', description: 'obsah souboru DXF (textové)' } }, ['content']),
  run: (_m, p) => dxfInfo(openDxf(p.content)),
});
