// Zkušební stavby 5-17: popis čalounění v jednom řádku roztáhl kusovník nábytku přes celý list A0, nešel umístit.
import { expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { sourceBox } from './source.ts';

it('zkušební stavby 5-17: dlouhý text dílce se v kusovníku zalomí a tabulka se vejde na šířku A2', () => {
  const { editor, run } = sceneEditor('calouneny-panel');
  const id = must(run('schedule.create', { source: 'cabinet-parts', name: 'Kusovník' })[0]);
  const box = sourceBox(editor.model, { kind: 'schedule', id });
  expect(box).not.toBeNull();
  expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeLessThan(594);
  const placed = editor.execute('sheet.placeSchedule', { scheduleId: id });
  expect(placed.ok).toBe(true);
});
