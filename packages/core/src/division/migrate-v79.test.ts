// Migrace 79 → 80 (návrh dělení ploch 3.5): staré plochy přes zóny (`wallRegions`) se převedou na dělení
// líce tak, že výkres obkladu vypadá stejně jako ukázka postavená novými příkazy (kout sprchy v domě,
// kout a čtverec uprostřed ve scéně deleni-steny). Data verze 79 jsou opsaná ze starých ukázek.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { buildSample } from '../samples/build.ts';
import { SAMPLES } from '../samples/index.ts';
import { projectV79toV80 } from './migrate-v79.ts';

type Obj = Record<string, unknown>;
const edge = (from: 'start' | 'end', d: number) => ({ from, d });
const region = (typeId: string, u0: Obj, u1: Obj, v0: number, v1: number | null) => ({
  id: 'p1',
  typeId,
  u0,
  u1,
  v0,
  v1,
});

/** Plochy verze 79 podle ukázky (id stěn jdou po pořadí vzniku; skupina anotací Štafáž, Z1, posunula o 1): líc → seznam ploch (typ mozaiky si test najde v modelu). */
const OLD: Record<string, (m: Model) => Record<string, Obj[]>> = {
  dum: () => ({
    '0000000000000000000014:ref': [
      region('cov-tiling-300x600', edge('start', 0), edge('start', 900), 0, null),
    ],
  }),
  'deleni-steny': (m) => {
    const mosaic = Object.values(m.coveringTypes).find((t) => t.name.toLowerCase().includes('mozaika'))!.id;
    return {
      '000000000000000000001F:opp': [region(mosaic, edge('end', 900), edge('end', 0), 0, null)],
      '0000000000000000000015:ref': [region(mosaic, edge('start', 869), edge('end', 868.5), 900, 1500)],
    };
  },
};

const json = (m: Model, id: string) => JSON.stringify(drawRoomElevation(m, id).primitives);

describe('navrh-deleni-ploch / migrace 3.5', () => {
  for (const key of Object.keys(OLD))
    it(`${key}: plochy verze 79 → dělení, výkres obkladu stejný jako z nových příkazů`, () => {
      const m = buildSample(
        SAMPLES.find((s) => s.key === key)!,
        sequentialIds(),
      );
      const regions = OLD[key]!(m);
      const room = Object.values(m.rooms).find((r) => Object.keys(r.coverings?.divisions ?? {}).length)!;
      // Dělení, které v ukázce nejsou z ploch verze 79 (stěna C domu), zůstanou; plochy nahradí wallRegions.
      const { divisions = {}, ...coverings } = room.coverings!;
      const kept = Object.fromEntries(Object.entries(divisions).filter(([k]) => !(k in regions)));
      const old = {
        rooms: { [room.id]: { ...room, coverings: { ...coverings, divisions: kept, wallRegions: regions } } },
      };
      const migrated = (projectV79toV80(old)['rooms'] as Obj)[room.id] as Model['rooms'][string];
      expect(Object.keys(migrated.coverings?.divisions ?? {}).sort()).toEqual(Object.keys(divisions).sort());
      const m2: Model = { ...m, rooms: { ...m.rooms, [room.id]: migrated } };
      const views = Object.values(m.roomElevations).filter((e) => e.roomId === room.id);
      expect(views.length).toBeGreaterThan(0);
      for (const e of views) expect(json(m2, e.id)).toBe(json(m, e.id));
    });

  it('prohozené hrany (u0 vpravo od u1) se srovnají – díl nezmizí', () => {
    const r = region('t', edge('end', 0), edge('end', 900), 0, null);
    const out = projectV79toV80({ rooms: { a: { coverings: { wallRegions: { 'w:ref': [r] } } } } });
    const d = ((out['rooms'] as Obj)['a'] as { coverings: { divisions: Record<string, Obj> } }).coverings
      .divisions['w:ref'] as { dividers: { at: Obj }[]; parts: { cells: string[] }[] };
    expect(d.dividers.map((x) => x.at)).toEqual([{ from: 'end', d: 900 }]);
    expect(d.parts[0]!.cells).toEqual(['d1+']);
  });

  it('neplatná plocha se zahodí, líc bez ploch nedostane dělení, jiné místnosti beze změny', () => {
    const bad = { id: 'p1', u0: edge('start', 0), u1: edge('end', 0), v0: 500, v1: 400 };
    const out = projectV79toV80({ rooms: { a: { coverings: { wallRegions: { 'w:ref': [bad] } } }, b: {} } });
    expect(out['rooms']).toEqual({ a: { coverings: {} }, b: {} });
  });
});
