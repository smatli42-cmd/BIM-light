// Okraj otvoru v řezu (katalog okna-dveře 20, kontrola kroku okna v řezu): rovina řezu v připojovací spáře
// vedle rámu (otvor ano, tělo okna ne) – za rovinou je vidět líc ostění, ne plná stěna ani prázdno.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { drawSection } from './draw.ts';

describe('katalog okna-dveře 20: řez na okraji otvoru', () => {
  it('katalog okna-dveře 20: řez ve spáře vedle rámu – bez průřezu okna, za rovinou hrany ostění přes výšku otvoru', () => {
    const f = fixture();
    const wall = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const [opening] = f.run('window.place', { wallId: wall, template: 'okno-1k', center: { x: 3000, y: 0 } });
    const o = f.model.openings[opening as string];
    if (!o) throw new Error('otvor chybí');
    const x = 3000 + o.width / 2 - 3;
    const [id] = f.run('section.create', { start: { x, y: -2000 }, end: { x, y: 2000 } });
    const ps = drawSection(f.model, id as string).primitives;
    expect(ps.filter((p) => p.source.role === 'rám v řezu').length).toBe(0);
    const head = o.sill + o.height;
    const spans = ps.filter((p) => {
      if (p.source.elementId !== wall || p.kind !== 'line' || p.source.role !== 'pohledová hrana')
        return false;
      const zs = p.points.map((q) => q.y);
      return Math.min(...zs) <= o.sill + 1 && Math.max(...zs) >= head - 1;
    });
    expect(spans.length).toBeGreaterThan(0);
  });
});
