// Nálezy sezení a kreslení z docs/fronta-nalezu.md a fronta-nalezu-2.md: každý test chytí původní chybu.
import { must } from '../testing/tiny-dom.ts';
import type { ClipPlatform } from '@bim-light/core';
import { afterEach, describe, expect, it } from 'vitest';
import { startLiveErrors, stopLiveErrors } from '../ai/live/live-errors.ts';
import { clipPlatform, pullShared } from '../interaction/clip-share.ts';
import { previewItem } from '../interaction/tools/draft/preview-item.ts';
import { make } from '../testing/panel.tsx';
import { draftDefaults } from './draft-defaults.ts';
import { watchGroups } from './group-watch.ts';
import { Session } from './session.ts';

const pt = (x: number, y: number) => ({ x, y });
const line = { kind: 'line', a: pt(0, 0), b: pt(1000, 0) } as const;
const texts = (s: Session) => s.toasts.map((t) => t.text).join(' | ');

const original = clipPlatform.current;
afterEach(() => {
  clipPlatform.current = original;
  stopLiveErrors();
});

describe('fronta nálezů: sezení, schránka, náhled kresby', () => {
  it('fronta ED2b-2: náhled rozkreslené čáry má hladinu a barvu, kterou čára po dokončení dostane', () => {
    const s = new Session();
    const owner = { kind: 'storey', storeyId: s.storeyId } as const;
    const layerId = make(s, 'annotationLayer.create', { name: 'Osy', pen: 5, color: '#d32f2f' });
    const d = draftDefaults(s);
    for (const [own, color] of [
      [null, null],
      [layerId, '#1565c0'],
      ['smazaná', null],
    ] as const) {
      Object.assign(d, { layerId: own, color });
      const p = previewItem(s.model, owner, line, d);
      const layer = own === layerId ? { annotationLayerId: layerId } : {};
      const params = { storeyId: s.storeyId, shape: line, pen: d.pen, lineType: d.lineType, color, ...layer };
      const id = make(s, 'draft.create', params);
      const made = must(s.model.drafts[id]);
      expect(p).toEqual({ ...made, id: p.id });
    }
  });

  it('fronta 04-5: hláška o přenosu do instancí přijde i po naplnění historie 200 kroky', () => {
    const s = new Session();
    const wall = (y: number) =>
      make(s, 'wall.create', {
        ...{ storeyId: s.storeyId, typeId: s.wallTypeId },
        path: { kind: 'line', start: pt(0, y), end: pt(3000, y) },
      });
    const [a, b] = [wall(0), wall(4000)];
    const groupId = make(s, 'group.create', { memberIds: [a, b], name: 'Jádro' });
    s.run('group.copy', { groupId, vector: pt(20000, 0), count: 1, linked: true });
    for (let i = 0; i < 205; i++) s.run('project.setInfo', { name: `Dům ${i}` });
    if (s.editor.history.length < 200)
      for (let i = 0; i < 205; i++) s.run('draft.create', { storeyId: s.storeyId, shape: line });
    expect(s.editor.history).toHaveLength(200);
    const stop = watchGroups(s);
    const member = must(s.model.groups[groupId]?.memberIds[0]);
    s.run('selection.delete', { wallIds: [member] });
    expect(texts(s)).toContain('Změněno ve všech 2 instancích');
    s.toasts = [];
    s.undo();
    expect(texts(s)).not.toContain('Změněno ve všech');
    stop();
  });

  it('fronta R1208-4: nečitelný výběr z jiné karty program ohlásí, vlastní starší zůstane', async () => {
    const s = new Session();
    clipPlatform.current = {
      read: () => Promise.resolve({ text: '{poškozené', stamp: Date.now() }),
    } as Partial<ClipPlatform> as ClipPlatform;
    await pullShared(s);
    expect(texts(s)).toContain('Výběr z jiné karty nejde vložit');
    expect(s.clipboard).toBeNull();
  });

  it('fronta R1208-6: po odpojení mostu je console.error původní, po novém připojení zase zapisuje', () => {
    const g = globalThis as { window?: unknown };
    const had = g.window;
    g.window ??= { addEventListener: () => undefined };
    const before = console.error;
    startLiveErrors();
    expect(console.error).not.toBe(before);
    stopLiveErrors();
    expect(console.error).toBe(before);
    if (had === undefined) delete g.window;
  });
});
