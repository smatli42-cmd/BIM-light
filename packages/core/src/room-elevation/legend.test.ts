import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { fixture } from '../testing/fixture.ts';
import { drawRoomElevation } from './draw.ts';
import { swatchTile } from './legend-swatch.ts';
import { testBath } from './test-room.ts';

function setup() {
  const f = fixture();
  const bath = testBath(f);
  const [id] = f.run('roomElevation.create', { roomId: bath.roomId });
  return { f, id: id as string, ...bath };
}
const byRole = (ps: readonly Primitive[], role: string) => ps.filter((p) => p.source.role === role);
const textOf = (ps: readonly Primitive[], s: string) =>
  ps.find((p): p is Extract<Primitive, { kind: 'text' }> => p.kind === 'text' && p.text === s);

describe('připomínky výkres obkladu 2026-12-07 / A: rozpiska úprav se vzorky', () => {
  it('A1: každý typ má řádek se značkou, čtverečkem vzorku a sloupci formát, spára, plocha, kusy', () => {
    const { f, id } = setup();
    const ps = drawRoomElevation(f.model, id).primitives;
    const legend = byRole(ps, 'legenda');
    for (const h of ['Značka', 'Úprava', 'Formát', 'Spára', 'Plocha', 'Celé', 'Řezané', 'Úzké řezy'])
      expect(textOf(legend, h)?.bold).toBe(true);
    // sokl, obklad, malba, dlažba, obklad stropu = 5 řádků, 5 čtverečků s výplní a obrysem
    for (const m of ['1', '2', '3', '4', '5']) expect(textOf(legend, m)).toBeDefined();
    const sw = byRole(ps, 'vzorek úpravy');
    expect(sw.filter((p) => p.kind === 'line' && p.closed)).toHaveLength(5);
    expect(sw.filter((p) => p.kind === 'fill')).toHaveLength(5);
  });

  it('A2: mezi řádky je mezera – rozteč řádků = vzorek + mezera z paperSizes, žádné překrytí textů', () => {
    const { f, id } = setup();
    const ps = drawRoomElevation(f.model, id).primitives;
    const rows = ['1', '2', '3'].map((m) => textOf(byRole(ps, 'legenda'), m)!.at.y);
    const pitch = (8 + 2) * 25; // výchozí legendSwatch 8 mm + legendRowGap 2 mm, měřítko 1:25
    expect(rows[0]! - rows[1]!).toBeCloseTo(pitch);
    expect(rows[1]! - rows[2]!).toBeCloseTo(pitch);
    f.run('display.setPaperSizes', { paperSizes: { legendSwatch: 10, legendRowGap: 3 } });
    const ps2 = drawRoomElevation(f.model, id).primitives;
    const r2 = ['1', '2'].map((m) => textOf(byRole(ps2, 'legenda'), m)!.at.y);
    expect(r2[0]! - r2[1]!).toBeCloseTo(13 * 25);
  });

  it('A3: vzorek obkladu má spárořez jako na stěně (spáry perem a barvou spár typu), malba jen výplň', () => {
    const { f, id } = setup();
    const ps = drawRoomElevation(f.model, id).primitives;
    const joints = byRole(ps, 'vzorek úpravy').filter((p) => p.kind === 'line' && !p.closed);
    const wall = byRole(ps, 'spárořez')[0]!;
    expect(joints.length).toBeGreaterThan(4);
    expect(joints[0]!.kind === 'line' && wall.kind === 'line' && joints[0]!.stroke).toEqual(
      wall.kind === 'line' ? wall.stroke : null,
    );
    f.run('roomElevation.update', { roomElevationId: id, detail: 'coarse' });
    const coarse = byRole(drawRoomElevation(f.model, id).primitives, 'vzorek úpravy');
    expect(coarse.filter((p) => p.kind === 'line' && !p.closed)).toHaveLength(0);
  });

  it('revize 2026-12-24 / 20: vysvětlivka výplně úzkých řezů je jen se zapnutým zvýrazněním', () => {
    const { f, id } = setup();
    const notes = () =>
      drawRoomElevation(f.model, id).primitives.flatMap((p) =>
        p.kind === 'text' && p.text.startsWith('Křížek') ? [p.text] : [],
      );
    expect(notes()).toEqual(['Křížek s kroužkem = počátek spárořezu.']);
    f.run('roomElevation.update', { roomElevationId: id, narrowCuts: true });
    expect(notes()[0]).toContain('výplň = úzký řez');
  });

  it('A4: velký formát se do čtverečku zmenší (aspoň 3 dlaždice), malý zůstane v měřítku', () => {
    const big = swatchTile({ width: 600, height: 1200, joint: 2, jointColor: '#888', align: 'corner' }, 200);
    expect(200 / (big.height + big.joint)).toBeCloseTo(3);
    expect(big.width / big.height).toBeCloseTo(0.5);
    const small = swatchTile({ width: 20, height: 20, joint: 2, jointColor: '#888', align: 'corner' }, 200);
    expect(small.width).toBe(20);
  });

  it('A5: dotaz roomElevation.list vrací rozpisku (stejná data jako kresba)', () => {
    const { f, id } = setup();
    const r = f.editor.query('roomElevation.list', {});
    if (!r.ok) throw new Error(r.error.message);
    const e = (
      r.data as { id: string; legend: { mark: string; name: string; format: string | null }[] }[]
    ).find((x) => x.id === id)!;
    expect(e.legend.map((l) => l.mark)).toEqual(['1', '2', '3', '4', '5']);
    expect(e.legend.find((l) => l.name === 'Malba bílá')!.format).toBeNull();
    expect(e.legend.find((l) => l.name === 'Obklad 300×600 bílý')!.format).toBe('300×600');
  });
});
