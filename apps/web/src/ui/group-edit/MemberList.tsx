// Seznam Prvky skupiny v info boxu (maketa menu skupiny A1): řádek = ikona druhu, popisek, údaj, šipka.
// Klik vybere prvek sám (jako Tab+klik); řádek sestavy vybere sestavu, dvojklik otevře její editor (S2). Mimo režim úprav 4 řádky + „další N“, v režimu celý seznam.
import { elementsWord } from '../content-list/types.ts';
import { memberRows, type Id, type MemberRow } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { groupUi, selectIds } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { Glyph } from './glyphs.tsx';
import { backToGroup, groupName, innerGroup } from '../../session/group-inner.ts';
import { backToAssembly, innerAssembly, selectAssembly } from '../../session/assembly-group.ts';
import { openAssemblyEditor } from '../../session/assembly-editor.ts';

const SHORT = 4;

/** Klik na řádek vybere prvek sám; řádek sestavy (S2) vybere celou sestavu. */
function pickRow(s: Session, r: MemberRow) {
  const a = r.kind === 'furnitureAssembly' ? s.model.furnitureAssemblies[r.id] : undefined;
  if (a) return selectAssembly(s, a);
  selectIds(s, [r.id]);
  s.changed();
}

export function MemberList({ s, groupId }: { s: Session; groupId: Id }) {
  return <RowList s={s} rows={memberRows(s.model, groupId)} title="Prvky skupiny" full={!!groupUi(s).edit} />;
}

/** Seznam členů skupiny nebo sestavy (navrh-skupina-sestava 3.4 – stejná součástka). */
export function RowList(p: { s: Session; rows: readonly MemberRow[]; title: string; full?: boolean }) {
  const { s, rows } = p;
  const [all, setAll] = useState(false);
  const full = all || !!p.full;
  const shown = full ? rows : rows.slice(0, SHORT);
  return (
    <div class="mlist" data-testid="group-members">
      <p class="mr-head">
        <b>{p.title}</b> <small>{elementsWord(rows.length)}</small>
      </p>
      {shown.map((r) => (
        <button
          key={r.id}
          type="button"
          class="mr"
          data-testid="group-member"
          onClick={() => pickRow(s, r)}
          onDblClick={() => r.kind === 'furnitureAssembly' && openAssemblyEditor(s, r.id)}
        >
          <i class={`mr-ic mr-${r.kind}`} />
          <b>{r.label}</b>
          <small>{r.detail}</small>
          <Glyph name="chevron" size={12} />
        </button>
      ))}
      {!full && rows.length > SHORT && (
        <button
          type="button"
          class="mr mr-more"
          data-testid="group-members-more"
          onClick={() => setAll(true)}
        >
          <span />
          <b>další {rows.length - SHORT}</b>
        </button>
      )}
    </div>
  );
}

/** Řádek „‹ Skupina <název>“ nad vlastnostmi prvku vybraného uvnitř skupiny. */
export function BackToGroup({ s }: { s: Session }) {
  // Kus sestavy ve skupině: nejdřív zpět na sestavu (S2, Rozhodl Code 5), celá sestava pak na skupinu.
  const a = innerAssembly(s);
  const g = a ? null : innerGroup(s);
  if (a)
    return (
      <button type="button" class="cr-back" data-testid="assembly-back" onClick={() => backToAssembly(s)}>
        <Glyph name="back" size={16} />
        Nábytková sestava {a.mark} {a.name}
      </button>
    );
  if (!g) return null;
  return (
    <button type="button" class="cr-back" data-testid="group-back" onClick={() => backToGroup(s)}>
      <Glyph name="back" size={16} />
      Skupina {groupName(s, g)}
    </button>
  );
}

/** Info box v režimu úprav bez výběru: hlavička, celý seznam a nápověda (maketa A1, Rozhodl Fable). */
export function EditModeInfo({ s }: { s: Session }) {
  const e = groupUi(s).edit;
  if (!e) return null;
  return (
    <div data-testid="group-edit-info">
      <div class="so">
        <MemberList s={s} groupId={e.groupId} />
        <p class="mr-hint">Šedé prvky ve výkresu do skupiny nepatří. Vyber je a dej Přidat.</p>
      </div>
    </div>
  );
}

/** Nadpis info boxu v režimu úprav bez výběru: název skupiny a „úprava skupiny · N prvků“. */
export function editHeading(s: Session): { title: string; sub: string } | null {
  const e = groupUi(s).edit;
  if (!e || !s.selection.empty || s.tool.id !== 'select') return null;
  return {
    title: groupName(s, e.groupId),
    sub: `úprava skupiny · ${elementsWord(memberRows(s.model, e.groupId).length)}`,
  };
}
