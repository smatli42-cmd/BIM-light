// Hlava typu okna v Editoru typů: název a značka, kopie (i jen pro vybrané kusy), výběr kusů a smazání.
import { nextMark, windowTypeInstanceIds, type WindowType } from '@bim-light/core';
import { selectedIds, selectIds } from '../../../session/groups.ts';
import type { Session } from '../../../session/session.ts';
import type { HeadProps } from '../shell/ShellHead.tsx';
import { WINDOWS_TAB } from '../type-kinds.ts';
import type { Patch } from './fields.ts';
import { windowGroups } from './type-rows.ts';

export function headOf(s: Session, t: WindowType, set: (p: Patch) => void): HeadProps {
  const all = windowTypeInstanceIds(s.model, t.id);
  const own = new Set(all);
  const picked = selectedIds(s).filter((id) => own.has(id));
  const open = (id: string | undefined) => {
    if (id) s.typeEditor = id;
    s.changed();
  };
  const copy = (openingIds: string[]) => {
    const r = s.run('windowType.duplicate', { typeId: t.id, ...(openingIds.length ? { openingIds } : {}) });
    if (r.ok) open(r.created[0]);
  };
  return {
    mark: t.mark,
    name: t.name,
    count: all.length,
    picked: picked.length,
    copyMark: nextMark(s.model, t.kind),
    onMark: (mark) => set({ mark }),
    onName: (name) => set({ name }),
    onDuplicate: () => copy([]),
    onDelete: () => remove(s, t),
    onPick: () => (selectIds(s, all), s.changed()),
    onCopy: (assign) => copy(assign ? picked : []),
  };
}

/** Smaže typ a otevře souseda v seznamu. */
function remove(s: Session, t: WindowType) {
  const ids = windowGroups(s.model).flatMap((g) => g.rows.map((r) => r.id));
  const at = ids.indexOf(t.id);
  if (!s.run('windowType.delete', { typeId: t.id }).ok) return;
  s.typeEditor = ids[at + 1] ?? ids[at - 1] ?? WINDOWS_TAB;
  s.changed();
}

/** Po Zpět / Znovu mohl otevřený typ zmizet: zůstat u oken a dveří. */
export function keepWindowType(s: Session) {
  if (s.typeEditor && s.typeEditor !== WINDOWS_TAB && !s.model.windowTypes[s.typeEditor])
    s.typeEditor = Object.keys(s.model.windowTypes)[0] ?? WINDOWS_TAB;
}
