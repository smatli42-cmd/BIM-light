// Testovací scéna Editoru typů pro schodiště a vikýř (docs/maketa-editor-typu-ostatni.md 2.6 a 2.7): typy ze seznamů
// makety – deska s obkladem, schodnice pod stupni, konzolové, boční schodnice, k tomu vřetenové; dva typy vikýře
// na podkroví vedle. Vymyšlená data, jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { SPAN } from './krov-frame.ts';
import { attic } from './scenes-vikyr.ts';
import type { Sample, SampleContext } from './types.ts';

/** Hala se schodišti leží před domkem s vikýři. */
const HALL = { x0: 0, y0: -12000, x1: 9000, y1: -2000 } as const;
const FLOOR = 'Podlaha dřevěná 120';
const RISE = 3060;

/** Hala: stěny, nosné desky 120 pod podlahou a podlahy v obou podlažích. */
function hall(c: SampleContext) {
  const { x0, y0, x1, y1 } = HALL;
  const [a, b] = [vec(x0, y0), vec(x1, y1)];
  c.run('wall.rectangle', { storeyId: c.storeyId, typeId: c.type('Zdivo 300'), a, b });
  const [upper = ''] = c.run('storey.create', { name: '2.NP', elevation: RISE, height: 3000 });
  const slab = (storeyId: Id, type: string, topOffset: number, from: number) =>
    c.run('slab.create', {
      ...{ storeyId, typeId: c.slabType(type), topOffset },
      rect: { a: vec(from, y0), b },
    });
  slab(c.storeyId, 'ŽB základová deska 300', -120, x0);
  slab(c.storeyId, FLOOR, 0, x0);
  // Strop jen za výstupem ramen; nad rameny je hala otevřená.
  slab(upper, 'ŽB strop 250', -120, 5230);
  slab(upper, FLOOR, 0, 5230);
}

/** Typy schodišť; vrací id podle značky. */
function stairTypes(c: SampleContext): Record<string, Id> {
  const auto = { auto: true };
  const make = (mark: string, name: string, from: object) =>
    c.run('stairType.create', { ...from, mark, name, riserMax: 170, treadMin: 290 })[0] as Id;
  const part = (typeId: Id, patch: object) => c.run('stairType.setPart', { typeId, ...patch });
  const t = {
    SCH1: make('SCH1', 'Deska s obkladem', { assembly: 'zb-deska-obklad' }),
    SCH2: make('SCH2', 'Schodnicové', { from: 'schodnicove' }),
    SCH3: make('SCH3', 'Konzolové', { from: 'konzolove' }),
    SCH4: make('SCH4', 'S bočními schodnicemi', { assembly: 'bocnice' }),
    SCH5: make('SCH5', 'Vřetenové', { assembly: 'vretenove' }),
  };
  // Vzory knihovny, které projekt dostal s prvním typem.
  const own = new Set<Id>(Object.values(t));
  for (const typeId of Object.keys(c.model.stairTypes))
    if (!own.has(typeId)) c.run('stairType.delete', { typeId });
  const [oak] = c.run('material.load', { keys: ['oak-solid'] });
  part(t.SCH1, { part: 'body', name: 'Těleso', foot: auto, head: auto });
  part(t.SCH1, { part: 'tread', name: 'Stupnice', nosing: 30, materialId: oak });
  part(t.SCH1, { part: 'riser', name: 'Podstupnice', landings: false, materialId: oak });
  c.run('stairType.update', {
    typeId: t.SCH1,
    description: 'Schodiště ŽB s obkladem',
    plan: { cutAbove: 1200 },
  });
  part(t.SCH4, { part: 'stringer', name: 'Schodnice', width: 50, depth: 290, above: 40 });
  part(t.SCH4, { part: 'tread', name: 'Stupnice', materialId: oak });
  part(t.SCH4, { part: 'riser', kind: 'riser', name: 'Podstupnice', landings: false, materialId: oak });
  return t;
}

function stairs(c: SampleContext, t: Record<string, Id>) {
  const own = { storeyId: c.storeyId, railings: 'none', height: RISE };
  const at = [
    ['SCH3', -11500],
    ['SCH1', -9700],
    ['SCH1', -8200],
    ['SCH4', -6700],
  ] as const;
  for (const [type, y] of at)
    c.run('stair.createPreset', {
      ...{ ...own, typeId: t[type], shape: 'straight', origin: vec(300, y), width: 1000 },
    });
  c.run('stair.createPreset', {
    ...{ ...own, typeId: t['SCH5'], shape: 'spiral', origin: vec(2030, -3800) },
    ...{ direction: 90, turn: 'left', width: 900 },
  });
}

/** Podkroví se dvěma vikýři prvního typu; druhý typ zatím nemá kus. */
function dormers(c: SampleContext) {
  const roofId = attic(c);
  const roof = (mark: string) => Object.values(c.model.roofTypes).find((r) => r.mark === mark)?.id ?? null;
  const [typeId] = c.run('dormerType.create', {
    ...{ mark: 'VK1', name: 'Pultový, dřevostavba', roofTypeId: roof('R2') },
    description: 'Vikýř pultový',
  });
  c.run('dormerType.create', {
    ...{ mark: 'VK2', name: 'Pultový, zděné čelo', roofTypeId: roof('R1') },
    frontWallTypeId: c.type('Zdivo 300'),
  });
  for (const x of [2800, 7000])
    c.run('dormer.create', {
      ...{ roofId, typeId, point: vec(x, SPAN - 1200), width: 2600, frontHeight: 1650 },
      window: { count: 2 },
    });
}

export const EDITOR_TYPU_SCHODISTE: Sample = {
  key: 'editor-typu-schodiste',
  title: 'Editor typů – schodiště a vikýř s velkým náhledem',
  kind: 'scena',
  date: '2026-12-23',
  description:
    'Hala s monolitickým, schodnicovým, konzolovým a vřetenovým schodištěm a podkroví se dvěma vikýři ' +
    '(některé typy nepoužité). Zkus (s přepínačem ?flags=editor-typu-schodiste): 1) Editor typů ▸ Schodiště, ' +
    'SCH1: klikni na díl v řezu, změň tloušťku, Spodek nebo přepiš kótu. 2) Nosná konstrukce – dlaždice vymění ' +
    'jen nosný díl. 3) Uložení dole a nahoře. 4) Kresba v půdorysu – čára řezu. 5) SCH2 nemá skladbu: Rozložit ' +
    'na díly. 6) Vikýře ▸ VK1: karta Čelo otevře typ stěny, Zpět na vikýř tě vrátí.',
  build(c) {
    dormers(c);
    hall(c);
    stairs(c, stairTypes(c));
  },
};
