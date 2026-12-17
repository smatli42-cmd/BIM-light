// Testovací scéna – směr otevírání a kování oken a dveří v pohledech a půdorysu řízené stylem (pokyn
// uživatele 2026-11-30): co je vidět, je položka stylu (podprvky kresby). Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';
import { rect } from './scene-helpers.ts';

/** Sklopné a vyklápěcí okno v západní stěně (rozhodnutí uživatele 2026-12-11: čáry z rohů u pantů). */
function addTiltWindows(c: SampleContext, near: (x: number, y: number) => string) {
  const base = Object.values(c.model.windowTypes).find((t) => t.name === 'Okno jednokřídlé')?.id;
  for (const [op, x] of [
    ['tilt', 1300],
    ['top-hung', 5700],
  ] as const) {
    if (!base) break;
    const [typeId] = c.run('windowType.duplicate', {
      typeId: base,
      name: op === 'tilt' ? 'Sklopné' : 'Vyklápěcí',
    });
    c.run('windowType.setPanel', { typeId, path: [], op });
    c.run('window.place', { wallId: near(0, x), typeId, center: vec(0, x) });
  }
}

export const WINDOWS_OPENING_SCENE: Sample = {
  key: 'okna-otevirani',
  title: 'Okna a dveře – směr otevírání a kování v pohledech, co je vidět ve stylu',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Dům 10 × 7 m s okny (otevíravě-sklopné, dvoukřídlé, pevné, posuvné dveře) a vchodovými dveřmi. Pracovní ' +
    'okno je v Projektu: v půdorysu klika u křídel a oblouk dveří. Otevři pohledy kolem budovy (Obsah → ' +
    'Pohledy): všechny jsou v Projektu (trojúhelníky otevírání + kování). Styl „Ukázka – vlastní styl“ ' +
    '(otevírání ano, kování ne) založila tahle ukázka příkazem style.create, není součástí programu a přepíná ' +
    'se v liště nahoře jako Studie a Projekt. Zkus: v panelu Vrstvy dole „Okna“ a „Dveře“ – zaškrtávátka položek, změna = upraveno, Uložit ' +
    'jako styl. Otevírání zevnitř i zvenku drobně čárkovaně (připomínka uživatele 2026-12-10). Značka: obě ' +
    'čáry z rohů u pantů, vrchol u kliky – v Západním pohledu i sklopné (vrchol nahoře) a vyklápěcí (dole).',
  build(c) {
    const ids = rect(c, 'Zdivo 300', 10000, 7000);
    const near = (x: number, y: number) =>
      [...ids].sort((a, b) => {
        const d = (id: string) => {
          const w = c.model.elements[id];
          if (!w || w.category !== 'wall') return Infinity;
          return Math.hypot((w.path.start.x + w.path.end.x) / 2 - x, (w.path.start.y + w.path.end.y) / 2 - y);
        };
        return d(a) - d(b);
      })[0] as string;
    const put = (template: string, x: number, y: number) =>
      c.run('window.place', { wallId: near(x, y), template, center: vec(x, y) });
    put('okno-1k', 2000, 0);
    put('okno-2k', 5000, 0);
    put('okno-pevne', 8000, 0);
    put('dvere-vchodove', 5000, 7000);
    put('okno-1k', 2000, 7000);
    put('dvere-posuvne', 10000, 3500);
    put('okno-2k', 0, 3500);
    const style = (name: string) =>
      Object.values(c.model.display.styles).find((s) => s.name === name)?.id as string;
    c.run('view.setStyle', { viewId: c.viewId, styleId: style('Projekt') });
    c.run('style.create', {
      name: 'Ukázka – vlastní styl',
      fromStyleId: style('Projekt'),
      parts: {
        'window.viewOpening': true,
        'window.viewHardware': false,
        'window.planHardware': false,
        'door.viewHardware': false,
        'door.planHardware': false,
      },
    });
    const byName = (n: string) => Object.values(c.model.sections).find((s) => s.name.startsWith(n))?.id;
    const set = (n: string, styleId: string | undefined) => {
      const id = byName(n);
      if (id && styleId) c.run('section.update', { sectionId: id, styleId });
    };
    for (const n of ['Jižní', 'Severní', 'Východní', 'Západní']) set(n, style('Projekt'));
    addTiltWindows(c, near);
  },
};
