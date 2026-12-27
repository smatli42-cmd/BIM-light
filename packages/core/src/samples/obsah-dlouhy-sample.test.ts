import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { organizerViews } from '../sheet/views.ts';
import { placedKey, sheetsBySource } from '../sheet/placed.ts';
import { pieceDrawingsOf } from '../piece-drawing/scope.ts';
import { orderedViewFolders } from '../view-folder/index.ts';
import { buildSample } from './build.ts';
import { OBSAH_DLOUHY_SCENE } from './scenes-obsah-dlouhy.ts';

describe('navrh-obsah / ukázka: dlouhý projekt jako v maketě', () => {
  const m = buildSample(OBSAH_DLOUHY_SCENE, sequentialIds());

  it('má 4 podlaží, 14 výkresů kusů, 40 pohledů a 15 výkresů', () => {
    expect(Object.keys(m.storeys)).toHaveLength(4);
    expect(pieceDrawingsOf(m)).toHaveLength(14);
    expect(organizerViews(m)).toHaveLength(40);
    expect(Object.keys(m.sheets)).toHaveLength(15);
  });

  it('navrh-obsah / OB3: složky jsou v pořadí z makety, všechny pohledy v nich a poslední složka je prázdná', () => {
    expect(orderedViewFolders(m).map((f) => `${f.name} ${f.items.length}`)).toEqual([
      ...['Situace 2', 'Půdorysy pro stavbu 7', 'Bourací práce 2', 'Řezy 4', 'Pohledy 4', 'Elektro 4'],
      ...['Nábytek 11', 'Obklady 2', 'Pro investora 4', 'Pro stavební úřad 0'],
    ]);
  });

  it('část pohledů výkres má a část ne', () => {
    const on = sheetsBySource(m);
    const free = organizerViews(m).filter((v) => !on.get(placedKey(v))?.length);
    expect(free.length).toBeGreaterThan(10);
    expect(organizerViews(m).length - free.length).toBeGreaterThan(15);
  });
});
