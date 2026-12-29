// Souhra P10 a P11: podhled v podkroví přečtený z ceiling.context a poslaný do ceiling.compose zůstane, jak je.
import { describe, expect, it } from 'vitest';
import { atticPath, solvedCeilings } from '../../ceiling/index.ts';
import { sequentialIds } from '../../ids/index.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { createCoreRegistry } from '../all.ts';
import { Editor } from '../editor.ts';

const T = 'navrh-podhledy P11 3 / P10';

interface Read {
  clearHeight?: number;
  typeId: string;
  levels: unknown[];
  attic?: { path: string; angles: number[]; kneeHeights: number[] | null; top: number };
  design: { name: string; value: string }[];
}

function start() {
  const sample = findSample('podhledy-podkrovi');
  if (!sample) throw new Error('chybí ukázka');
  const registry = createCoreRegistry();
  const editor = new Editor(buildSample(sample, sequentialIds()), { registry, newId: sequentialIds(100000) });
  const idOf = (path: string) =>
    solvedCeilings(editor.model).find((s) => atticPath(editor.model, s.ceiling.id) === path)?.ceiling.id ??
    '';
  const read = (ceilingId: string) => {
    const q = editor.query('ceiling.context', { ceilingId });
    if (!q.ok) throw new Error(q.error.message);
    return (q.data as { ceiling: Read }).ceiling;
  };
  return { editor, idOf, read };
}

describe('ceiling.compose v podkroví', () => {
  it.each(['rafters', 'collar', 'front'])(`${T}: podhled %s se vezme zpátky beze změny`, (path) => {
    const { editor, idOf, read } = start();
    const ceilingId = idOf(path);
    const was = editor.model.ceilings[ceilingId];
    const { clearHeight, typeId, levels, attic } = read(ceilingId);
    expect(attic).toMatchObject({ path, angles: [40] });
    expect(attic?.kneeHeights?.[0]).toBeGreaterThan(800);
    const r = editor.execute('ceiling.compose', {
      ...{ ceilingId, typeId, levels },
      ...(clearHeight !== undefined && { clearHeight }),
    });
    expect(r).toMatchObject({ ok: true });
    expect(editor.model.ceilings[ceilingId]).toEqual(was);
  });

  it(`${T}: podhled do hřebene nemá clearHeight, ale výšku v hřebeni; ani ta poslaná zpátky ho nesrovná`, () => {
    const { editor, idOf, read } = start();
    const ceilingId = idOf('rafters');
    const c = read(ceilingId);
    expect(c.clearHeight).toBeUndefined();
    expect(c.design[0]?.name).toBe('Výška v hřebeni');
    const r = editor.execute('ceiling.compose', { ceilingId, clearHeight: c.attic?.top, levels: [] });
    expect(r).toMatchObject({ ok: true });
    expect(atticPath(editor.model, ceilingId)).toBe('rafters');
  });
});
