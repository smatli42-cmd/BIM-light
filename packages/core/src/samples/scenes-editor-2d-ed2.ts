// Testovací scéna okna Editoru 2D a bloku (ED2, docs/navrh-editor-2d-2.md, docs/STAV-editor-2d.md): v Knihovně
// 2D symbol Umyvadlo (mm papíru, bod vložení, kóta od bodu vložení k rohu) a blok Recepce z 8 m kresby
// půdorysu (příklad 5 – zoom); v půdorysu ta kresba recepce, červená čára 0,5 mm (příklad 6) a popisy.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const box = (x0: number, y0: number, x1: number, y1: number) => ({
  kind: 'polyline',
  path: { points: [vec(x0, y0), vec(x1, y0), vec(x1, y1), vec(x0, y1)], bulges: [0, 0, 0, 0], closed: true },
});

export const EDITOR_2D_ED2_SCENE: Sample = {
  key: 'ed2',
  title: 'Okno Editor 2D a blok (symboly, příkazový řádek)',
  kind: 'scena',
  date: '2026-12-15',
  description:
    'Okno Editor 2D (přepínač ed2, s ed1 i úpravy): panel vpravo › Knihovna › Symboly 2D › Umyvadlo (tužka) otevře ' +
    'okno přes celou plochu. Kresli jako na výkrese – tloušťku v mm a barvu vybereš v info boxu. Dole ' +
    'příkazový řádek: napiš O Enter (Odsadit), F Enter (Zaoblit), L (Čára), B (bod vložení), mezerník zopakuje ' +
    'příkaz. F3 přichytávání, F7 rastr, F8 ortho, F10 polární úhly. Dvojklik na kótu 120 → 150 posune roh ' +
    'umyvadla. Recepce je 8 m kresba – kolečkem až na detail 1 mm. V půdorysu vyber kresbu recepce › ' +
    'Vytvořit blok z výběru. Hotovo uloží jedním krokem Zpět, Zahodit vrátí stav.',
  build(c) {
    const st = { storeyId: c.storeyId };
    // Stěna jen pro orientaci (kresba není prvek stavby).
    c.line(vec(-1000, -3000), vec(-1000, 3000));
    const draft = (owner: Record<string, string>, shape: unknown, extra: Record<string, unknown> = {}) =>
      c.run('draft.create', { ...owner, shape, ...extra });
    const text = (at: Vec2, t: string) => draft(st, { kind: 'text', at, text: t, height: 3.5 });
    const desk = reception(c, (shape, extra) => draft(st, shape, extra));
    text(vec(0, 2600), 'RECEPCE 8 m: vyber › Vytvořit blok z výběru (info box)');
    // Příklad 6: čára 0,5 mm (pero 5) červená – tak vypadá v půdorysu, na výkrese i v Editoru 2D.
    draft(st, { kind: 'line', a: vec(0, -2000), b: vec(6000, -2000) }, { pen: 5, color: '#d32f2f' });
    text(vec(0, -1500), 'Čára 0,5 mm červená (info box: tloušťka a barva)');
    c.run('block.fromSelection', { draftIds: desk, base: vec(0, 0), name: 'Recepce' });
    washbasin(c);
    c.run('sheet.place', { source: { kind: 'storey', id: c.storeyId } });
  },
};

type Draw = (shape: unknown, extra?: Record<string, unknown>) => string[];

/** Recepční pult 8 m s detaily 1 mm (spára, hrana desky). */
function reception(c: SampleContext, draw: Draw): string[] {
  void c;
  const ids: string[] = [];
  const add = (r: string[]) => ids.push(...r);
  add(draw(box(0, 0, 8000, 700), { pen: 4 }));
  add(draw(box(20, 20, 7980, 680)));
  for (let x = 1000; x < 8000; x += 1000)
    add(draw({ kind: 'line', a: vec(x, 20), b: vec(x, 680) }, { lineType: 'dashed' }));
  // Spára 1 mm u čela pultu – vidět až při detailu.
  add(draw({ kind: 'line', a: vec(0, 701), b: vec(8000, 701) }));
  add(draw({ kind: 'circle', center: vec(7600, 350), radius: 150 }));
  return ids;
}

/** Symbol Umyvadlo (mm papíru): obrys, mísa, baterie; bod vložení na ose zadní hrany, kóta k rohu. */
function washbasin(c: SampleContext) {
  const [id] = c.run('block.create', { name: 'Umyvadlo', purpose: 'symbol', units: 'paper' });
  if (!id) return;
  const at = { blockId: id };
  const [outline] = c.run('draft.create', { ...at, shape: box(-6, -9, 6, 0), pen: 4 });
  c.run('draft.create', { ...at, shape: { kind: 'circle', center: vec(0, -5), radius: 3.5 }, pen: 2 });
  c.run('draft.create', { ...at, shape: { kind: 'line', a: vec(0, -0.5), b: vec(0, -2) }, pen: 3 });
  if (!outline) return;
  c.run('block.addDim', {
    blockId: id,
    orientation: 'horizontal',
    a: { kind: 'base' },
    b: { kind: 'draft', draftId: outline, vertex: 1 },
    offset: 4,
  });
}
