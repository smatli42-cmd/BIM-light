// Testovací scéna ostění (návrh nastavení zobrazení, etapa O1): zateplená stěna s vnější omítkou a sedmi výplněmi –
// rovné, bez zalomení, ozub, půlkruh, zkosené, dveře a okno s jinou mírou nahoře; vedle stěna se soklem a oknem přes hranici pásů.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Vrstvy uvnitř → vně (pořadí dat). */
const LAYERS = [
  ['Omítka', 15, 'finish'],
  ['Zdivo keramické', 300, 'core'],
  ['Tepelná izolace EPS', 160, 'insulation'],
  ['Omítka', 10, 'finish'],
] as const;

const material = (c: SampleContext, name: string): Id =>
  Object.values(c.model.materials).find((m) => m.name === name)?.id ?? '';

function wallType(c: SampleContext, name: string): Id {
  const layers = LAYERS.map(([m, thickness, fn]) => ({
    materialId: material(c, m),
    thickness,
    function: fn,
  }));
  const properties = { isExternal: true, loadBearing: true, function: 'exterior' };
  return c.run('wallType.create', { name, layers, properties })[0] ?? '';
}

/** Okno rámem v líci zdiva, zateplení venku; vrací otvor. */
function put(
  c: SampleContext,
  wallId: Id,
  template: string,
  x: number,
  patch: object = {},
  own: object = {},
) {
  const [id = '', made] = c.run('window.place', { wallId, template, center: vec(x, 0), ...own });
  c.run('opening.flipFill', { openingIds: [id], side: true });
  const typeId = made ?? c.model.openings[id]?.fill?.typeId;
  c.run('windowType.update', { typeId, placement: { ref: 'core', offset: 60 }, ...patch });
  return id;
}

export const REVEAL_SCENE: Sample = {
  key: 'osteni',
  title: 'Ostění – omítka a zateplení u oken a dveří',
  kind: 'scena',
  date: '2026-12-25',
  description:
    'Zateplená stěna, okna zapuštěná 60 mm za líc zdiva. Zleva: rovné okno (zateplení v ostění 40 mm), stejné okno ' +
    'bez zalomení (přepis jen u kusu), zalomené ostění, půlkruhové okno, zkosené okno, dveře a okno se zateplením ' +
    'nahoře 90 mm; vpravo stěna se soklem 800 mm a oknem přes hranici pásů. Zkus: 1) klik na okno ▸ Ostění a ' +
    'zateplení: na stranách a nahoře zvlášť, jen tento kus. 2) odkaz Ostění celého typu… otevře Editor typů ▸ ' +
    'Osazení a ostění: totéž pro celý typ. 3) Editor typů ▸ Stěny ▸ ' +
    'Skladba ▸ vrstva: Zalomit do ostění. 4) Řezy a pohled ukazují totéž v nadpraží, jinou míru nahoře Řez C. 5) Nastavení zobrazení ▸ ' +
    'Okna ▸ Zateplení v ostění: skrýt nebo přebarvit – 3D ani výkaz se nezmění.',
  build(c) {
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id ?? '';
    c.run('view.setStyle', { viewId: c.viewId, styleId });
    const main = wallType(c, 'Obvodová zateplená s omítkou');
    const wall = c.line(vec(0, 0), vec(15000, 0), { typeId: main });
    put(c, wall, 'okno-1k', 1200, { insulationReveal: 40 });
    const plain = put(c, wall, 'okno-1k', 3200);
    c.run('opening.setReveal', { openingIds: [plain], exterior: 'none', interior: 'none' });
    put(c, wall, 'okno-2k', 5400, {
      insulationReveal: 40,
      reveals: { exterior: { kind: 'rebate', width: 60, depth: 80 } },
    });
    put(c, wall, 'okno-oblouk', 7800, { insulationReveal: 40 });
    put(c, wall, 'okno-sikme', 9900, { insulationReveal: 40 });
    put(c, wall, 'dvere-1k', 11900, { insulationReveal: 40 });
    const head = put(c, wall, 'okno-1k', 13700, { insulationReveal: 40 });
    c.run('opening.setReveal', { openingIds: [head], overlapTop: 90, insulationTop: 90 });
    const low = wallType(c, 'Obvodová zateplená se soklem 800');
    c.run('wallType.addBand', { typeId: low, height: 800 });
    c.run('wallType.setBand', { typeId: low, bandIndex: 0, recess: 20 });
    const plinth = c.line(vec(16500, 0), vec(20000, 0), { typeId: low });
    const id = c.run('window.place', {
      wallId: plinth,
      template: 'okno-1k',
      center: vec(18250, 0),
      sill: 400,
    })[0];
    c.run('opening.flipFill', { openingIds: [id], side: true });
    for (const x of [1200, 7800, 13700])
      c.run('section.create', { start: vec(x, -2500), end: vec(x, 2500), styleId });
  },
};
