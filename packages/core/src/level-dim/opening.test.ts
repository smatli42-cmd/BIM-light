import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture, room } from '../testing/fixture.ts';
import { projectV54toV55 } from '../dimension/migrate-v54.ts';

type Row = { id: string; ref: { kind: string; edge?: string }; at: number; z: number; text: string };

/** Místnost 6 × 4 m, okno O1 ve spodní stěně (y = 0) a pohled zvenku na ni (ze spodu, dívá se k +y). */
function setup(style = 'Projekt') {
  const f = fixture();
  const walls = room(f, 6000, 4000);
  const [o] = f.run('window.place', { wallId: walls[3], template: 'okno-1k', offset: 2000 });
  const [sec] = f.run('section.create', {
    start: vec(-1000, -3000),
    end: vec(7000, -3000),
    direction: 'left',
    styleId: f.style(style),
  });
  const list = () => (f.editor.query('levelDim.list', { sectionId: sec }) as unknown as { data: Row[] }).data;
  return { f, walls, o: o as string, sec: sec as string, list };
}

const sectionTexts = (f: ReturnType<typeof fixture>, sec: string) =>
  drawSection(f.model, sec)
    .primitives.filter((p) => p.kind === 'text')
    .map((p) => (p.kind === 'text' ? p.text : ''));

describe('ČSN 01 3420 / otvory: výškové kóty parapetu a nadpraží', () => {
  it('ČSN 01 3420 / otvory: v pohledu praporek parapetu (nad) a nadpraží (pod) s hodnotou z modelu', () => {
    const { f, sec, list } = setup();
    const ids = f.run('levelDim.openings', { sectionId: sec });
    expect(ids).toHaveLength(2);
    const rows = list();
    expect(rows.map((r) => [r.ref.edge, r.text])).toEqual([
      ['sill', '+0,900'],
      ['head', '+2,100'],
    ]);
    expect(sectionTexts(f, sec)).toEqual(expect.arrayContaining(['+0,900', '+2,100']));
    // Druhé spuštění kóty neopakuje.
    expect(f.editor.execute('levelDim.openings', { sectionId: sec }).ok).toBe(true);
    expect(list()).toHaveLength(2);
  });

  it('ČSN 01 3420 / otvory: praporek je vázaný na otvor – posun otvoru i změna parapetu ho posune', () => {
    const { f, o, sec, list } = setup();
    f.run('levelDim.openings', { sectionId: sec });
    const at0 = list().map((r) => r.at);
    f.run('opening.move', { openingIds: [o], distance: 500 });
    const at1 = list().map((r) => r.at);
    expect(Math.abs((at1[0] as number) - (at0[0] as number))).toBeCloseTo(500);
    f.run('opening.update', { openingIds: [o], sill: 1000 });
    expect(list().map((r) => r.text)).toEqual(['+1,000', '+2,200']);
    // Tažení praporku (levelDim.move s polohou po výkrese) se uloží vůči otvoru.
    const id = list()[0]!.id;
    f.run('levelDim.move', { levelDimId: id, at: 1234 });
    expect(list()[0]!.at).toBeCloseTo(1234);
  });

  it('ČSN 01 3420 / otvory: výškové kóty otvorů jsou položka stylu (Studie je nekreslí)', () => {
    const { f, sec } = setup('Studie');
    f.run('levelDim.openings', { sectionId: sec });
    expect(sectionTexts(f, sec)).not.toContain('+0,900');
    f.run('style.setOpeningDims', { styleId: f.style('Studie'), levels: true });
    expect(sectionTexts(f, sec)).toContain('+0,900');
  });

  it('ČSN 01 3420 / otvory: smazání otvoru smaže jeho výškové kóty', () => {
    const { f, o, sec, list } = setup();
    f.run('levelDim.openings', { sectionId: sec });
    f.run('opening.delete', { openingIds: [o] });
    expect(list()).toHaveLength(0);
  });

  it('ČSN 01 3420 / otvory: levelDim.targets nabízí parapet a nadpraží otvoru', () => {
    const { f, sec } = setup();
    const t = (
      f.editor.query('levelDim.targets', { sectionId: sec }) as unknown as {
        data: { ref: { kind: string } }[];
      }
    ).data;
    expect(t.filter((x) => x.ref.kind === 'opening')).toHaveLength(2);
  });

  it('ČSN 01 3420 / otvory: migrace 54 → 55 doplní položky kót otvorů podle podrobnosti stylu', () => {
    const data = {
      display: {
        styles: {
          a: { detail: 'coarse', labels: { roomNumber: true } },
          b: { detail: 'medium', labels: { openingSill: false } },
        },
      },
    };
    const out = projectV54toV55(data) as typeof data & {
      display: { styles: Record<string, { labels: Record<string, boolean> }> };
    };
    expect(out.display.styles['a']?.labels).toMatchObject({ openingHeight: true, openingSill: false });
    expect(out.display.styles['b']?.labels).toMatchObject({ openingSill: false, openingLevels: true });
  });
});
