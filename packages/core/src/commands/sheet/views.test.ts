// Přenos z Projektu do Pohledů (připomínka uživatele 2026-12-13: „dal jsem do pohledů jižní pohled a vložil
// se pohled na střechu“). Jeden příkaz organizer.addView pro všechny druhy: bez copy zařadí místo (podlaží se
// uloží jako půdorys), s copy vznikne kopie téhož druhu (+ Nový pohled z okna). Matice druh × cesta.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../../draw-cache/house.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { organizerViews } from '../../sheet/views.ts';

const T = 'připomínka uživatele 2026-12-13 / Projekt → Pohledy';

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return (r.created ?? []) as Id[];
  };
  return { run, m: (): Model => h.editor.model };
}

type Kind = 'storey' | 'view' | 'section' | 'roomElevation';
interface Src {
  label: string;
  kind: Kind;
  id: Id;
}

/** Druhy zdroje z ukázkového domu: podlaží, pracovní okno, uložený půdorys, 4 pohledy, řezy, výkres obkladu. */
function sourcesOf(x: ReturnType<typeof setup>): Src[] {
  const m = x.m();
  const room = Object.values(m.rooms).find((r) => r.name === 'Koupelna');
  // Vlastní název: druhý výkres téže místnosti by jinak dostal „(2)“ (VO4) a kopie „(3)“.
  const [elevationId] = x.run('roomElevation.create', { roomId: room?.id, name: 'Koupelna – obklad' });
  const st = Object.values(m.storeys).find((s) => s.name === '1.NP');
  const work = Object.values(m.views).find((v) => v.storeyId === st?.id && !v.saved);
  const krov = Object.values(m.views).find((v) => v.saved && v.name === 'Půdorys krovu');
  const sec = (name: string): Src => {
    const s = Object.values(m.sections).find((y) => y.name === name);
    return { label: name, kind: 'section', id: s?.id ?? '' };
  };
  return [
    { label: '1.NP', kind: 'storey', id: st?.id ?? '' },
    { label: 'pracovní 1.NP', kind: 'view', id: work?.id ?? '' },
    { label: 'Půdorys krovu', kind: 'view', id: krov?.id ?? '' },
    ...['Jižní', 'Východní', 'Severní', 'Západní', 'Řez A'].map(sec),
    {
      label: x.m().roomElevations[elevationId ?? '']?.name ?? '',
      kind: 'roomElevation',
      id: elevationId ?? '',
    },
  ];
}

/** Druh, id a název položky sloupce Pohledy, která po příkazu přibyla nebo se zařadila. */
function rowOf(m: Model, id: Id) {
  return organizerViews(m).find((v) => v.id === id);
}

/** Co je zdrojem: podlaží pohledu, čára řezu, místnost výkresu obkladu. */
function originOf(m: Model, kind: Kind, id: Id): unknown {
  if (kind === 'storey') return id;
  if (kind === 'view') return m.views[id]?.storeyId;
  if (kind === 'section') {
    const s = m.sections[id];
    return s && [s.kind, JSON.stringify(s.points), s.direction, s.scale];
  }
  const e = m.roomElevations[id];
  return e && [e.roomId, e.scale];
}

const SHEET_KIND = { storey: 'view', view: 'view', section: 'section', roomElevation: 'roomElevation' };

describe(T, () => {
  it(`${T}: kopie z okna (copy) – každý druh dá kopii téhož druhu, stejného zdroje, v Pohledech`, () => {
    const x = setup();
    for (const src of sourcesOf(x)) {
      expect(src.id, src.label).not.toBe('');
      const before = x.m();
      const [id = ''] = x.run('organizer.addView', { source: { kind: src.kind, id: src.id }, copy: true });
      const m = x.m();
      const row = rowOf(m, id);
      expect(row?.kind, src.label).toBe(SHEET_KIND[src.kind]);
      const origin = src.kind === 'storey' ? m.views[id]?.storeyId : originOf(m, row?.kind as Kind, id);
      expect(origin, src.label).toEqual(originOf(before, src.kind, src.id));
      const name =
        src.kind === 'storey' || src.label === 'pracovní 1.NP' ? 'Půdorys 1.NP' : `${src.label} (2)`;
      expect(row?.name.startsWith(name), `${src.label}: ${row?.name}`).toBe(true);
    }
  });

  it(`${T}: zařadit (bez copy) – řez, pohled a výkres obkladu se zařadí samy, podlaží jako půdorys`, () => {
    const x = setup();
    for (const src of sourcesOf(x).filter((s) => s.label !== 'Půdorys krovu')) {
      const [created] = x.run('organizer.addView', { source: { kind: src.kind, id: src.id } });
      const m = x.m();
      const id = src.kind === 'storey' || src.kind === 'view' ? created : src.id;
      expect(created === undefined, src.label).toBe(src.kind === 'section' || src.kind === 'roomElevation');
      const row = rowOf(m, id ?? '');
      expect(row?.kind, src.label).toBe(SHEET_KIND[src.kind]);
      if (src.kind === 'section') expect(row?.name).toBe(src.label);
      if (row?.kind === 'view') expect(m.views[row.id]?.storeyId).toBe(originOf(m, src.kind, src.id));
    }
  });

  it(`${T}: uložený pohled už v Pohledech je – zařadit ho znovu hlásí chybu, nic nevznikne`, () => {
    const x = setup();
    const krov = sourcesOf(x).find((s) => s.label === 'Půdorys krovu');
    expect(() => x.run('organizer.addView', { source: { kind: 'view', id: krov?.id } })).toThrow(/už je/);
  });
});
