// Testovací scéna – rovina řezu v místě otvoru (pokyn uživatele 2026-12-01, STAV-rovina-rezu): okno
// s parapetem nad rovinou řezu se řeže ve středu své výšky, nadsvětlík čárkovaně, pásové okno s volbou
// „nad rovinou“, nika nad rovinou řezu. Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';
import { rect } from './scene-helpers.ts';

const style = (c: SampleContext, name: string) =>
  Object.values(c.model.display.styles).find((s) => s.name === name)?.id ?? '';

/** Stěna obdélníku se středem nejblíž bodu. */
function wallNear(c: SampleContext, ids: readonly string[], x: number, y: number): string {
  const d = (id: string) => {
    const w = c.model.elements[id];
    if (!w || w.category !== 'wall') return Infinity;
    return Math.hypot((w.path.start.x + w.path.end.x) / 2 - x, (w.path.start.y + w.path.end.y) / 2 - y);
  };
  return [...ids].sort((a, b) => d(a) - d(b))[0] as string;
}

export const PLAN_CUT_SCENE: Sample = {
  key: 'rovina-rezu',
  title: 'Rovina řezu v místě otvoru',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Dům 10 × 7 m ve stylu Projekt, rovina řezu 1 000 mm. Dole zleva: okno s parapetem 900 (protíná rovinu), ' +
    'okno s parapetem 1 500 (celé nad rovinou – kreslí se řezem ve středu své výšky, stěna je přerušená), ' +
    'nadsvětlík s parapetem 2 200 (čárkovaně podle ČSN). Nahoře pásové okno s parapetem 1 800 a volbou ' +
    'Zobrazení v půdorysu = nad rovinou (dvojčerchovaně) a nika s parapetem 1 200 (řezem). Zkus: vyber okno a změň ' +
    'Zobrazení v půdorysu (automaticky / řezem / nad rovinou), změň parapet přes 2 000, nebo rovinu řezu ' +
    '(Zobrazení ⋯ › Rovina řezu).',
  build(c) {
    c.run('view.setStyle', { viewId: c.viewId, styleId: style(c, 'Projekt') });
    const ids = rect(c, 'Obvodová zateplená 465', 10000, 7000);
    const top = wallNear(c, ids, 5000, 7000);
    const bottom = wallNear(c, ids, 5000, 0);
    const put = (wallId: string, template: string, x: number, y: number, sill: number) =>
      c.run('window.place', { wallId, template, center: vec(x, y), sill });
    put(bottom, 'okno-1k', 2000, 0, 900);
    put(bottom, 'okno-1k', 5000, 0, 1500);
    put(bottom, 'okno-kulate', 8000, 0, 2200);
    const [band] = put(top, 'okno-3d', 3000, 7000, 900);
    if (band) {
      const t = c.model.openings[band]?.fill?.typeId;
      if (t) c.run('windowType.update', { typeId: t, width: 3000, height: 600 });
      c.run('opening.update', { openingIds: [band], sill: 1800 });
      c.run('opening.setPlanDisplay', { openingIds: [band], display: 'overhead' });
    }
    c.run('opening.create', {
      wallId: top,
      center: vec(7500, 7000),
      width: 900,
      sill: 1200,
      height: 600,
      kind: 'niche',
      depth: 150,
      side: 'opp',
    });
  },
};
