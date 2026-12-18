// AI scénář – mezery z testu pult recepce přes MCP (2026-12-17): AI vše dělá přes command.run jako v MCP.
// 1 kování čel (závěsy, výsuvy) ve výpisu, 2 kolize nábytku ve findings zápisu a oprava z cabinet.check,
// 4 pult o dvou výškách jedním prvkem (cabinet.addLedge podle hran z cabinet.boardEdges).
import { describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';

const P = 'STAV-nabytek-atyp / mezery recepce';

function session() {
  const newId = sequentialIds();
  const s = new AiSession(createEmptyProject(newId, 'Recepce'), { newId });
  const run = <T>(name: string, args: Record<string, unknown> = {}) => {
    const r = s.call('command.run', { name, args });
    if (!r.ok) throw new Error(`${name}: ${JSON.stringify(r.error)}`);
    return r.data as T;
  };
  const info = run<{ storeys: { id: string }[]; wallTypes: { id: string }[] }>('project.info');
  return { run, storeyId: info.storeys[0]!.id, typeId: info.wallTypes[0]!.id };
}

type Write = { created: string[]; findings: { added: { cabinetId?: string; key: string }[]; open: number } };
type Clash = { kind: string; fix: { command: string; args: Record<string, unknown> } };

describe(`AI scénář: ${P}`, () => {
  it(`${P} 1: skříňka s dvířky a zásuvkami – cabinet.parts má závěsy a výsuvy`, () => {
    const { run, storeyId } = session();
    const [id] = run<Write>('cabinet.create', {
      storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 900, height: 725, depth: 560 },
    }).created;
    run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'door' });
    run('cabinet.setSpace', { cabinetId: id, path: [1], front: 'drawers', drawers: 3 });
    const [row] = run<{ fittings: { kind: string; count: number }[] }[]>('cabinet.parts', { cabinetId: id });
    const by = (k: string) => row!.fittings.find((f) => f.kind === k)?.count;
    expect([by('hinge'), by('runner')]).toEqual([2, 3]);
  });

  it(`${P} 2: skříň do stěny – zápis vrátí nález furnitureWall, oprava z cabinet.check ho odebere`, () => {
    const { run, storeyId, typeId } = session();
    const path = { kind: 'line', start: { x: -1000, y: 550 }, end: { x: 4000, y: 550 } };
    run('wall.create', { storeyId, typeId, path });
    const w = run<Write>('cabinet.create', {
      storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 3000, height: 1100, depth: 750 },
    });
    const id = w.created[0];
    expect(w.findings.added).toEqual([expect.objectContaining({ cabinetId: id, key: 'furnitureWall' })]);
    const [clash] = run<Clash[]>('cabinet.check', { cabinetId: id });
    const fixed = run<Write>(clash!.fix.command, clash!.fix.args);
    expect(fixed.findings.open).toBe(0);
    expect(run<Clash[]>('cabinet.check', {})).toEqual([]);
  });

  it(`${P} 4: pult o dvou výškách – návštěvnická deska podle přední hrany pracovní desky v téže skříni`, () => {
    const { run, storeyId } = session();
    const [id] = run<Write>('cabinet.create', {
      storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 2000, height: 750, depth: 700, shelves: 0, doors: 0 },
    }).created;
    type Row = { id: string; orientation: string; edges: { index: number; name: string }[] };
    const rows = run<{ boards: Row[] }>('cabinet.boardEdges', { cabinetId: id }).boards;
    const top = rows.filter((b) => b.orientation === 'flat').at(-1)!;
    const front = top.edges.find((e) => e.name === 'přední')!.index;
    const w = run<Write>('cabinet.addLedge', {
      cabinetId: id,
      follow: { boardId: top.id, from: front, to: front },
      overhangStart: 50,
      overhangEnd: 50,
    });
    expect(w.created).toHaveLength(1);
    const parts = run<{ boards: { name: string }[] }[]>('cabinet.parts', { cabinetId: id });
    expect(JSON.stringify(parts)).toContain('návštěvnická deska');
  });

  it(`${P} 5: výsuvné police a zásuvka v jedné přihrádce bez pevné police (dělení jen čela)`, () => {
    const { run, storeyId } = session();
    const [id] = run<Write>('cabinet.create', {
      storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 450, height: 725, depth: 560, shelves: 0, doors: 1 },
    }).created;
    run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows', frontOnly: true });
    run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'drawers', drawers: 1 });
    run('cabinet.setSpace', { cabinetId: id, path: [1], front: 'door', pullOuts: 2 });
    const parts = JSON.stringify(run('cabinet.parts', { cabinetId: id }));
    expect(parts).toContain('police výsuvná');
    expect(parts).not.toContain('Kolík police');
    expect(parts).toContain('Výsuv police');
    expect(parts).toContain('Výsuv zásuvky');
    expect(parts).not.toContain('pevná police');
  });
});
