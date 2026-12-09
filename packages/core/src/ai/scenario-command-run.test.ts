// AI scénář (hlášení 2026-12-09, rozšíření K0): „zvětši budovu“ v okně Claude Code připojeném k programu.
// AI zná jen sadu schodiště a obecné command.find / command.run; posun stěny najde v registru, spustí ho
// v jedné dávce a desky, které sledují stěny (DS1a, DS1b), jdou se stěnou. Žádné přepisování souboru.
import { describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';

const P = 'STAV-ai / Rozhodl Code (command.run) – zvětši budovu';

interface Info {
  storeys: { id: string }[];
  wallTypes: { id: string; name: string }[];
}

function project() {
  const newId = sequentialIds();
  const ai = new AiSession(createEmptyProject(newId, 'Dům'), { newId, stepPrefix: 'AI: ' });
  const run = <T>(name: string, args: Record<string, unknown> = {}): T => {
    const r = ai.call('command.run', { name, args });
    if (!r.ok) throw new Error(`${name}: ${r.error?.message}`);
    const d = r.data as { created?: unknown };
    return (d && typeof d === 'object' && 'diff' in d ? d.created : r.data) as T;
  };
  return { ai, run };
}

describe(`AI scénář: ${P}`, () => {
  it(`${P}: command.find najde posun stěny, command.run v dávce, podlaha i strop jdou se stěnou`, () => {
    const { ai, run } = project();
    const info = run<Info>('project.info');
    const storeyId = info.storeys[0]?.id ?? '';
    const typeId = info.wallTypes.find((t) => t.name === 'Zdivo 300')?.id ?? '';
    // Stav projektu (uživatel ho nakreslil myší): místnost 6 × 4 m, podlaha po lících, strop podle místnosti.
    const [left, , right] = run<string[]>('wall.chain', {
      storeyId,
      typeId,
      closed: true,
      points: [
        { x: 0, y: 0 },
        { x: 0, y: 4000 },
        { x: 6000, y: 4000 },
        { x: 6000, y: 0 },
      ],
    });
    const slabType = (n: string) =>
      run<{ id: string; name: string }[]>('slabType.list').find((t) => t.name === n)?.id;
    const outline = [
      { x: 0, y: 0 },
      { x: 6000, y: 0 },
      { x: 6000, y: 4000 },
      { x: 0, y: 4000 },
    ];
    const [floor] = run<string[]>('slab.create', {
      storeyId,
      typeId: slabType('Podlaha anhydrit 150'),
      outline,
    });
    const [roomId] = run<string[]>('room.create', { storeyId, point: { x: 3000, y: 2000 } });
    const [ceiling] = run<string[]>('slab.create', { storeyId, typeId: slabType('ŽB strop 250'), roomId });
    const before = ai.model;

    // „Zvětši budovu o metr doprava“: AI hledá příkaz v registru.
    const found = ai.call('command.find', { query: 'posun stěny' }).data as {
      results: { name: string; input: { params: Record<string, string> } }[];
    };
    const move = found.results.find((r) => r.name === 'wall.move');
    expect(move?.input.params['vector']).toMatch(/object \{x\*, y\*\}/);
    expect(ai.call('ai.batch', { action: 'begin', label: 'Zvětšit budovu' }).ok).toBe(true);
    const dry = ai.call('command.run', {
      name: 'wall.move',
      args: { wallIds: [right], vector: { x: 1000, y: 0 } },
      dryRun: true,
    });
    expect(dry.data).toMatchObject({ dryRun: true });
    const moved = ai.call('command.run', {
      name: 'wall.move',
      args: { wallIds: [right], vector: { x: 1000, y: 0 } },
    });
    // Rozdíl ukáže, že se pohnula stěna i desky, které ji sledují.
    const diff = (moved.data as { diff: { elements: { changed: string[] } } }).diff.elements.changed;
    expect(diff).toEqual(expect.arrayContaining([right, floor, ceiling]));
    expect(ai.call('ai.batch', { action: 'commit' }).data).toMatchObject({ steps: 1 });

    const slabs = run<{ id: string; area: number }[]>('slab.list');
    const rooms = run<{ id: string; area: number }[]>('room.list');
    const roomArea = rooms.find((r) => r.id === roomId)?.area;
    expect(roomArea).toBe(28);
    for (const id of [floor, ceiling]) expect(slabs.find((s) => s.id === id)?.area, id).toBe(roomArea);
    expect(left).toBeTruthy();
    // Jeden krok Zpět „AI: Zvětšit budovu“ vrátí stěnu i desky.
    expect(ai.call('history.undo').data).toMatchObject({ undone: 'AI: Zvětšit budovu' });
    expect(ai.model).toBe(before);
  });
});
