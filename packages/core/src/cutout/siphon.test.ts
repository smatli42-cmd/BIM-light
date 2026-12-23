// Výřez pro sifon v mělkém dílci (revize 2026-12-24 RN-14).
import { describe, expect, it } from 'vitest';
import type { Cabinet } from '../cabinet/types.ts';
import { fixture } from '../testing/fixture.ts';

describe('STAV-nabytek E4e: výřez pro sifon', () => {
  it('základ 19: výřez pro sifon nepřečnívá mělký dílec', () => {
    const f = fixture();
    const id = f.run('cabinet.create', {
      storeyId: f.storeyId,
      width: 600,
      height: 870,
      depth: 330,
      plinth: 100,
      point: { x: 0, y: 0 },
    })[0] as string;
    const b = (f.model.cabinets[id] as Cabinet).boards.find((x) => x.orientation === 'flat');
    const r = f.editor.execute('cabinet.siphonCutout', { cabinetId: id, boardId: b?.id });
    const n = (f.model.cabinets[id] as Cabinet).boards.find((x) => x.id === b?.id);
    const cut = n?.cutouts?.[0];
    expect(r.ok).toBe(true);
    expect(cut?.depth).toBeLessThan(n?.width ?? 0);
  });
});
