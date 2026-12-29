// Dočasná kóta měří jen k tomu, co pohled kreslí (zkušební stavby 2026-12-29, nález 2-9): u nové příčky ukazovala
// v novém stavu odstup k bourané příčce, která vidět není.
import { describe, expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { tempDimViews } from './temp-layout.ts';

describe('zkušební stavby 2-9: dočasné kóty a fáze pohledu', () => {
  it('v novém stavu měří za bouranou příčku k další stěně, ve fázi Vše k bourané', () => {
    const s = new Session();
    const line = (y: number, status: string) => {
      const path = { kind: 'line', start: { x: 0, y }, end: { x: 4000, y } };
      const p = { storeyId: s.storeyId, typeId: s.wallTypeId, status, path };
      const r = s.run('wall.create', p);
      expect(r).toMatchObject({ ok: true });
      return (r.ok && r.created[0]) || '';
    };
    const own = line(0, 'new');
    line(1000, 'demolished');
    line(3000, 'existing');
    const up = () => {
      s.selection.only('wallIds', [own]);
      return tempDimViews(s).flatMap((v) => (v.temp.kind === 'cross' ? [Math.round(v.temp.value)] : []));
    };
    const all = up();
    const filter = Object.values(s.model.display.overrideCombinations).find(
      (c) => c.name === 'Fáze – nový stav',
    );
    s.run('view.setPhaseFilter', { viewId: s.viewId, filterId: filter?.id });
    expect(up()).toEqual(all.map((v) => v + 2000));
    expect(all).toHaveLength(1);
  });
});
