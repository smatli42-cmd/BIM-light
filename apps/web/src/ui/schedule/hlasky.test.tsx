// Zkušební stavby 5-17: okno výkazu hlášky vůbec nekreslilo, „Umístit na výkresy“ tak mohlo selhat potichu.
import { buildSample, findSample, sequentialIds } from '@bim-light/core';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';
import { must } from '../../testing/tiny-dom.ts';

installPanelDom();
const { ScheduleWindowView } = await import('./ScheduleWindowView.tsx');

it('zkušební stavby 5-17: okno výkazu ukáže hlášku o tom, co se nepovedlo', () => {
  const s = new Session(buildSample(must(findSample('linka')), sequentialIds()));
  const id = make(s, 'schedule.create', { source: 'cabinet-parts', name: 'Kusovník' });
  const p = panel(() => <ScheduleWindowView s={s} index={s.active} scheduleId={id} cls="" />);
  s.toast('Výkaz se na formát nevejde', 'bad');
  p.show();
  expect(p.all()).toContain('Výkaz se na formát nevejde');
});

it('zkušební stavby 5-17: hlášky kreslí každé okno, které se otevírá v pracovní ploše', () => {
  const views = import.meta.glob<string>('../*/*WindowView.tsx', {
    query: '?raw',
    import: 'default',
    eager: true,
  });
  expect(Object.keys(views).length).toBeGreaterThan(8);
  const silent = Object.entries(views).filter(([, code]) => !/<Toasts|<CanvasOverlays/.test(code));
  expect(silent.map(([file]) => file)).toEqual([]);
});
