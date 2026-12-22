// Testovací scéna Editoru typů pro trámy a zábradlí (docs/maketa-editor-typu-ostatni.md 2.4 a 2.5): typy ze seznamů
// makety – 8 dřevěných a 2 ocelové trámy, 3 zábradlí, některé zatím nepoužité. Domek s krovem, ocelový překlad na
// sloupku, terasa a venkovní schody. Vymyšlená data, jen příkazy.
import type { BeamProfile } from '../beam/profile.ts';
import type { BeamRole } from '../beam/types.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const KNEE = 900;

type Row = readonly [name: string, w: number, h: number, role: BeamRole, steel?: BeamProfile];
const BEAMS: readonly Row[] = [
  ['Krokev', 80, 160, 'rafter'],
  ['Krokev silnější', 100, 180, 'rafter'],
  ['Pozednice', 140, 120, 'wallplate'],
  ['Vaznice', 160, 200, 'purlin'],
  ['Sloupek', 140, 140, 'post'],
  ['Kleština', 60, 160, 'collar'],
  ['Pásek', 100, 120, 'brace'],
  ['Stropní trám', 120, 200, 'beam'],
  ['IPE 200', 100, 200, 'purlin', { kind: 'ipe', tw: 5.6, tf: 8.5 }],
  ['Jekl 100 × 100', 100, 100, 'post', { kind: 'rhs', t: 5 }],
];

/** Typy makety místo výchozích průřezů knihovny; id podle značky. */
function beamTypes(c: SampleContext): Record<string, Id> {
  const old = Object.keys(c.model.beamTypes);
  old.forEach((typeId, i) => c.run('beamType.update', { typeId, mark: `V${i + 1}` }));
  const ids = BEAMS.map(([name, width, height, role, profile], i) => {
    const own = { name, mark: `T${i + 1}`, width, height, role };
    // Ocel ze vzoru, ať typ dostane materiál S235.
    const template = profile ? { template: 'ipe-200', profile } : {};
    return [own.mark, c.run('beamType.create', { ...own, ...template })[0] as Id] as const;
  });
  for (const typeId of old) c.run('beamType.delete', { typeId });
  const t = Object.fromEntries(ids);
  const ends = { startCut: { kind: 'vertical' }, endCut: { kind: 'vertical' } };
  c.run('beamType.update', { typeId: t['T1'], ...ends });
  return t;
}

/** Domek s nadezdívkou, sedlovou střechou a stojatou stolicí. */
function house(c: SampleContext, t: Record<string, Id>) {
  const points = [vec(0, 0), vec(10000, 0), vec(10000, 8000), vec(0, 8000)];
  const wallIds = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points,
    closed: true,
    height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } },
  });
  const typeId = Object.values(c.model.roofTypes).find((x) => x.mark === 'R1')?.id ?? '';
  const roof = { storeyId: c.storeyId, typeId, outline: points, shape: 'gable', slope: 40 };
  const [roofId = ''] = c.run('roof.create', { ...roof, overhang: 500, refOffset: KNEE });
  c.run('wall.attachRoof', { wallIds, roofId });
  c.run('roofFrame.create', {
    ...{ roofId, preset: 'standing2', trussSpacing: 3500 },
    ...{ rafterTypeId: t['T1'], collarTypeId: t['T6'], purlinTypeId: t['T4'] },
    ...{ wallplateTypeId: t['T3'], hipTypeId: t['T2'], postTypeId: t['T5'] },
  });
}

/** Stropní trámy na ocelovém nosníku se sloupkem vedle domu. */
function porch(c: SampleContext, t: Record<string, Id>) {
  const beam = (type: string, role: string, a: number[], b: number[]) =>
    c.run('beam.create', {
      ...{ storeyId: c.storeyId, role, typeId: t[type] },
      start: { x: a[0], y: a[1], z: a[2] },
      end: { x: b[0], y: b[1], z: b[2] },
    });
  for (const x of [12500, 13400, 14300, 15200, 16100]) beam('T8', 'beam', [x, 0, 2800], [x, 4000, 2800]);
  for (const y of [0, 4000]) beam('T9', 'purlin', [12000, y, 2600], [16600, y, 2600]);
  beam('T10', 'post', [14300, 4000, 0], [14300, 4000, 2400]);
}

/** Venkovní schody a terasa: pruty na schodech i terase, sklo na čele, lanka zatím jen jako typ. */
function railings(c: SampleContext) {
  const [bars, , glass] = ['ocel-pruty', 'ocel-lanka', 'sklo'].map(
    (from) => c.run('railingType.create', { from })[0] as Id,
  );
  const own = new Set(
    Object.values(c.model.railingTypes)
      .slice(-3)
      .map((x) => x.id),
  );
  for (const typeId of Object.keys(c.model.railingTypes))
    if (!own.has(typeId)) c.run('railingType.delete', { typeId });
  const [z1, z2, z3] = [...own];
  const infill = { spacing: 80, size: 12, bottomGap: 90 };
  c.run('railingType.update', {
    ...{ typeId: z1, mark: 'Z1', name: 'Ocelové, svislé pruty', infill },
    posts: { mount: 'side' },
  });
  c.run('railingType.setProfile', { typeId: z2, part: 'rail', profile: 'round' });
  c.run('railingType.update', { typeId: z2, mark: 'Z2', name: 'Ocelové, lanka' });
  c.run('railingType.setProfile', { typeId: z3, part: 'rail', profile: 'rect' });
  c.run('railingType.update', { typeId: z3, mark: 'Z3', name: 'Sklo s madlem', infill: { size: 12 } });
  const free = (typeId: Id | undefined, points: readonly (readonly [number, number])[]) =>
    c.run('railing.create', {
      ...{ storeyId: c.storeyId, typeId, baseOffset: 600 },
      segments: [{ kind: 'free', points: points.map(([x, y]) => vec(x, y)) }],
    });
  const at = { a: vec(12000, -6000), b: vec(17000, -3000) };
  c.run('slab.create', {
    storeyId: c.storeyId,
    typeId: c.slabType('ŽB strop 250'),
    rect: at,
    topOffset: 600,
  });
  free(bars, [
    [12050, -3050],
    [12050, -5950],
  ]);
  free(glass, [
    [12050, -5950],
    [16950, -5950],
  ]);
  free(bars, [
    [16950, -5950],
    [16950, -3050],
  ]);
  const [stairId = ''] = c.run('stair.createPreset', {
    ...{ storeyId: c.storeyId, shape: 'straight', origin: vec(3000, -6000), direction: 0 },
    ...{ width: 1200, railings: 'none' },
  });
  for (const side of ['left', 'right']) c.run('railing.createOnStair', { stairId, side, typeId: bars });
}

export const EDITOR_TYPU_TRAMY: Sample = {
  key: 'editor-typu-tramy',
  title: 'Editor typů – trámy a zábradlí s velkým náhledem',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Domek s krovem, stropní trámy na ocelových nosnících, terasa a schody se zábradlím; 10 typů trámů a 3 zábradlí ' +
    '(některé nepoužité). Otevři s ?flags=editor-typu-tramy. Zkus: 1) Editor typů ▸ Trámy, T1: klikni na kótu výšky ' +
    'a přepiš ji. 2) Výchozí zakončení – najeď na Konec a vyber dlaždici; nakreslené trámy se nezmění. 3) Výchozí ' +
    'prvek krovu – dlaždice a obrázek ve stavbě. 4) T9: Tloušťka příruby v průřezu I. 5) Zábradlí ▸ Z1: Výplň, ' +
    'Sloupky a kotvení, místo na stupni. 6) „Upravit jen kopii…“ přiřadí kopii kusům vybraným v modelu; Nový ▾ má ' +
    'průřezy z knihovny.',
  build(c) {
    const t = beamTypes(c);
    house(c, t);
    porch(c, t);
    railings(c);
  },
};
