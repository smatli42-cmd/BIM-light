// Testovací scéna venkovních žaluzií (docs/navrh-venkovni-zaluzie.md): dům se zateplením a dřevěným obkladem – jižní
// fasáda má žaluzie, severní čeká na vyzkoušení; vedle stěna s omítkou (kastlík pod omítkou) a zděná stěna bez
// zateplení, kde se nabídne přiznaný kastlík.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

type Layer = readonly [materialId: Id, thickness: number, fn: string, reveal?: 'stop' | 'wrap'];

const named = (c: SampleContext, name: string): Id =>
  Object.values(c.model.materials).find((m) => m.name === name)?.id ?? '';

function wallType(c: SampleContext, name: string, list: readonly Layer[]): Id {
  const layers = list.map(([materialId, thickness, fn, reveal]) => ({
    ...{ materialId, thickness, function: fn },
    ...(reveal ? { reveal } : {}),
  }));
  const properties = { isExternal: true, loadBearing: true, function: 'exterior' };
  return c.run('wallType.create', { name, layers, properties })[0] ?? '';
}

/** Materiály, které šablona projektu nemá (obklad na laťování a vzduchová mezera). */
function boarding(c: SampleContext): readonly [Id, Id] {
  const hatchId = Object.keys(c.model.display.hatches ?? {})[0];
  const make = (name: string, category: string, color: string) =>
    c.run('material.create', { name, category, color, hatchId })[0] ?? '';
  return [make('Mezera a laťování', 'Ostatní', '#ffffff'), make('Dřevěný obklad', 'Dřevo', '#c9a06a')];
}

const WINDOW = { width: 1500, height: 1500, placement: { ref: 'core', offset: 0 } };

/** Typ okna 1500 × 1500 s rámem v líci nosné stěny. */
function windowType(c: SampleContext, name: string, template = 'okno-1k'): Id {
  const [typeId = ''] = c.run('windowType.create', { template, name });
  c.run('windowType.update', {
    typeId,
    ...(template === 'okno-1k' ? WINDOW : { placement: WINDOW.placement }),
  });
  return typeId;
}

const put = (c: SampleContext, wallId: Id, typeId: Id, x: number, y: number): Id =>
  c.run('window.place', { wallId, typeId, center: vec(x, y), sill: 900 })[0] ?? '';

/** Dvoupodlažní dům 10 × 6 m; vrací první okno jižní fasády. */
function house(c: SampleContext, wall: Id, type: Id, round: Id): Id {
  const [up = ''] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  let first = '';
  for (const storeyId of [c.storeyId, up]) {
    const walls = c.run('wall.rectangle', { storeyId, typeId: wall, a: vec(0, 0), b: vec(10000, 6000) });
    const at = (y: number) =>
      walls.find((id) => {
        const w = c.model.elements[id];
        return w?.category === 'wall' && [w.path.start.y, w.path.end.y].every((v) => Math.abs(v - y) < 700);
      }) ?? '';
    const south = [1700, 4000, 6300].map((x) => put(c, at(0), type, x, 0));
    first ||= south[0] ?? '';
    if (storeyId === up) put(c, at(0), round, 8500, 0);
    for (const x of [2500, 7000]) put(c, at(6000), type, x, 6000);
  }
  return first;
}

export const SHADING_SCENE: Sample = {
  key: 'zaluzie',
  title: 'Venkovní žaluzie u oken',
  kind: 'scena',
  date: '2026-12-31',
  description:
    'Jižní fasáda domu má žaluzie Z-90 za obkladem (nahoře stažené z půlky), kulaté okno zůstalo bez nich. Vyzkoušej severní fasádu: vyber okno, ' +
    'Vlastnosti › Stínění › žaluzie Z-90 a pak Použít na › Okna této fasády. Vpravo je stěna s omítkou: kastlík pod ' +
    'omítkou, žaluzie stažená z půlky. Úplně vpravo zděná stěna bez zateplení: tam se nabídne přiznaný kastlík. ' +
    'Všechno vidíš v řezech a na pohledu.',
  build(c) {
    c.run('view.setStyle', { viewId: c.viewId, styleId: styleOf(c) });
    const [gap, boards] = boarding(c);
    const [brick, eps, plaster] = ['Zdivo keramické', 'Tepelná izolace EPS', 'Omítka'].map((n) =>
      named(c, n),
    );
    const core: Layer = [brick ?? '', 300, 'core'];
    const inner: Layer = [plaster ?? '', 15, 'finish'];
    const clad = wallType(c, 'Zateplená s dřevěným obkladem', [
      ...[inner, core],
      [eps ?? '', 160, 'insulation'],
      [gap, 40, 'finish', 'stop'],
      [boards, 20, 'finish', 'wrap'],
    ]);
    const plastered = wallType(c, 'Zateplená 200 s omítkou', [
      ...[inner, core],
      [eps ?? '', 200, 'insulation'],
      [plaster ?? '', 5, 'finish'],
    ]);
    const bare = wallType(c, 'Zděná 440 bez zateplení', [inner, [brick ?? '', 440, 'core'], inner]);
    const type = windowType(c, 'Okno 1500 × 1500');
    const first = house(c, clad, type, windowType(c, 'Kulaté okno', 'okno-kulate'));
    c.run('window.setShading', { facadeOf: first, shading: { kind: 'Z-90' } });

    // Horní podlaží napůl stažené, ať je žaluzie vidět i na pohledu a ve 3D.
    const upper = Object.values(c.model.openings).filter((o) => o.fill?.shading && o.storeyId !== c.storeyId);
    c.run('window.setShading', { openingIds: upper.map((o) => o.id), shading: { drawn: 50 } });

    const east = (typeId: Id, x: number) => c.line(vec(x, 0), vec(x, 4000), { typeId });
    const half = put(c, east(plastered, 13500), windowType(c, 'Okno pod omítkou'), 13500, 2000);
    const deep = windowType(c, 'Okno ve zděné stěně');
    c.run('windowType.update', { typeId: deep, placement: { ref: 'core', offset: 135 } });
    const plain = put(c, east(bare, 17000), deep, 17000, 2000);
    c.run('opening.flipFill', { openingIds: [half, plain], side: true });
    c.run('window.setShading', {
      openingIds: [half],
      shading: { kind: 'C-80', drawn: 50, rails: 'recessed', color: '#383e42', colorRef: 'RAL 7016' },
    });

    const styleId = styleOf(c);
    c.run('section.create', { start: vec(4000, -2500), end: vec(4000, 8500), styleId });
    c.run('section.create', { start: vec(11500, 2000), end: vec(19500, 2000), styleId });
    for (const x of Object.values(c.model.sections))
      if (x.kind === 'elevation') c.run('section.update', { sectionId: x.id, styleId });

    // Výpis až za řezy: jejich čísla, a s nimi otisk kresby, zůstanou stejná.
    c.run('schedule.create', { name: 'Výpis stínění', source: 'shading' });
    const list = Object.values(c.model.schedules).find((x) => x.source === 'windows');
    if (list) c.run('schedule.update', { scheduleId: list.id, fields: [...list.fields, 'shading'] });
  },
};

const styleOf = (c: SampleContext): Id =>
  Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id ?? '';
