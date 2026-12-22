// Editor typů – Trámy a Zábradlí ve variantě A (docs/maketa-editor-typu-ostatni.md, přepínač ?flags=editor-typu-tramy):
// data pro kostru okna (shell/) z typů projektu. Druh dodá seznam, pole, pohledy a sekce; hlava, rozepsané hodnoty
// a hranice Zpět jsou společné.
import type { Model } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { openUndoScope } from '../../../session/history.ts';
import type { Session } from '../../../session/session.ts';
import { windowUi } from '../../../session/window-state.ts';
import type { FieldHint } from '../../field-picture/active-field.ts';
import { useDrafts } from '../../field-picture/FieldScope.tsx';
import type { PanelStore } from '../../field-picture/panel-memory.ts';
import { draftedModel } from '../layer-types/fields.ts';
import { TypeShell } from '../shell/TypeShell.tsx';
import type { TypeSection, TypeView } from '../shell/types.ts';
import { dimFieldOf, type FieldDef, type MemberCtx, type MemberKind } from './ctx.ts';
import { headOf } from './head.tsx';

export interface MemberEditor extends MemberKind {
  readonly memory: PanelStore;
  readonly empty: string;
  readonly defs: (m: Model, id: string) => FieldDef[];
  /** Pohledy typu v modelu `m` (s rozepsanou hodnotou). */
  readonly views: (m: Model, id: string) => TypeView[];
  readonly help: (m: Model, id: string) => Readonly<Record<string, FieldHint>>;
  readonly sections: (c: MemberCtx) => TypeSection[];
  readonly create: (s: Session, close: () => void) => ComponentChildren;
}

/** Po Zpět / Znovu mohl otevřený typ zmizet: zůstat u stejného druhu. */
export const keepMemberType = (kind: MemberKind) => (s: Session) => {
  const types = kind.types(s.model);
  if (s.typeEditor && !types[s.typeEditor]) s.typeEditor = Object.keys(types)[0] ?? kind.tab;
};

export function MemberShell({ s, kind }: { s: Session; kind: MemberEditor }) {
  // Zpět v okně nevrátí nic staršího než jeho otevření (společná hranice se všemi druhy typů).
  useEffect(() => {
    openUndoScope(s, 'type-editor', () => s.typeEditor !== null || !!windowUi(s).editor?.back);
  }, [s]);
  const [drafts, setDraft] = useDrafts();
  const [dim, setDim] = useState<{ id: string; v: number } | null>(null);
  const m = s.model;
  const t = kind.types(m)[s.typeEditor ?? ''];
  const id = t?.id ?? '';
  const groups = useMemo(() => kind.groups(m), [m, kind]);
  const defs = useMemo(() => (t ? kind.defs(m, id) : []), [m, kind, id]);
  const shown = useMemo(() => draftedModel(s, defs, drafts), [m, defs, drafts]);
  // Stejný předmět = stejný obrázek; najetí na pole ho nepřekreslí.
  const subject = useMemo(() => ({ shown, id }), [shown, id]);
  const ctx: MemberCtx = {
    ...{ s, m, id, defs },
    typed: (field) => (dim?.id === field ? dim.v : undefined),
    update: (patch) => s.run(`${kind.command}.update`, { typeId: id, ...patch }).ok,
  };
  return (
    <TypeShell
      groups={groups}
      current={t?.id ?? null}
      onOpen={(next) => ((s.typeEditor = next), s.changed())}
      create={(close) => kind.create(s, close)}
      head={t ? headOf({ s, kind, t }) : null}
      subject={subject}
      views={t ? kind.views(shown, id) : []}
      sided={[]}
      help={t ? kind.help(shown, id) : {}}
      field={(d) => dimFieldOf(s, defs, d)}
      onDraft={setDraft}
      onDim={(field, v) => setDim(v === null ? null : { id: field, v })}
      sections={t ? kind.sections(ctx) : []}
      memory={kind.memory}
      empty={kind.empty}
    />
  );
}
