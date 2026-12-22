import { describe, expect, it } from 'vitest';
import { ifcExportMessage } from './export-ifc-message.ts';

const skip = (kind: 'wall' | 'slab' | 'opening', reason: string) => ({ kind, id: 'x', reason });

describe('revize 48-1: hláška po exportu IFC', () => {
  it('revize 48-1: bez vynechaných – počet prvků a soubor', () => {
    expect(ifcExportMessage({ written: 126, skipped: [] }, 'dum.ifc')).toBe('Exportováno 126 prvků: dum.ifc');
    expect(ifcExportMessage({ written: 1, skipped: [] }, 'a.ifc')).toBe('Exportováno 1 prvek: a.ifc');
    expect(ifcExportMessage({ written: 3, skipped: [] }, 'a.ifc')).toBe('Exportováno 3 prvky: a.ifc');
  });

  it('revize 48-1: vynechané prvky s druhem a důvodem', () => {
    const skipped = [skip('wall', 'Typ stěny neni neexistuje'), skip('slab', 'podlaží p1 neexistuje')];
    expect(ifcExportMessage({ written: 126, skipped }, 'dum.ifc')).toBe(
      'Exportováno 126 prvků, 2 vynechány: Stěna – Typ stěny neni neexistuje; Deska – podlaží p1 neexistuje (dum.ifc)',
    );
    expect(ifcExportMessage({ written: 5, skipped: skipped.slice(0, 1) }, 'a.ifc')).toContain(
      '5 prvků, 1 vynechán:',
    );
  });

  it('revize 48-1: dlouhý seznam vyjmenuje první tři a zbytek shrne počtem', () => {
    const skipped = Array.from({ length: 7 }, (_, i) => skip('opening', `chyba ${i}`));
    const text = ifcExportMessage({ written: 10, skipped }, 'a.ifc');
    expect(text).toContain('7 vynecháno: ');
    expect(text).toContain('chyba 2; a další 4 (a.ifc)');
    expect(text).not.toContain('chyba 3');
  });

  it('navrh-3d-tvary T6 5: doplňky a štafáž jsou v hlášce počtem, ne jako chyba', () => {
    const omitted = [{ kind: 'item' as const, id: 'x', reason: 'Kytka – doplněk a štafáž' }];
    expect(ifcExportMessage({ written: 126, skipped: [], omitted }, 'dum.ifc')).toBe(
      'Exportováno 126 prvků (bez doplňků a štafáže: 1): dum.ifc',
    );
  });
});
