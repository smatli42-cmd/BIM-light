// Druh typu v kostře okna: spojí popis druhu (kind.ts) s kostrou – rozepsané hodnoty, hranice Zpět, náhled z modelu
// se zkušební hodnotou. Používají ho trámy, zábradlí, povrchy, úpravy povrchů, materiály a popisky.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { openUndoScope } from '../../../session/history.ts';
import type { Session } from '../../../session/session.ts';
import { useDrafts } from '../../field-picture/FieldScope.tsx';
import { draftedModel } from '../layer-types/fields.ts';
import { dimFieldOf, type KindCtx, type KindEditor } from './kind.ts';
import { TypeShell } from './TypeShell.tsx';

export function KindShell({ s, kind }: { s: Session; kind: KindEditor }) {
  // Zpět v okně nevrátí nic staršího než jeho otevření (společná hranice se všemi druhy typů).
  useEffect(() => {
    openUndoScope(s, 'type-editor', () => s.typeEditor !== null);
  }, [s]);
  const [drafts, setDraft] = useDrafts();
  const [dim, setDim] = useState<{ id: string; v: number } | null>(null);
  const m = s.model;
  const current = kind.current(s);
  const id = current ?? '';
  const groups = useMemo(() => kind.groups(m), [m, kind]);
  const defs = useMemo(() => (current === null ? [] : kind.defs(m, id)), [m, kind, id]);
  const shown = useMemo(() => draftedModel(s, defs, drafts), [m, defs, drafts]);
  // Stejný předmět = stejný obrázek; najetí na pole ho nepřekreslí.
  const subject = useMemo(() => ({ shown, id }), [shown, id]);
  const typed = (field: string) => (dim?.id === field ? dim.v : undefined);
  const ctx: KindCtx = { s, m, id, defs, typed };
  const on = current !== null;
  return (
    <TypeShell
      groups={groups}
      current={current}
      onOpen={(next) => ((s.typeEditor = next), s.changed())}
      create={(close) => kind.create(s, close)}
      find={kind.find}
      findIn={kind.findIn && ((row) => kind.findIn?.(m, row) ?? '')}
      head={on ? kind.head(s, id) : null}
      subject={subject}
      views={on ? kind.views(shown, id, s) : []}
      sided={[]}
      help={on ? kind.help(shown, id) : {}}
      field={(d) => dimFieldOf(s, defs, d)}
      onDraft={setDraft}
      onDim={(field, v) => setDim(v === null ? null : { id: field, v })}
      sections={on ? kind.sections(ctx) : []}
      onPart={(d) => kind.onPart?.(s, id, d)}
      memory={kind.memory}
      empty={kind.empty}
      aside={on ? kind.aside?.(s, id) : undefined}
    />
  );
}
