// Editor typů – Trámy a Zábradlí ve variantě A (docs/maketa-editor-typu-ostatni.md): popis druhu pro kostru okna
// (shell/KindShell.tsx) z typů projektu. Druh dodá seznam, pole, pohledy a sekce; hlava je společná.
import { useMemo } from 'preact/hooks';
import type { Session } from '../../../session/session.ts';
import type { KindEditor } from '../shell/kind.ts';
import { KindShell } from '../shell/KindShell.tsx';
import type { TypeSection } from '../shell/types.ts';
import type { MemberCtx, MemberKind } from './ctx.ts';
import { headOf } from './head.tsx';

export interface MemberEditor
  extends MemberKind, Pick<KindEditor, 'memory' | 'empty' | 'defs' | 'views' | 'help' | 'create' | 'onPart'> {
  readonly sections: (c: MemberCtx) => TypeSection[];
}

/** Po Zpět / Znovu mohl otevřený typ zmizet: zůstat u stejného druhu. */
export const keepMemberType = (kind: MemberKind) => (s: Session) => {
  const types = kind.types(s.model);
  if (s.typeEditor && !types[s.typeEditor]) s.typeEditor = Object.keys(types)[0] ?? kind.tab;
};

const editorOf = (kind: MemberEditor): KindEditor => ({
  ...kind,
  current: (s) => kind.types(s.model)[s.typeEditor ?? '']?.id ?? null,
  head: (s, id) => {
    const t = kind.types(s.model)[id];
    if (!t) throw new Error(`Typ ${id} neexistuje`);
    return headOf({ s, kind, t });
  },
  sections: (c) =>
    kind.sections({
      ...c,
      update: (patch) => c.s.run(`${kind.command}.update`, { typeId: c.id, ...patch }).ok,
    }),
});

export function MemberShell({ s, kind }: { s: Session; kind: MemberEditor }) {
  const editor = useMemo(() => editorOf(kind), [kind]);
  return <KindShell s={s} kind={editor} />;
}
