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
  return { s, run, storeyId: info.storeys[0]?.id ?? '' };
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
    expect(
      run('cabinet.paint', { cabinetId, decor: 'steel-painted', target: 'boards', boardIds: [boardId] }).ok,
    ).toBe(true);
    type Row = { name: string; material: string; length: number; width: number; note: string };
    const got = run('cabinet.parts', { cabinetId }).data as { parts: Row[] }[];
    const row = got[0]?.parts.find((x) => x.name === 'konzola');
    expect(row).toMatchObject({ material: 'Ocel lakovaná černá', length: 300, width: 250 });
    expect(row?.note).toContain('tvar dle výkresu');
    const lib = run('profile.list').data as { templates: { key: string }[] };
    expect(lib.templates.map((t) => t.key)).toContain('lamela-20x20');
    expect(run('cabinet.paint', { cabinetId, decor: 'ltd-oak-black', target: 'cabinet' }).ok).toBe(true);
  });

  it(`${P} PK-7: kontejner – nestejné zásuvky jedním příkazem a kolečka pod dnem`, () => {
    const { s, run, storeyId } = session();
    const made = run('cabinet.create', {
      storeyId,
      point: { x: 0, y: 0 },
      width: 400,
      depth: 500,
      height: 600,
    });
    const cabinetId = (made.data as { created: string[] }).created[0] ?? '';
    const r = run('cabinet.setSpace', { cabinetId, path: [], front: 'drawers', drawerHeights: [2, 1, 1] });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    const boards = () => s.model.cabinets?.[cabinetId]?.boards ?? [];
    const h = (n: number) => boards().find((b) => b.name === `čelo zásuvky ${n}`)?.width ?? 0;
    expect(h(1)).toBeCloseTo(2 * h(2), 0);
    expect(h(3)).toBeCloseTo(h(2), 0);
    const spaces = run('cabinet.spaces', { cabinetId }).data as { spaces: { drawers: number }[] };
    expect(spaces.spaces[0]?.drawers).toBe(3);
    // Nový počet bez poměrů = zase stejné zásuvky.
    expect(run('cabinet.setSpace', { cabinetId, path: [], drawers: 2 }).ok).toBe(true);
    expect(h(1)).toBeCloseTo(h(2), 0);
    // Dělení přihrádky zásuvek poměry zahodí (počet zásuvek se dělí).
    run('cabinet.setSpace', { cabinetId, path: [], drawers: 4, drawerHeights: [2, 1, 1, 1] });
    expect(run('cabinet.splitSpace', { cabinetId, path: [], dir: 'rows', count: 2 }).ok).toBe(true);
    const split = run('cabinet.spaces', { cabinetId }).data as { spaces: { drawerHeights: unknown }[] };
    expect(split.spaces.map((x) => x.drawerHeights)).toEqual(split.spaces.map(() => null));
    const bottom = boards().find((b) => b.gen === 'bottom')?.id;
    const c = run('cabinet.addFitting', { cabinetId, kind: 'caster', host: bottom, height: 75 });
    expect(c.ok, JSON.stringify(c)).toBe(true);
    const parts = run('cabinet.parts', { cabinetId }).data as {
      fittings: { name: string; count: number }[];
    }[];
    expect(parts[0]?.fittings).toContainEqual(expect.objectContaining({ name: 'Kolečko otočné', count: 4 }));
  });

  it(`${P} PK-5: volná deska pultu s vlastním obrysem bez skříní pod ní`, () => {
    const { s, run, storeyId } = session();
    const L = [
      { x: 0, y: 0 },
      { x: 2400, y: 0 },
      { x: 2400, y: 1200 },
      { x: 1800, y: 1200 },
      { x: 1800, y: 600 },
      { x: 0, y: 600 },
    ];
    const r = run('cabinet.createTop', {
      storeyId,
      point: { x: 1000, y: 500 },
      elevation: 875,
      contour: { points: L },
    });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    const d = r.data as { created: string[]; boardId: string };
    const c = s.model.cabinets?.[d.created[0] ?? ''];
    expect(c?.corpus).toBeUndefined();
    expect(c?.boards).toHaveLength(1);
    const top = c?.boards[0];
    expect(top?.id).toBe(d.boardId);
    expect([top?.role, top?.length, top?.width, top?.thickness]).toEqual(['tableTop', 2400, 1200, 25]);
    expect(top?.outline?.points).toHaveLength(6);
    // Konzola pod desku jde jako na každý atyp; seznam dílců desku vypíše.
    const k = run('cabinet.addBoard', {
      cabinetId: c?.id,
      role: 'carcass',
      orientation: 'side',
      length: 400,
      width: 300,
      x: 100,
      y: 50,
      z: -300,
      triangle: 'top-left',
    });
    expect(k.ok, JSON.stringify(k)).toBe(true);
    const parts = run('cabinet.parts', { cabinetId: c?.id }).data as { parts: { count: number }[] }[];
    expect(parts[0]?.parts.length).toBeGreaterThanOrEqual(2);
    expect(run('cabinet.list').ok).toBe(true);
  });

  it(`${P} PK2-5: výkres atypu s polohou řezu B a dalším řezem přes zúžení`, () => {
    const { s, run, storeyId } = session();
    const made = run('cabinet.create', {
      storeyId,
      point: { x: 0, y: 0 },
      width: 2400,
      depth: 600,
      height: 1000,
    });
    const cabinetId = (made.data as { created: string[] }).created[0] ?? '';
    expect(run('cabinet.createDrawingViews', { cabinetId, sectionAt: 400, sections: [1900] }).ok).toBe(true);
    type Sec = { id: string; mark: string; at?: number } | null;
    const q = () =>
      run('cabinet.drawing', { cabinetId }).data as {
        section: Sec;
        sectionAt: number | null;
        sections: { id: string; mark: string; at: number }[];
      };
    const d = q();
    expect(d.sectionAt).toBe(400);
    expect(d.sections).toHaveLength(1);
    expect(d.sections[0]?.at).toBe(1900);
    expect(d.sections[0]?.mark).not.toBe(d.section?.mark);
    const xOf = (id: string) => s.model.sections[id]?.points[0]?.x ?? NaN;
    expect(xOf(d.section?.id ?? '')).toBeCloseTo(400, 0);
    expect(xOf(d.sections[0]?.id ?? '')).toBeCloseTo(1900, 0);
    // Posun řezu B a opakované volání: nic se nezdvojí.
    expect(run('cabinet.createDrawingViews', { cabinetId, sectionAt: 600, sections: [1900] }).ok).toBe(true);
    const e = q();
    expect(e.section?.id).toBe(d.section?.id);
    expect(xOf(e.section?.id ?? '')).toBeCloseTo(600, 0);
    expect(e.sections).toHaveLength(1);
    expect(run('cabinet.createDrawingViews', { cabinetId, sections: [3000] }).ok).toBe(false);
  });

  it(`${P} PK2-4: ohýbaná deska po obrysu desky končí v polovině hrany (poměr i mm)`, () => {
    const { s, run, storeyId } = session();
    const t = run('cabinet.createTop', {
      storeyId,
      point: { x: 0, y: 0 },
      elevation: 875,
      width: 2000,
      depth: 800,
    });
    const d = t.data as { created: string[]; boardId: string };
    const cabinetId = d.created[0] ?? '';
    const follow = { boardId: d.boardId, from: 0, to: 1, offset: 25 };
    const len = (f: Record<string, unknown>) => {
      const r = run('cabinet.addBentBoard', { cabinetId, follow: { ...follow, ...f }, z: -600, height: 585 });
      expect(r.ok, JSON.stringify(r)).toBe(true);
      const b = s.model.cabinets?.[cabinetId]?.bentBoards?.at(-1);
      const p = b?.path ?? [];
      return p
        .slice(1)
        .reduce((acc, q, i) => acc + Math.hypot(q.x - (p[i]?.x ?? 0), q.y - (p[i]?.y ?? 0)), 0);
    };
    const full = len({});
    expect(len({ toAt: 0.5 })).toBeCloseTo(full - 400, 0);
    expect(len({ fromLength: 500, toLength: 400 })).toBeCloseTo(full - 900, 0);
    // Na jedné hraně musí začátek ležet před koncem, jinak příkaz odmítne.
    const back = { ...follow, to: 0, fromAt: 0.6, toAt: 0.4 };
    const bad = run('cabinet.addBentBoard', { cabinetId, follow: back, z: -600, height: 585 });
    expect(bad.ok).toBe(false);
  });
});
