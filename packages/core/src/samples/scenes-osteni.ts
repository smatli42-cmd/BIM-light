// Testovací scéna ostění (návrh nastavení zobrazení, etapa O1): zateplená stěna s vnější omítkou a šesti okny –
// rovné, bez zalomení, ozub, půlkruh, zkosené a dveře; vedle stěna se soklem a oknem přes hranici pásů.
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
    'bez zalomení (přepis jen u kusu), zalomené ostění, půlkruhové okno, zkosené okno a dveře; vpravo stěna se ' +
    'soklem 800 mm a oknem přes hranici pásů. Zkus: 1) klik na první okno ▸ Tento kus: Zateplení v ostění a Vrstvy v ' +
    'ostění vně / uvnitř. 2) Upravit typ… ▸ Osazení a ostění: totéž pro celý typ. 3) Editor typů ▸ Stěny ▸ ' +
    'Skladba ▸ vrstva: Zalomit do ostění. 4) Řez A a pohled ukazují totéž v nadpraží. 5) Nastavení zobrazení ▸ ' +
    'Okna ▸ Zateplení v ostění: skrýt nebo přebarvit – 3D ani výkaz se nezmění.',
  build(c) {
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id ?? '';
    c.run('view.setStyle', { viewId: c.viewId, styleId });
    const main = wallType(c, 'Obvodová zateplená s omítkou');
    const wall = c.line(vec(0, 0), vec(13000, 0), { typeId: main });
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
    const low = wallType(c, 'Obvodová zateplená se soklem 800');
    c.run('wallType.addBand', { typeId: low, height: 800 });
    c.run('wallType.setBand', { typeId: low, bandIndex: 0, recess: 20 });
    const plinth = c.line(vec(14500, 0), vec(18000, 0), { typeId: low });
    const id = c.run('window.place', {
      wallId: plinth,
      template: 'okno-1k',
      center: vec(16250, 0),
      sill: 400,
    })[0];
    c.run('opening.flipFill', { openingIds: [id], side: true });
    for (const x of [1200, 7800])
      c.run('section.create', { start: vec(x, -2500), end: vec(x, 2500), styleId });
  },
};
