// Ukázka Situace (navrh-situace, etapa S1): vymyšlený dům a vymyšlený pozemek 2281/99 v Riegrových sadech v Praze nad
// veřejnými daty ČÚZK – parcely s čísly a letecký snímek, natočení a místo podle makety.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { placedAt } from '../terrain/place.ts';
import { SITUACE_PARCELS } from './situace-parcels.ts';
import { SITUACE_PHOTO } from './situace-photo.ts';
import type { Sample, SampleContext } from './types.ts';

export const FETCHED = '2026-12-23';
/** Střed domu a výřez výkresu C.2 kolem něj (m S-JTSK). */
export const CENTER = [-741_694.91, -1_043_966.31] as const;
export const BOX = { x0: -741_792.41, y0: -1_044_035.31, x1: -741_597.41, y1: -1_043_897.31 };
export const [W, D] = [9000, 12_000];

export function house(c: SampleContext) {
  const [a, b] = [vec(0, 0), vec(W, D)];
  c.run('wall.rectangle', { storeyId: c.storeyId, typeId: c.type('Zdivo 300'), a, b });
  const slab = { storeyId: c.storeyId, typeId: c.slabType('ŽB strop 250'), topOffset: 0 };
  c.run('slab.create', { ...slab, rect: { a, b } });
  const georef = placedAt(
    { ...c.model.project.georef, rotationDeg: 36.12, elevationBpv: 244.05 },
    vec(W / 2, D / 2),
    CENTER,
  );
  c.run('project.setGeoreference', { ...georef });
}

export const parcelId = (c: SampleContext, number: string): Id =>
  c.model.site?.parcels.find((p) => p.number === number)?.id ?? '';

export const SITUACE_SCENE: Sample = {
  key: 'situace',
  title: 'Situace – parcely s čísly, letecký snímek a řešený pozemek',
  kind: 'scena',
  date: '2026-12-23',
  description:
    'Obsah › Pohledy › Situace. Klikni na číslo parcely a táhni ho, v info boxu ho „Původní“ vrátí. V seznamu ' +
    'podkladů změň sílu snímku nebo pořadí, „+ Přidat“ ukáže mapu a stáhne další výřez z ČÚZK. Klik na parcelu ji ' +
    'nabídne označit; k řešené nabídne program sousední. Obsah › Export vytiskne výkres „Koordinační situace“ i bez ' +
    'internetu. Dům a pozemek 2281/99 jsou vymyšlené, podklady: ČÚZK, ' +
    '2026, CC BY 4.0, upraveno.',
  build(c) {
    house(c);
    const parcels = SITUACE_PARCELS.map((p) => ({
      ...p,
      // Vymyšlený pozemek katastr nezná: stažení ho nesmaže.
      origin: p['number'] === '2281/99' ? 'other' : 'cuzk',
      fetched: FETCHED,
    }));
    c.run('site.setParcels', { parcels, box: BOX });
    const [viewId] = c.run('situace.create', { scale: 500 });
    const image = { box: BOX, data: SITUACE_PHOTO, origin: 'cuzk', fetched: FETCHED };
    c.run('site.addBackdrop', { image, viewId });
    const list = c.model.site?.images ?? [];
    c.run('situace.setBackdrops', {
      viewId,
      backdrops: [{ id: 'numbers' }, { id: 'boundaries' }, { id: list[0]?.id, strength: 60 }],
    });
    // Výřez jako na maketě: 1 : 200 kolem pozemku.
    const [x, y] = [CENTER[0], CENTER[1]];
    const g = c.model.project.georef;
    const mm = (e: number, n: number) =>
      vec(Math.round((e + g.sjtskY) * 1000), Math.round((n + g.sjtskX) * 1000));
    c.run('situace.setFrame', {
      viewId,
      frame: { min: mm(x - 56.5, y - 40), max: mm(x + 56.5, y + 40) },
      scale: 200,
    });
    c.run('site.setParcelRole', { parcelIds: [parcelId(c, '2281/99')], role: 'subject' });
    // Výkres k tisku: 113 × 80 m v 1 : 200 = 565 × 400 mm, vedle zbude místo na razítko.
    const format = { key: 'A1', landscape: true };
    const [sheetId] = c.run('sheet.create', { name: 'Koordinační situace', format });
    c.run('sheet.place', { sheetId, source: { kind: 'view', id: viewId } });
  },
};
