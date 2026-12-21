// Pracovní deska v projektu se zapnutým sestava-seskupit (S3, pokyn uživatele 2026-12-21: veškerá práce
// s nábytkem v editoru): info box jen se souhrnem a nahoře Upravit v editoru – otevře editor sestavy s vybranou
// deskou. Deska skříněk mimo sestavu: Seskupit a upravit v editoru (assembly.create ze skříněk pod deskou,
// Rozhodl Code S3-2). Úpravy desky v jádře zůstávají (AI je volá dál), jen tlačítka jsou v editoru.
import {
  assemblyOfMember,
  worktopGeometry,
  worktopsOfAssembly,
  type Id,
  type Worktop,
} from '@bim-light/core';
import { assemblyFlag } from '../../session/assembly-group.ts';
import { openAssemblyEditor, setAssemblyPick } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';
import * as sum from './worktop-summary.ts';

/** Sestava, které deska patří (všechny skříňky v ní); jinak null. */
function ownerOf(s: Session, w: Worktop) {
  const a = assemblyOfMember(s.model, w.cabinetIds[0] ?? '');
  return a && worktopsOfAssembly(s.model, a).some((x) => x.id === w.id) ? a : null;
}

/** Otevře editor sestavy s vybranou deskou; deska mimo sestavu nejdřív sestavu ze svých skříněk založí. */
export function editWorktop(s: Session, id: Id) {
  const w = s.model.worktops[id];
  if (!w) return;
  let a = ownerOf(s, w);
  if (!a && !w.cabinetIds.length) return s.toast('Deska nemá skříňky – sestavu z ní nejde založit.', 'bad');
  if (!a) {
    // chyba assembly.create (skříňky ve dvou sestavách) se ukáže sama hláškou příkazu
    const r = s.run('assembly.create', { memberIds: w.cabinetIds });
    const aid = r.ok ? r.created[0] : undefined;
    a = (aid && s.model.furnitureAssemblies[aid]) || null;
  }
  if (!a) return;
  openAssemblyEditor(s, a.id);
  setAssemblyPick(s, a.id, id);
}

export const worktopInEditor = () => assemblyFlag();

export function WorktopEditLink({ s, w }: { s: Session; w: Worktop }) {
  const a = ownerOf(s, w);
  const n = worktopGeometry(s.model, w)?.pieces.length ?? 1;
  return (
    <div data-testid="worktop-project">
      <button
        class="primary"
        data-testid="worktop-editor-open"
        title={
          a
            ? `Editor sestavy ${a.mark} s vybranou deskou (rozměr, spoje, výřezy, materiál)`
            : 'Skříňky pod deskou se seskupí do sestavy a otevře se její editor s vybranou deskou'
        }
        onClick={() => editWorktop(s, w.id)}
      >
        {a ? 'Upravit v editoru' : 'Seskupit a upravit v editoru'}
      </button>
      <h4>Pracovní deska {w.mark}</h4>
      <p class="hint" data-testid="worktop-project-summary">
        {[
          a ? `sestava ${a.mark}` : 'mimo sestavu',
          sum.sizeSummary(w),
          sum.junctionSummary(s.model, w, n),
          `výřezy ${sum.cutoutSummary(w)}`,
          sum.materialSummary(s.model, w),
        ].join(' · ')}
      </p>
    </div>
  );
}
