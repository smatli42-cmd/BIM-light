// Revize 29. 12. 2026: AI přes most a cvičná lekce; rozdělaná dávka AI a ukládání.
import { buildSample, findSample, sequentialIds, type Model, type ProjectArchive } from '@bim-light/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { endLesson, startLesson } from '../../lessons/runner.ts';
import type { Lesson } from '../../lessons/types.ts';
import { AUTOSAVE_MS, flushAutosave, initProject, watchAutosave } from '../../session/project.ts';
import { Session } from '../../session/session.ts';
import { must } from '../../testing/tiny-dom.ts';
import { saveFile } from '../../ui/project/save.ts';
import { runLiveTool } from './live-runner.ts';

const session = () => {
  const s = new Session(buildSample(must(findSample('dum')), sequentialIds()));
  initProject(s, {});
  return s;
};
const storey = (s: Session, name: string) =>
  runLiveTool(s, 'command.run', {
    name: 'storey.create',
    args: { name, elevation: 30000, height: 3000 },
  });
const batch = (s: Session, action: string) => runLiveTool(s, 'ai.batch', { action, label: 'Podlaží' });

describe('navrh-most-nazivo RC 2 / cvičná lekce', () => {
  it('navrh-most-nazivo RC 2: AI do cvičného projektu nezapisuje, po lekci by její práce zmizela', () => {
    const s = session();
    const lesson: Lesson = {
      id: 'x',
      title: 'x',
      description: 'x',
      practice: true,
      steps: [{ target: 'body', title: 'a', text: 'b' }],
    };
    startLesson(s, lesson);
    expect(storey(s, 'AI')).toMatchObject({ ok: false, error: { code: 'busy' } });
    expect(batch(s, 'begin').ok).toBe(false);
    endLesson(s);
    expect(storey(s, 'AI').ok).toBe(true);
  });
});

describe('navrh-most-nazivo RC 2 / ukládání během dávky AI', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const stored: Model[] = [];
  const save = ({ model }: { model: Model }) => (stored.push(model), Promise.resolve({ ok: true }));
  const archive = { save } as unknown as ProjectArchive;
  const names = () => stored.map((m) => Object.values(m.storeys).some((x) => x.name === 'AI'));

  it('navrh-most-nazivo RC 2: do prohlížeče jde stav před dávkou, celá úprava až po commit', async () => {
    stored.length = 0;
    const s = session();
    const off = watchAutosave(s, archive);
    s.run('storey.create', { name: 'Moje', elevation: 60000, height: 3000 });
    batch(s, 'begin');
    storey(s, 'AI');
    await flushAutosave(s, archive); // zavření nebo skrytí záložky
    await vi.advanceTimersByTimeAsync(3 * AUTOSAVE_MS);
    expect(names()).toEqual([false]);
    expect(Object.values(must(stored[0]).storeys).map((x) => x.name)).toContain('Moje');
    batch(s, 'commit');
    await vi.advanceTimersByTimeAsync(3 * AUTOSAVE_MS);
    expect(names()).toEqual([false, true]);
    off();
  });

  it('navrh-most-nazivo RC 2: Uložit během dávky počká a řekne proč', async () => {
    const s = session();
    const toast = vi.spyOn(s, 'toast');
    batch(s, 'begin');
    storey(s, 'AI');
    await saveFile(s);
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('AI upravuje projekt'), 'bad');
    expect(toast).toHaveBeenCalledTimes(1);
  });
});
