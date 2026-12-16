// Testovací scéna profilu v Editoru 2D (ED5; docs/navrh-editor-2d-2.md, docs/STAV-editor-2d.md): Knihovna 2D ›
// Profily – Vlys 60 ze šablony se zaoblením R 3 a řídicími kótami, Tyč ovál a Trubka z parametrů, recepční
// pult 2 400 × 900 (velký profil), Lišta z čar s mezerou 0,5 mm (kontrola obrysu) a šatna s tyčí z profilu.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const NULLS = { pen: null, lineType: null, color: null };

/** Vlys 70 × 20 ze šablony: zaoblená horní hrana R 3, kóta R 3, kóta k bodu vložení, šířka 70 → 60. */
function vlys(c: SampleContext) {
  const [pid, bid] = c.run('profile.create', { template: 'vlys-70x20', name: 'Vlys 60' }) as [Id, Id];
  const outline = Object.values(c.model.drafts).find(
    (d) => d.owner.kind === 'block' && d.owner.blockId === bid,
  );
  const id = outline?.id ?? '';
  c.run('draft.fillet', { a: { id, point: vec(30, 20) }, b: { id, point: vec(0, 10) }, radius: 3 });
  c.run('draft.dimension', {
    blockId: bid,
    dim: 'radius',
    of: [id],
    near: [vec(0.88, 19.12)],
    at: vec(-12, 30),
  });
  const dim = (a: unknown, b: unknown, offset: number, orientation = 'horizontal') =>
    c.run('block.addDim', { blockId: bid, orientation, a, b, offset })[0] ?? '';
  dim({ kind: 'base' }, { kind: 'draft', draftId: id, vertex: 0 }, -10);
  const w = dim({ kind: 'draft', draftId: id, vertex: 0 }, { kind: 'draft', draftId: id, vertex: 1 }, -20);
  dim({ kind: 'draft', draftId: id, vertex: 1 }, { kind: 'draft', draftId: id, vertex: 2 }, 80, 'vertical');
  c.run('block.setDimValue', { blockId: bid, dimId: w, value: 60 });
  c.run('profile.apply', { profileId: pid });
}

/** Recepční pult 2 400 × 900 (akceptační list 5): obrys s obloukem a kótami celku. */
function reception(c: SampleContext) {
  const [, bid] = c.run('profile.create', {
    name: 'Recepce – pult',
    contour: {
      points: [vec(0, 0), vec(2400, 0), vec(2400, 900), vec(600, 900), vec(0, 300)],
      bulges: [0, 0, 0, 0.2, 0],
    },
  }) as [Id, Id];
  const outline = Object.values(c.model.drafts).find(
    (d) => d.owner.kind === 'block' && d.owner.blockId === bid,
  );
  const ref = (vertex: number) => ({ kind: 'draft', draftId: outline?.id ?? '', vertex });
  c.run('block.addDim', { blockId: bid, orientation: 'horizontal', a: ref(0), b: ref(1), offset: -200 });
  c.run('block.addDim', { blockId: bid, orientation: 'vertical', a: ref(1), b: ref(2), offset: 2600 });
}

/** Lišta nakreslená čtyřmi čarami s mezerou 0,5 mm – kontrola obrysu ukáže chybu (akceptační list 2). */
function gappedStrip(c: SampleContext) {
  const [, bid] = c.run('profile.create', { name: 'Lišta – oprav mezeru' }) as [Id, Id];
  const pts: Vec2[] = [vec(0, 0), vec(40, 0), vec(40, 20), vec(0, 20), vec(0, 0.5)];
  for (let i = 0; i < 4; i++)
    c.run('draft.create', { blockId: bid, shape: { kind: 'line', a: pts[i], b: pts[i + 1] }, ...NULLS });
}

export const EDITOR_2D_ED5_SCENE: Sample = {
  key: 'ed5',
  title: 'Profil v Editoru 2D (Vlys 60, tyč, recepce, kontrola obrysu)',
  kind: 'scena',
  date: '2026-12-16',
  description:
    'Knihovna 2D › Profily: Vlys 60 (šablona 70 × 20 se zaoblenou hranou R 3, kóty R 3, k bodu vložení a šířky – ' +
    'přepis čísla tvar protáhne), Tyč ovál a Trubka z čísel, Recepce – pult 2 400 × 900 a Lišta z čar s mezerou ' +
    '0,5 mm (kontrola ukáže místo chyby). Šatna A51 má tyč z profilu Tyč ovál – vyber skříň › Upravit v editoru › ' +
    'tyč › Upravit profil…. Dvojklik na profil otevře okno Editoru 2D, Hotovo profil použije.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-300, -300), vec(1800, -300), vec(1800, 1500), vec(-300, 1500)],
      closed: true,
    });
    vlys(c);
    const [rail] = c.run('profile.create', { template: 'oval-30x15', name: 'Tyč ovál' });
    c.run('profile.create', { form: 'tube', dims: { d: 30, t: 2 }, name: 'Trubka 30 × 2' });
    reception(c);
    gappedStrip(c);
    const [cab] = c.run('cabinet.create', {
      storeyId: c.storeyId,
      point: vec(200, 600),
      ...{ width: 1000, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 0 },
      mark: 'A51',
      name: 'Šatna – tyč z profilu',
    });
    c.run('cabinet.setRails', { cabinetId: cab, path: [], rails: [{ kind: 'fixed', profileId: rail }] });
  },
};
