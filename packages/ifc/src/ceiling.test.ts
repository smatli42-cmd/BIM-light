import { describe, expect, it } from 'vitest';
import { flat } from '../../core/src/ceiling/testing.ts';
import { exportIfcReport } from './export.ts';

const P = 'navrh-podhledy P2';
const rows = (text: string, cls: string) => text.split('\n').filter((l) => l.includes(`=${cls}(`));

describe(`${P}: podhled v IFC`, () => {
  it(`${P}: místnost nese výšku ke konstrukci i k podhledu, podhled je IfcCovering CEILING se skladbou`, () => {
    const { f, add } = flat();
    const without = exportIfcReport(f.model).text;
    expect(without).not.toContain('FinishCeilingHeight');
    expect(rows(without, 'IFCQUANTITYLENGTH').some((l) => l.includes("'Height',$,$,2800."))).toBe(true);
    add({ clearHeight: 2650, typeId: 'po3' });
    const { text, skipped } = exportIfcReport(f.model);
    expect(skipped).toEqual([]);
    const lengths = rows(text, 'IFCQUANTITYLENGTH');
    expect(lengths.some((l) => l.includes("'Height',$,$,2800."))).toBe(true);
    expect(lengths.some((l) => l.includes("'FinishCeilingHeight',$,$,2650."))).toBe(true);
    const covering = rows(text, 'IFCCOVERING').filter((l) => l.includes('.CEILING.'));
    expect(covering).toHaveLength(1);
    expect(covering[0]).toContain("'PO3'");
    expect(rows(text, 'IFCCOVERINGTYPE').filter((l) => l.includes('.CEILING.'))).toHaveLength(1);
  });

  it('navrh-podhledy P3: úrovně a čela jsou části téhož podhledu', () => {
    const { f, add } = flat();
    const ceilingId = add({ clearHeight: 2650 });
    const solids = () => rows(exportIfcReport(f.model).text, 'IFCEXTRUDEDAREASOLID').length;
    const before = solids();
    f.run('ceiling.addLevel', {
      ...{ ceilingId, kind: 'island', clearHeight: 2400 },
      ...{ center: { x: 1900, y: 2300 }, width: 1800, depth: 900 },
    });
    // Navíc deska ostrůvku, prstenec jeho čel a nižší část místnosti pod ním.
    expect(solids()).toBe(before + 3);
    const { text, skipped } = exportIfcReport(f.model);
    expect(skipped).toEqual([]);
    // Celek a jeho dvě úrovně.
    expect(rows(text, 'IFCCOVERING').filter((l) => l.includes('.CEILING.'))).toHaveLength(3);
    expect(rows(text, 'IFCCOVERING').filter((l) => l.includes('.MOLDING.'))).toHaveLength(1);
  });

  it('navrh-podhledy P4: LED kaslík, krček a šikmé čelo jsou v tělese podhledu, oblé tvary jako síť', () => {
    const { f, add } = flat();
    const ceilingId = add({ clearHeight: 2650 });
    const [levelId] = f.run('ceiling.addLevel', {
      ...{ ceilingId, kind: 'island', clearHeight: 2400, radius: 200 },
      ...{ center: { x: 1900, y: 2300 }, width: 1200, depth: 1200 },
    });
    const count = (cls: string) => rows(exportIfcReport(f.model).text, cls).length;
    const before = count('IFCEXTRUDEDAREASOLID');
    f.run('ceiling.setEdge', { ceilingId, a: levelId, b: 'base', edge: 'led' });
    // Místo jednoho čela krček, lem a LED pásek.
    expect(count('IFCEXTRUDEDAREASOLID')).toBe(before + 2);
    f.run('ceiling.setEdge', { ceilingId, a: levelId, b: 'base', edge: 'sloped' });
    const { text, skipped } = exportIfcReport(f.model);
    expect(skipped).toEqual([]);
    expect(count('IFCTRIANGULATEDFACESET')).toBe(1);
    expect(text).toContain("'SurfaceOrSolidModel'");
  });
});
