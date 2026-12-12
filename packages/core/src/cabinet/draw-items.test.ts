// Výchozí typ čárkovaných čar skříní (připomínka uživatele 2026-12-12, Rozhodl Code STAV-nabytek 85): zakryté
// dílce, dílce za dvířky a otevírání dvířek v půdorysu i pohledu jemně čárkovaně (dashed-fine) ve všech
// stylech a podrobnostech – přes funkci grafiky.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetFacts } from './draw-view.ts';
import type { Cabinet } from './types.ts';

const DASHED = ['cabinet.hidden', 'cabinet.opening', 'cabinet.viewHidden', 'cabinet.viewOpening'] as const;

it('připomínka uživatele 2026-12-12: čárkované čáry skříní jsou ve všech stylech jemně čárkované (dashed-fine)', () => {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 800,
    height: 2000,
    depth: 600,
    doors: 2,
  });
  const [sid] = f.run('section.create', { start: vec(-500, -800), end: vec(1300, -800), direction: 'left' });
  const c = f.model.cabinets?.[id as string] as Cabinet;
  const plan = Object.values(f.model.views)[0]!;
  const sec = f.model.sections[sid as string]!;
  const seen: string[] = [];
  for (const style of Object.values(f.model.display.styles))
    for (const v of [
      { ...plan, styleId: style.id },
      { ...sec, styleId: style.id },
    ]) {
      const g = resolveGraphics(f.model.display, v, cabinetFacts(c));
      for (const key of DASHED) {
        const st = g.item(key)?.stroke;
        if (st) seen.push(`${style.name} ${key} ${st.lineType}`);
      }
    }
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.filter((x) => !x.endsWith('dashed-fine'))).toEqual([]);
});
