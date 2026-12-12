// AI scénář – výkres interiéru I1 (docs/navrh-vykres-interieru.md, docs/STAV-interier.md): jen JSON voláními
// pohled na skříň, sada Nábytek, výšková kóta a kóta v řezu k hranám dílců, text a popiska v pohledu,
// barva a typ čáry kót ve stylu. Kóty sledují změnu skříně a se skříní zmizí.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'STAV-interier';

interface Board {
  id: string;
  name: string;
}

describe(`AI scénář: ${P} / kótování a popis nábytku v pohledu`, () => {
  it(`${P} 1–5 / kóty k dílcům, text a popiska v pohledu, styl kót a sada Nábytek`, () => {
    const c = start();
    const [cab] = c.ai.call<string[]>('cabinet.create', {
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
      width: 1000,
      height: 2000,
      depth: 600,
      shelves: 2,
    });
    const [sec] = c.ai.call<string[]>('section.create', {
      start: { x: -500, y: -1000 },
      end: { x: 1500, y: -1000 },
      direction: 'left',
      kind: 'elevation',
    });
    const sid = { sectionId: must(sec) };

    // Sada Nábytek je mezi styly projektu (STAV-interier 6).
    const info = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info');
    expect(info.styles.some((s) => s.name === 'Nábytek')).toBe(true);

    // Výšková kóta na horní hranu dílce (STAV-interier 1).
    type Target = { ref: { kind: string; boardId?: string; edge?: string }; z: number };
    const targets = c.ai.call<Target[]>('levelDim.targets', sid);
    const top = must(targets.filter((t) => t.ref.kind === 'board').sort((a, b) => b.z - a.z)[0]);
    c.ai.call('levelDim.create', { ...sid, ref: top.ref, at: 1200 });
    const levels = () => c.ai.call<{ z: number }[]>('levelDim.list', sid).map((x) => x.z);
    expect(levels()).toEqual([2000]);

    // Kóta v řezu mezi levou a pravou hranou levého boku = tloušťka dílce.
    const [row] = c.ai.call<{ boards: Board[] }[]>('cabinet.list', { cabinetId: cab });
    const boards = must(row).boards;
    const side = (b: Board, s: 'left' | 'right') => ({
      kind: 'side',
      elementId: cab,
      boardId: b.id,
      side: s,
    });
    const left = must(boards.find((b) => b.name.includes('bok')));
    c.ai.call('sectionDim.create', { ...sid, a: side(left, 'left'), b: side(left, 'right'), offset: 2300 });
    expect(c.ai.call<{ value: number }[]>('sectionDim.list', sid).map((x) => x.value)).toEqual([18]);

    // Řetěz po osách dna a dvou polic jedním příkazem (pokyn uživatele 2026-12-12: bez tloušťky lamina).
    const flat = boards.filter((b) => b.name.startsWith('police') || b.name === 'dno');
    const axis = (b: Board) => ({ kind: 'board', cabinetId: cab, boardId: b.id, edge: 'axis' });
    const n0 = c.ai.call<unknown[]>('sectionDim.list', sid).length;
    const low = c.ai.call<string[]>('sectionDim.create', {
      ...sid,
      a: axis(must(flat[0])),
      b: axis(must(flat[1])),
      chain: [axis(must(flat[2]))],
      offset: -300,
    });
    expect(c.ai.call<unknown[]>('sectionDim.list', sid).length).toBe(n0 + 2);
    // Horní deska (osa – líc) za mezerou na stejné přímce (kóty 3, připomínka uživatele 2026-12-12): alignWith.
    const up = c.ai.call<string[]>('sectionDim.create', {
      ...sid,
      a: { ...top.ref, edge: 'axis' },
      b: top.ref,
      alignWith: low[0],
    });
    const list = c.ai.call<{ id: string; offset: number }[]>('sectionDim.list', sid);
    expect(list.find((d) => d.id === up[0])?.offset).toBe(-300);

    // Text a popiska v pohledu (STAV-interier 2, 3).
    c.ai.call('draft.create', {
      ...sid,
      shape: { kind: 'text', at: { x: 0, y: 2200 }, text: 'Šatna', height: 3.5 },
    });
    c.ai.call('draft.create', {
      ...sid,
      shape: {
        kind: 'label',
        tip: { x: 500, y: 1000 },
        elbow: { x: 1300, y: 1400 },
        text: left.name,
        height: 2.5,
      },
    });
    const drafts = c.ai.call<{ kind: string }[]>('draft.list', sid).map((d) => d.kind);
    expect(drafts.sort()).toEqual(['label', 'text']);

    // Písmo a velikost textů (připomínka uživatele 2026-12-12): výchozí ve stylu, úprava vybraných.
    const secStyle = must(info.styles.find((s) => s.name === 'Nábytek')).id;
    c.ai.call('section.update', { ...sid, styleId: secStyle });
    c.ai.call('style.setTextSettings', { styleId: secStyle, settings: { height: 3, fontFamily: 'Arial' } });
    type TS = { textSettings: { height: number; fontFamily: string | null } };
    expect(c.ai.call<TS>('style.dimensionSettings', { styleId: secStyle }).textSettings).toEqual({
      height: 3,
      fontFamily: 'Arial',
    });
    const [note] = c.ai.call<string[]>('draft.create', {
      ...sid,
      shape: { kind: 'text', at: { x: 0, y: 2500 }, text: 'Poznámka' },
    });
    c.ai.call('draft.update', { draftIds: [note], italic: true, color: '#0000ff' });
    type DL = { id: string; shape?: { height?: number; italic?: boolean } }[];
    const listed = c.ai.call<DL>('draft.list', sid).find((d) => d.id === note);
    expect(listed?.shape).toMatchObject({ height: 3, italic: true });

    // Barva a typ čáry kót ve stylu (STAV-interier 4).
    const furniture = must(info.styles.find((s) => s.name === 'Nábytek'));
    c.ai.call('style.setDimensionSettings', {
      styleId: furniture.id,
      settings: { color: '#c80000', lineType: 'dashed-fine' },
    });
    type Settings = { settings: { color?: string | null; lineType?: string | null } };
    const set = c.ai.call<Settings>('style.dimensionSettings', { styleId: furniture.id }).settings;
    expect([set.color, set.lineType]).toEqual(['#c80000', 'dashed-fine']);

    // Běžná kóta v půdorysu k ose levého boku a k vnějšímu líci pravého boku (pokyn uživatele 2026-12-12).
    const right = must(boards.filter((b) => b.name.includes('bok')).at(-1));
    c.ai.call('dimension.create', {
      viewId: c.viewId,
      kind: 'linear',
      refs: [
        { outline: 'cabinet', ownerId: cab, boardId: left.id, edge: 5 },
        { outline: 'cabinet', ownerId: cab, boardId: right.id, edge: 1 },
      ],
      offset: -300,
    });
    type Dim = { value: number };
    expect(c.ai.call<Dim[]>('dimension.list', {}).map((d) => Math.round(d.value))).toEqual([991]);

    // Vyšší skříň → kóta se posune; smazaná skříň → kóty zmizí.
    c.ai.call('cabinet.setCorpus', { cabinetId: cab, height: 2200 });
    expect(levels()).toEqual([2200]);
    c.ai.call('selection.delete', { cabinetIds: [cab] });
    expect(levels()).toEqual([]);
    expect(c.ai.call<unknown[]>('sectionDim.list', sid)).toEqual([]);
    expect(c.ai.call<unknown[]>('dimension.list', {})).toEqual([]);
  });
});
