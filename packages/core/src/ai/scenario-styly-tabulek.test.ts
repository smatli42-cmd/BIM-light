// AI scénář styly tabulek (docs/STAV-styly-tabulek.md 9): „ať tabulka místností vypadá jako v kanceláři, tmavé záhlaví
// a na šířku razítka, a stejně i výpis dveří“ – jen JSON voláními nástrojů.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Look {
  styleId: string;
  styleName: string;
  over?: object;
  look: { parts: Record<string, { fill: string | null; font: string | null }>; pad: number };
  table: { width: number; columns: { key: string; x0: number; x1: number }[] } | null;
}
interface Style {
  id: string;
  name: string;
  own: boolean;
  schedules: { name: string }[];
}
const T = 'STAV-styly-tabulek 9';

describe('AI scénář: styly tabulek', () => {
  it(`${T}: zvolí styl, upraví ho, uloží jako vlastní a dá ho dalšímu výkazu`, () => {
    const c = start();
    room(c);
    const make = (source: string, name: string) =>
      must(c.ai.call<string[]>('schedule.create', { source, name })[0]);
    const [walls, types] = [make('walls', 'Stěny'), make('wall-types', 'Skladby')];
    const look = (scheduleId: string) => c.ai.call<Look>('schedule.look', { scheduleId });
    const styles = () => c.ai.call<Style[]>('tableStyle.list', {});
    expect(look(walls)).toMatchObject({ styleName: 'Výchozí' });

    const dark = must(styles().find((s) => s.name === 'Tmavé záhlaví'));
    c.ai.call('schedule.setStyle', { scheduleIds: [walls], styleId: dark.id });
    c.ai.call('schedule.setLook', {
      scheduleId: walls,
      parts: { head: { font: 'Arial', fill: '#1d3768' } },
      linePreset: 'horizontal',
      totalWidth: 180,
    });
    expect(look(walls).table?.width).toBeCloseTo(180);
    expect(look(walls).over).toBeDefined();

    const own = must(c.ai.call<string[]>('tableStyle.create', { name: 'Kancelář', scheduleId: walls })[0]);
    c.ai.call('schedule.setStyle', { scheduleIds: [types], styleId: own });
    expect(look(types).look.parts['head']).toMatchObject({ font: 'Arial', fill: '#1d3768' });
    expect(styles().find((s) => s.id === own)).toMatchObject({
      own: true,
      schedules: [{ name: 'Stěny' }, { name: 'Skladby' }],
    });
    c.ai.call('tableStyle.update', { styleId: own, pad: 2.5 });
    expect([look(walls).look.pad, look(types).look.pad]).toEqual([2.5, 2.5]);
    // Co nejde, řekne proč.
    const bad = c.ai.raw('tableStyle.update', { styleId: 'tabulka-vychozi', pad: 2 });
    expect(JSON.stringify(bad)).toContain('tableStyle.create');
  });
});
