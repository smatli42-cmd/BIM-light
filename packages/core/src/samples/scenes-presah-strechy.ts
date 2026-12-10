// Testovací scéna – přesah střechy jen z části skladby (pokyn uživatele 2026-12-01, návrh P1 + P2): přízemní
// dům 10 × 6 m z obvodových zdí 465 se sedlovou střechou R1 40° podle obrysu budovy (referenční čára =
// vnější líc nosného zdiva), přesah okapu i štítu 600, zdi připojené ke střeše, krov z generátoru. Vedle
// stejný dům bez krovu (P4, pokyn uživatele 2026-12-09: krokve v přesahu jako pás dřeva i bez krovu) a dům
// s jednovrstvou střechou (fronta-pripominek PR1209-2: do přesahu jde jen ta vrstva, nic navíc).
// Řez napříč (okapy) a podél (štíty), popisy skladby nad domem, v přesahu okapu a štítu.
import { roofCross } from '../composition-tag/roof.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Popis skladby střechy v místě u řezu (kolmo ke střeše o `bendBy`, pak vodorovně vlevo / vpravo do `toU`). */
function roofTag(c: SampleContext, sectionId: Id, roofId: Id, u: number, bendBy: number, toU = -4500) {
  const s = c.model.sections[sectionId];
  const r = s ? roofCross(c.model, s, roofId, u) : null;
  if (!r) return;
  const at = {
    x: r.bottom.x + (r.normal.x * r.thickness) / 2,
    y: r.bottom.y + (r.normal.y * r.thickness) / 2,
  };
  const bend = { x: at.x + r.normal.x * bendBy, y: at.y + r.normal.y * bendBy };
  c.run('compositionTag.create', {
    sectionId,
    elementId: roofId,
    at,
    points: [bend, vec(toU, bend.y)],
    side: toU < u ? 'left' : 'right',
    align: toU < u ? 'right' : 'left',
  });
}

export const ROOF_OVERHANG_SCENE: Sample = {
  key: 'presah-strechy',
  title: 'Přesah střechy jen z části skladby (okap a štít, podbití)',
  kind: 'scena',
  date: '2026-12-09',
  description:
    'Tři domy: dva se sedlovou střechou R1 (vlevo s krovem, uprostřed bez krovu), vpravo jednovrstvá ' +
    'střecha (železobeton 200, bez podbití – v přesahu jen ta vrstva). U R1 izolace, parozábrana a SDK končí ' +
    'v líci zdiva, krokve pokračují do přesahu – na okapu pás dřeva, u štítu jen krajní krokev 80 mm ' +
    '(s krovem šířka krokví krovu); nad krokvemi pojistná HI, kontralatě, latě a krytina, zespodu podbití. ' +
    'Zkus: 1) Obsah → Řezy → Řez okapy / Řez okapy bez krovu: v přesahu šrafa dřeva hned pod HI, svislá čára ' +
    'konce izolace v líci zdi, popis „Krokve – Dřevo“. 2) Řez štíty: krajní krokev u čela, mezi ní a zdí ' +
    'dutina. 3) &3d. 4) Editor typů › Střechy › R1: V přesahu jen krokve / pokračuje / končí u stěny, ' +
    'materiál krokví v přesahu, šířka krajní krokve. 5) Řez okapy jednovrstvá: nic navíc pod vrstvou.',
  build(c) {
    const r1 = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
    const single = singleLayerType(c, r1);
    // Podbití se zapíná u typu (nový typ ho nemá, fronta-pripominek PR1209-2).
    c.run('roofType.setOverhang', { typeId: r1, eave: {}, gable: {} });
    const roofId = house(c, 0, true, r1);
    const bareId = house(c, 14000, false, r1);
    const singleId = house(c, 28000, false, single);
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    const section = (start: Vec2, end: Vec2, name: string) =>
      c.run('section.create', { start, end, styleId, name })[0];
    const across = section(vec(5000, -2500), vec(5000, 8500), 'Řez okapy');
    const bare = section(vec(19000, -2500), vec(19000, 8500), 'Řez okapy bez krovu');
    const one = section(vec(33000, -2500), vec(33000, 8500), 'Řez okapy jednovrstvá');
    const along = section(vec(-2500, 2000), vec(40500, 2000), 'Řez štíty');
    if (!roofId || !bareId || !singleId || !across || !bare || !one || !along) return;
    // u = y + 2500: v přesahu okapu (y −400) a nad domem (y 1500).
    roofTag(c, across, roofId, 2100, 600);
    roofTag(c, across, roofId, 4000, 3200);
    roofTag(c, bare, bareId, 2100, 600);
    roofTag(c, one, singleId, 2100, 600);
    // u = x + 2500: v přesahu pravého štítu domu bez krovu (x 24 300), popis vpravo.
    roofTag(c, along, bareId, 26800, 600, 29000);
  },
};

/** Kopie R1 s jedinou vrstvou skladby (železobeton 200, nosná) – bez podbití. */
function singleLayerType(c: SampleContext, r1: Id): Id {
  const [typeId] = c.run('roofType.duplicate', {
    typeId: r1,
    name: 'Jednovrstvá střecha',
    ownComposition: true,
  });
  if (!typeId) return r1;
  const concrete = Object.values(c.model.materials).find((m) => m.name === 'Železobeton')?.id ?? '';
  c.run('roofType.addLayer', { typeId, layer: { materialId: concrete, thickness: 200, function: 'core' } });
  for (let i = 0; i < 7; i++) c.run('roofType.removeLayer', { typeId, layerIndex: 0 });
  return typeId;
}

/** Dům 10 × 6 m z obvodových zdí 465 od x0, sedlová střecha typu 40° podle obrysu, přesah 600; krov volitelně. */
function house(c: SampleContext, x0: number, frame: boolean, roofType: Id): Id | undefined {
  const typeId = c.type('Obvodová zateplená 465');
  const wallIds = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId,
    points: [vec(x0, 0), vec(x0 + 10000, 0), vec(x0 + 10000, 6000), vec(x0, 6000)],
    closed: true,
  });
  const [roofId] = c.run('roof.create', {
    storeyId: c.storeyId,
    typeId: roofType,
    fromWalls: { point: vec(x0 + 5000, 3000) },
    shape: 'gable',
    slope: 40,
    overhang: 600,
  });
  if (!roofId) return undefined;
  c.run('wall.attachRoof', { wallIds, roofId });
  if (frame) c.run('roofFrame.create', { roofId });
  return roofId;
}
