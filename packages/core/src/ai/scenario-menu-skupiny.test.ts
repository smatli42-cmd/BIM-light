// AI scénář menu skupiny (maketa varianta A, docs/maketa-menu-skupiny.md): co uživatel udělá v seznamu
// Prvky skupiny a v nabídce značky spoje, udělá AI dotazy group.members / worktop.list a příkazy
// group.setMembers / worktop.setJunction se stejným výsledkem.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Mark {
  cabinetId: string;
  end: 'start' | 'end';
  shape: 'L' | 'T';
  kind: string;
  other: { cabinetId: string; end: 'start' | 'end' } | null;
}

describe('AI scénář: menu skupiny a značky spojů desky', () => {
  it('maketa-menu-skupiny 7: Prvky skupiny, odebrání člena a spoj ze značky „na tupo – končí druhá řada“', () => {
    const c = start();
    const box = { storeyId: c.storeyId, width: 600, height: 870, depth: 560, plinth: 100 };
    const a = [0, 600, 1200].map((x) =>
      must(c.ai.call<string[]>('cabinet.create', { ...box, point: { x, y: 0 } })[0]),
    );
    const b = [0, -600].map((y) =>
      must(c.ai.call<string[]>('cabinet.create', { ...box, point: { x: 1240, y }, angle: -90 })[0]),
    );
    const [wt] = c.ai.call<string[]>('worktop.create', { cabinetIds: [...a, ...b], mark: 'PD1' });
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [...a, ...b], name: 'Linka' });
    const rows = c.ai.call<{ id: string; label: string; detail: string }[]>('group.members', { groupId: g });
    expect(rows.find((r) => r.id === wt)).toMatchObject({ label: 'Pracovní deska PD1', detail: 'v rohu' });
    const marks = () =>
      must(c.ai.call<{ id: string; junctionMarks: Mark[] }[]>('worktop.list', { worktopId: wt })[0])
        .junctionMarks;
    const [mk] = marks();
    expect(mk).toMatchObject({ shape: 'L', kind: 'none' });
    const other = must(must(mk).other);
    c.ai.call('worktop.setJunction', { worktopId: wt, ...other, kind: 'butt' });
    expect(must(marks()[0]).kind).toBe('through');
    c.ai.call('group.setMembers', { groupId: g, remove: [a[0]] });
    expect(c.ai.call<{ id: string }[]>('group.members', { groupId: g }).some((r) => r.id === a[0])).toBe(
      false,
    );
  });
});
