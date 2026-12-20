// AI scénář – nálezy z testu obslužného pultu knihovny (fronta-nalezu-2 PK, PK2, PK3): příkazy pro stavbu
// atypického nábytku přes most (command.run) vracejí, co AI potřebuje k dalšímu kroku.
import { describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';

const P = 'fronta-nalezu-2';

function session() {
  const newId = sequentialIds();
  const s = new AiSession(createEmptyProject(newId, 'Pult'), { newId });
  const run = (name: string, args: Record<string, unknown> = {}) => s.call('command.run', { name, args });
  const info = run('project.info').data as { storeys: { id: string }[] };
  return { run, storeyId: info.storeys[0]?.id ?? '' };
}

describe(`AI scénář: ${P} (pult knihovny)`, () => {
  it(`${P} PK3-2: cabinet.addBoard přes most vrátí id nového dílce (created i boardId)`, () => {
    const { run, storeyId } = session();
    const made = run('cabinet.create', {
      storeyId,
      point: { x: 0, y: 0 },
      width: 600,
      depth: 500,
      height: 800,
    });
    const cabinetId = (made.data as { created: string[] }).created[0];
    const r = run('cabinet.addBoard', {
      cabinetId,
      role: 'panel',
      name: 'polička bočnice L',
      orientation: 'side',
      length: 200,
      width: 300,
    });
    expect(r.ok).toBe(true);
    const data = r.data as { created: string[]; boardId: string };
    expect(data.created).toHaveLength(1);
    expect(data.boardId).toBe(data.created[0]);
    const ok = run('cabinet.setBoardOutline', {
      cabinetId,
      boardId: data.boardId,
      contour: {
        points: [
          { x: 0, y: 0 },
          { x: 200, y: 0 },
          { x: 0, y: 300 },
        ],
      },
    });
    expect(ok.ok, JSON.stringify(ok)).toBe(true);
  });

  it(`${P} PK3-5: cabinet.parts sečte jen ruční dílce se shodným názvem a nechá jim vlastní název`, () => {
    const { run, storeyId } = session();
    const made = run('cabinet.create', {
      storeyId,
      point: { x: 0, y: 0 },
      width: 600,
      depth: 500,
      height: 800,
    });
    const cabinetId = (made.data as { created: string[] }).created[0];
    const add = (name: string) =>
      run('cabinet.addBoard', {
        cabinetId,
        role: 'panel',
        name,
        orientation: 'side',
        length: 200,
        width: 300,
      });
    for (const n of ['polička bočnice L', 'polička bočnice P', 'plech', 'plech']) add(n);
    const got = run('cabinet.parts', { cabinetId }).data as { parts: { name: string; count: number }[] }[];
    const own = (got[0]?.parts ?? []).filter((r) => r.name.startsWith('polička') || r.name === 'plech');
    expect(own.map((r) => [r.name, r.count])).toEqual([
      ['polička bočnice L', 1],
      ['polička bočnice P', 1],
      ['plech', 2],
    ]);
  });

  it(`${P} PK2-3: vlastní obrys profilu se klade počátkem (0,0), volba insert zarovná na roh nebo střed`, () => {
    const { run } = session();
    const contour = {
      points: [
        { x: 0, y: 0 },
        { x: 40, y: 0 },
        { x: 40, y: 20 },
        { x: 0, y: 20 },
      ],
    };
    const originOf = (args: Record<string, unknown>) => {
      const id = (run('profile.create', { contour, ...args }).data as { created: string[] }).created[0];
      const got = run('profile.list', { profileId: id }).data as {
        profile: { origin: { x: number; y: number } };
      };
      return got.profile.origin;
    };
    expect(originOf({})).toEqual({ x: 0, y: 0 });
    expect(originOf({ insert: 'center' })).toEqual({ x: 20, y: 10 });
    expect(originOf({ insert: 'top-right' })).toEqual({ x: 40, y: 20 });
    expect(originOf({ insert: { x: 5, y: 3 } })).toEqual({ x: 5, y: 3 });
    const param = (
      run('profile.create', { form: 'rect', dims: { b: 20, h: 20 }, insert: 'bottom-left' }).data as {
        created: string[];
      }
    ).created[0];
    const pr = run('profile.list', { profileId: param }).data as {
      profile: { origin: { x: number; y: number } };
    };
    expect(pr.profile.origin).toEqual({ x: 0, y: 0 });
  });

  it(`${P} PK-8 + PK2-6: trojúhelníková konzola z plechu, lakovaná ocel z palety, lamela 20 × 20`, () => {
    const { run, storeyId } = session();
    const made = run('cabinet.create', { storeyId, point: { x: 0, y: 0 }, width: 600, depth: 500, height: 800 });
    const cabinetId = (made.data as { created: string[] }).created[0];
    const r = run('cabinet.addBoard', {
      cabinetId,
      role: 'base',
      name: 'konzola',
      orientation: 'side',
      z: 400,
      length: 300,
      width: 250,
      thickness: 4,
      triangle: 'top-left',
    });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    const boardId = (r.data as { boardId: string }).boardId;
    expect(run('cabinet.paint', { cabinetId, decor: 'steel-painted', target: 'boards', boardIds: [boardId] }).ok).toBe(
      true,
    );
    type Row = { name: string; material: string; length: number; width: number; note: string };
    const got = run('cabinet.parts', { cabinetId }).data as { parts: Row[] }[];
    const row = got[0]?.parts.find((x) => x.name === 'konzola');
    expect(row).toMatchObject({ material: 'Ocel lakovaná černá', length: 300, width: 250 });
    expect(row?.note).toContain('tvar dle výkresu');
    const lib = run('profile.list').data as { templates: { key: string }[] };
    expect(lib.templates.map((t) => t.key)).toContain('lamela-20x20');
    expect(run('cabinet.paint', { cabinetId, decor: 'ltd-oak-black', target: 'cabinet' }).ok).toBe(true);
  });
});
