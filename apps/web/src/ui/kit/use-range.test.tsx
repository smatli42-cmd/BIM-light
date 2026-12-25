// Revize 2026-12-24, 37 (RR-50): odmítnuté číslo řekne povolený rozsah a hodnota zůstane.
import { SCHEDULE_SOURCE_DEFS, viewDimensionSettings, type ScheduleDef } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { openDimensionSettings } from '../../session/dimension-settings-dialog.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom } from '../../testing/tiny-dom.ts';

installDom();
const { DimensionSettingsDialog } = await import('../dimension-settings/DimensionSettingsDialog.tsx');
const { ScheduleSettings } = await import('../schedule/ScheduleSettings.tsx');

const R = 'revize 2026-12-24 / RR-50';
const text = (n: El): string => n.data + n.childNodes.map(text).join('');
const note = (root: El) => (ids(root).includes('range-note') ? text(byId(root, 'range-note')) : null);
function type(root: El, id: string, value: string, event = 'change') {
  const el = byId(root, id);
  el.value = value;
  act(() => fire(el, event));
}

it(`${R}: výška čísla kóty a písma mimo rozsah ukáže povolený rozsah, platná poznámku zruší`, () => {
  const s = new Session();
  openDimensionSettings(s);
  const root = new El('div');
  act(() => render(<DimensionSettingsDialog s={s} />, root as never));
  const before = s.model;
  type(root, 'dim-textHeight', '50');
  expect(note(root)).toBe('Povoleno 1 až 10 mm');
  expect(s.model).toBe(before);
  type(root, 'dim-textHeight', '3');
  expect(note(root)).toBeNull();
  expect(viewDimensionSettings(s.model.display, s.view).textHeight).toBe(3);
  type(root, 'style-text-height', '99');
  expect(note(root)).toBe('Povoleno 1 až 20 mm');
});

it(`${R}: záporná mez odečtu otvorů ve výkazu ukáže nejmenší povolenou hodnotu`, () => {
  const s = new Session();
  const source = Object.keys(SCHEDULE_SOURCE_DEFS).find((k) => k === 'walls');
  const r = s.run('schedule.create', { name: 'Stěny', source });
  const def = Object.values(s.model.schedules).find((d) => r.ok && d.id === r.created[0]) as ScheduleDef;
  const root = new El('div');
  act(() => render(<ScheduleSettings s={s} def={def} />, root as never));
  type(root, 'schedule-min-opening', '-1', 'blur');
  expect(note(root)).toBe('Povoleno nejméně 0 m²');
  expect(s.model.schedules[def.id]?.minOpeningArea).toBe(def.minOpeningArea);
});
