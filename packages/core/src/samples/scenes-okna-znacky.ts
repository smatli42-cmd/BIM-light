// Testovací scéna – půdorysné značky oken podle vzoru uživatele 2026-12-10 (rám 50 × 50, křídla, štulp,
// otevírání čárkovaně, klička, parapety od líce, bezrámové okno). Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';
import { rect } from './scene-helpers.ts';

export const WINDOW_SYMBOLS_SCENE: Sample = {
  key: 'okna-znacky',
  title: 'Okna – půdorysné značky (pevné, jednokřídlé, štulp, sloupek, nesymetrické, bezrámové)',
  kind: 'scena',
  date: '2026-12-10',
  description:
    'Zateplený dům 12 × 7 m (zdivo 300 + EPS 150), styl Projekt. Dole zleva: okno pevné (jen rám a sklo, ' +
    'zalomené ostění vně), ' +
    'jednokřídlé (křídlo posunuté dovnitř, klička, otevírání drobně čárkovaně s obloučkem), dvoukřídlé se štulpem (bez ' +
    'sloupku, klička jen na aktivním křídle) a se sloupkem (vnější parapet přesahuje do stran 80 mm, vnitřní ' +
    'končí v ostění). Nahoře jednokřídlé zrcadlené, nesymetrické dvoukřídlé se štulpem (levé křídlo 400 mm, ' +
    'pravé zbytek – oblouček podle šířky křídla) a bezrámové okno ' +
    '(stěna přes celý rám, zateplení se nepřetahuje). U všech parapety od líce a zateplení přes rám. Zkus: ' +
    'vyber okno – šipka před vnějším lícem přehodí otevírání dovnitř / ven, šipka za vnitřním lícem levé / ' +
    'pravé. Dvojklik na okno otevře editor typu s náhledem značky; v náhledu přepni Spoj křídel (sloupek / ' +
    'štulp), Ve stěně → Bezrámové, parapety a ostění. Upravit typ v editoru… ve vlastnostech otevře editor typů ' +
    '(také s náhledem značky), tlačítko Editor typů… v grafickém editoru vede zpět. Podrobnost hrubá kreslí jen ' +
    'rám a sklo. V editoru okna jde sloupek / štulp táhnout myší, v editoru typů zadat šířky křídel.',
  build(c) {
    const ids = rect(c, 'Obvodová zateplená 465', 12000, 7000);
    // Stěna, na jejíž ose bod leží (vzdálenost k úsečce, ne ke středu – rohová okna by padla vedle).
    const near = (x: number, y: number) => {
      const d = (id: string) => {
        const w = c.model.elements[id];
        if (!w || w.category !== 'wall') return Infinity;
        const { start: a, end: b } = w.path;
        const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / len2));
        return Math.hypot(a.x + t * (b.x - a.x) - x, a.y + t * (b.y - a.y) - y);
      };
      return [...ids].sort((a, b) => d(a) - d(b))[0] as string;
    };
    const put = (p: { template?: string; typeId?: string; mirror?: boolean }, x: number, y: number) =>
      c.run('window.place', { wallId: near(x, y), ...p, center: vec(x, y) });
    const [, fixedId] = put({ template: 'okno-pevne' }, 1800, 0);
    // Zalomené ostění vně: otvor u líce širší o ozub 50 do stěny až k rámu (výchozí rozměry doplní jádro).
    if (fixedId) c.run('windowType.update', { typeId: fixedId, reveals: { exterior: { kind: 'rebate' } } });
    const [, oneId] = put({ template: 'okno-1k' }, 4300, 0);
    const [, stulpId] = put({ template: 'okno-stulp' }, 6900, 0);
    const [, twoId] = put({ template: 'okno-2k' }, 9900, 0);
    // Přesah parapetu do stran zvlášť: vnější plech 80 mm za ostění, vnitřní deska jen v ostění.
    if (twoId)
      c.run('windowType.update', { typeId: twoId, sills: { outer: { side: 80 }, inner: { side: 0 } } });
    put({ template: 'okno-1k', mirror: true }, 3000, 7000);
    // Nesymetrické dvoukřídlé okno se štulpem (vlastní typ): levé křídlo 400 mm, pravé dopočte zbytek.
    const [asymId] = stulpId
      ? c.run('windowType.duplicate', { typeId: stulpId, name: 'Okno dvoukřídlé nesymetrické' })
      : [];
    if (asymId) {
      c.run('windowType.setSplit', { typeId: asymId, path: [], sizes: [400, null] });
      put({ typeId: asymId }, 5500, 7000);
    }
    if (!oneId) return;
    const [frameless] = c.run('windowType.duplicate', { typeId: oneId, name: 'Okno jednokřídlé bezrámové' });
    if (frameless) {
      c.run('windowType.update', { typeId: frameless, frameless: true });
      put({ typeId: frameless }, 8000, 7000);
    }
    const project = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
    if (project) c.run('view.setStyle', { viewId: c.viewId, styleId: project.id });
  },
};
