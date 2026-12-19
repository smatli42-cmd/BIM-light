import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';

type Row = { id: string; ref: { kind: string; which?: string }; at: number; below: boolean; text: string };

/** Místnost 6 × 4 m, kóty terénu u všech čtyř nároží (vpředu y = 0, vzadu y = 4000). */
function setup() {
  const f = fixture();
  room(f, 6000, 4000);
  const mark = (x: number, y: number, rt: number, ut: number) =>
    f.run('planLevelDim.create', {
      storeyId: f.storeyId,
      point: vec(x, y),
      marker: 'circle',
      rt,
      ut,
    })[0] as string;
  const marks = [
    mark(0, 0, -300, -150),
    mark(6000, 0, -300, -150),
    mark(0, 4000, -350, -200),
    mark(6000, 4000, -400, -250),
  ];
  return { f, marks };
}

/** Příčný řez středem místnosti, díváme se k zadní stěně (+y). */
const cross = (f: Fixture) =>
  f.run('section.create', { start: vec(-3000, 2000), end: vec(9000, 2000), direction: 'left' })[0] as string;

const list = (f: Fixture, sectionId: string) =>
  (f.editor.query('levelDim.list', { sectionId }) as unknown as { data: Row[] }).data;
const texts = (f: Fixture, sectionId: string) =>
  drawSection(f.model, sectionId).primitives.flatMap((p) => (p.kind === 'text' ? [p.text] : []));

describe('ČSN 01 3420 / terén v řezu: výškové kóty terénu z kót u nároží', () => {
  it('ČSN 01 3420 / terén v řezu: řez dostane UT nad čarou a RT pod ní u rohů za rovinou řezu, ven od budovy', () => {
    const { f } = setup();
    const sec = cross(f);
    expect(f.run('levelDim.terrain', { sectionId: sec })).toHaveLength(4);
    const rows = list(f, sec);
    expect(rows.map((r) => r.text).sort()).toEqual(['RT=-0,350', 'RT=-0,400', 'UT=-0,200', 'UT=-0,250']);
    expect(rows.filter((r) => r.ref.which === 'rt').every((r) => r.below)).toBe(true);
    // Roh x = 0 je na výkrese v u = 3000, praporek vlevo za značkami podlaží (18 + 6 mm × 100); roh x = 6000
    // v u = 9000, praporek vpravo také za značkami podlaží (úrovně 2026-12-19: značky na obou koncích).
    expect(rows.map((r) => Math.round(r.at)).sort((a, b) => a - b)).toEqual([600, 600, 11400, 11400]);
    expect(texts(f, sec)).toEqual(expect.arrayContaining(['UT=-0,200', 'RT=-0,400']));
    // Druhé spuštění nic neopakuje.
    expect(f.editor.execute('levelDim.terrain', { sectionId: sec }).ok).toBe(false);
  });

  it('ČSN 01 3420 / terén v pohledu: přední a zadní nároží na jednom místě zastoupí bližší (přední)', () => {
    const { f } = setup();
    const [south] = f.run('section.create', {
      start: vec(-1000, -3000),
      end: vec(7000, -3000),
      direction: 'left',
      kind: 'elevation',
    }) as string[];
    f.run('levelDim.terrain', { sectionId: south as string, which: 'ut' });
    expect(list(f, south as string).map((r) => r.text)).toEqual(['UT=-0,150', 'UT=-0,150']);
  });

  it('základ 4 / terén v řezu: hodnota a popisek jdou za kótou v půdorysu, smazaná kóta vezme praporky s sebou', () => {
    const { f, marks } = setup();
    const sec = cross(f);
    f.run('levelDim.terrain', { sectionId: sec, planLevelDimIds: [marks[2]], which: 'ut' });
    f.run('planLevelDim.update', { levelDimId: marks[2], ut: -500 });
    f.run('style.setTerrainLabels', { styleId: f.model.sections[sec]!.styleId, ut: 'upr. terén' });
    expect(list(f, sec).map((r) => r.text)).toEqual(['upr. terén=-0,500']);
    f.run('selection.delete', { planLevelDimIds: [marks[2]] });
    expect(list(f, sec)).toEqual([]);
    f.editor.undo();
    expect(list(f, sec)).toHaveLength(1);
  });

  it('pravidla-interakce / výšková kóta: roh kóty terénu je cíl nástroje (levelDim.targets) s předností', () => {
    const { f } = setup();
    const sec = cross(f);
    const t = (
      f.editor.query('levelDim.targets', { sectionId: sec }) as unknown as {
        data: { ref: { kind: string }; z: number }[];
      }
    ).data;
    expect(
      t
        .filter((x) => x.ref.kind === 'terrainMark')
        .map((x) => x.z)
        .sort((a, b) => a - b),
    ).toEqual([-400, -350, -250, -200]);
  });
});
