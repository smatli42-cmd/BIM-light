// Testovací scéna úprav 2D kresby (ED1, docs/navrh-editor-2d-2.md, docs/STAV-editor-2d.md): v půdorysu
// stanoviště s popisem – každé připravené na jeden nástroj (Zaoblit, Zkosit, Odsadit, Rozdělit, Spojit,
// Rozložit, Měřítko, Protáhnout, pole, Kopírovat vlastnosti, Měřit); totéž v malém v řezu a na výkrese.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const path = (points: Vec2[], closed = false, bulges = points.map(() => 0)) => ({
  points,
  bulges: closed ? bulges : bulges.slice(0, -1),
  closed,
});
const box = (x0: number, y0: number, x1: number, y1: number) =>
  path([vec(x0, y0), vec(x1, y0), vec(x1, y1), vec(x0, y1)], true);

type Owner = Record<string, string>;

/** Kreslení pro jednoho vlastníka (podlaží, řez, výkres). */
function pen(c: SampleContext, owner: Owner) {
  const draft = (shape: unknown, extra: Record<string, unknown> = {}) =>
    c.run('draft.create', { ...owner, shape, ...extra });
  const line = (a: Vec2, b: Vec2, extra: Record<string, unknown> = {}) =>
    draft({ kind: 'line', a, b }, extra);
  const text = (at: Vec2, t: string) => draft({ kind: 'text', at, text: t, height: 3.5 });
  return { draft, line, text };
}

export const EDITOR_2D_ED1_SCENE: Sample = {
  key: 'ed1',
  title: 'Úpravy 2D kresby (Zaoblit, Odsadit, Rozdělit…)',
  kind: 'scena',
  date: '2026-12-15',
  description:
    'Úpravy 2D kresby jako v AutoCADu (přepínač ed1): tlačítka v liště úprav, v řezu, na výkrese a v ' +
    'razítku. Každé stanoviště má popis, co na něm zkusit: Zaoblit (poloměr napiš, Enter), Zkosit, ' +
    'Odsadit (vzdálenost, pak strana kliknutím; B = bodem), Rozdělit (dva body, Enter = v jednom), Spojit ' +
    '(klikej čáry, Enter), Rozložit, Měřítko s referencí (R), Protáhnout (rámeček zprava doleva), polární ' +
    'pole a mřížka, Kopírovat vlastnosti a Měřit. Esc vrací krok, Ctrl+Z vrátí úpravu. Řez A a výkres ' +
    'mají malé rohy na Zaoblit a Odsadit.',
  build(c) {
    const st = { storeyId: c.storeyId };
    // Stěna jen pro orientaci: úpravy 2D kresby ji nemění (kresba není prvek stavby).
    c.line(vec(-3000, -14000), vec(-3000, 3000));
    const p = pen(c, st);
    cornerStations(p);
    shapeStations(p);
    groupStations(p);
    sectionAndSheet(c);
  },
};

type Pen = ReturnType<typeof pen>;

/** Řada 1: rohy dvou čar (Zaoblit, Zkosit), rovnoběžky (půlkruh), obdélník (Zaoblit K = celý). */
function cornerStations({ line, draft, text }: Pen) {
  line(vec(0, 0), vec(2500, 0));
  line(vec(3000, 500), vec(3000, 2500));
  text(vec(0, 3000), 'ZAOBLIT: klik na obě čáry, R 300');
  line(vec(5000, 0), vec(7500, 0));
  line(vec(8000, 500), vec(8000, 2500));
  text(vec(5000, 3000), 'ZKOSIT: 300, Tab 300, Enter');
  line(vec(10000, 0), vec(13000, 0));
  line(vec(10000, 1200), vec(13000, 1200));
  text(vec(10000, 3000), 'ROVNOBĚŽKY: Zaoblit dá půlkruh');
  draft({ kind: 'polyline', path: box(15000, 0, 18000, 2000) }, { pen: 3 });
  text(vec(15000, 3000), 'OBDÉLNÍK: Zaoblit, K, R 200');
}

/** Řada 2: Odsadit, Rozdělit, Spojit, Rozložit. */
function shapeStations({ line, draft, text }: Pen) {
  const y = -6000;
  draft({
    kind: 'polyline',
    path: path([vec(0, y), vec(1500, y), vec(1500, y + 1500), vec(3000, y + 1500)], false, [0, 1, 0, 0]),
  });
  text(vec(0, y + 3000), 'ODSADIT: 250, Enter, klik na stranu');
  draft({ kind: 'circle', center: vec(6500, y + 1000), radius: 1000 });
  line(vec(5000, y - 800), vec(8000, y - 800));
  text(vec(5000, y + 3000), 'ROZDĚLIT: kružnice dvěma body');
  line(vec(10000, y), vec(11000, y));
  line(vec(11000, y), vec(12000, y));
  line(vec(12000, y), vec(13000, y + 1000));
  text(vec(10000, y + 3000), 'SPOJIT: klikni tři čáry, Enter');
  draft({ kind: 'polyline', path: box(15000, y, 17500, y + 1500) });
  text(vec(15000, y + 3000), 'ROZLOŽIT: obrys na čáry');
}

/** Řada 3: Měřítko s referencí, Protáhnout, pole, Kopírovat vlastnosti, Měřit. */
function groupStations({ line, draft, text }: Pen) {
  const y = -12000;
  line(vec(0, y), vec(2000, y));
  line(vec(2000, y), vec(2000, y + 1000));
  text(vec(0, y + 3000), 'MĚŘÍTKO: vyber, R, délka 2000 → 3000');
  draft({ kind: 'polyline', path: box(5000, y, 6500, y + 1500) });
  line(vec(6500, y + 750), vec(8000, y + 750));
  text(vec(5000, y + 3000), 'PROTÁHNOUT: rámeček přes pravý kraj');
  draft({ kind: 'circle', center: vec(11500, y + 1500), radius: 200 }, { pen: 3 });
  line(vec(11500, y + 1700), vec(11500, y + 2300));
  text(vec(10000, y + 3000), 'POLE: střed 11500 / -11000, počet 8');
  line(vec(15000, y), vec(17500, y), { pen: 4, lineType: 'dash-dot' });
  line(vec(15000, y + 800), vec(17500, y + 800));
  line(vec(15000, y + 1600), vec(17500, y + 1600));
  text(vec(15000, y + 3000), 'KOPÍROVAT VLASTNOSTI z čerchované');
  line(vec(20000, y), vec(22000, y + 1500));
  text(vec(20000, y + 3000), 'MĚŘIT: klikej body, Enter');
}

/** Řez A a výkres: malý roh na Zaoblit a Odsadit (souřadnice vlastníka). */
function sectionAndSheet(c: SampleContext) {
  const [sec] = c.run('section.create', { start: vec(-1000, -3000), end: vec(24000, -3000) });
  if (sec) {
    const p = pen(c, { sectionId: sec });
    p.line(vec(0, 0), vec(3000, 0), { pen: 3 });
    p.line(vec(3000, 0), vec(3000, 2000), { pen: 3 });
  }
  const [sheetId] = c.run('sheet.place', { source: { kind: 'storey', id: c.storeyId } });
  if (sheetId) {
    const p = pen(c, { sheetId });
    p.line(vec(20, 20), vec(80, 20));
    p.line(vec(80, 20), vec(80, 60));
  }
}
