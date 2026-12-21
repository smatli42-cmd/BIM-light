// Pracovní deska v projektu se zapnutým sestava-seskupit (S3, pokyn uživatele 2026-12-21: veškerá práce
// s nábytkem v editoru): info box jen se souhrnem a nahoře Upravit v editoru – otevře editor sestavy s vybranou
// deskou. Deska skříněk mimo sestavu: Seskupit a upravit v editoru (assembly.create ze skříněk pod deskou,
// Rozhodl Code S3-2); skříňky ve dvou sestavách: Sloučit sestavy A05 + A06 a upravit v editoru (S2, Rozhodl
// Code 5 – assembly.create je sloučí). Úpravy desky v jádře zůstávají (AI je volá dál), jen tlačítka jsou v editoru.
import {
  assemblyOfMember,
  worktopGeometry,
  wholeKind,
  worktopsOfAssembly,
  type Id,
  type Model,
  type Worktop,
} from '@bim-light/core';
import { openAssemblyEditor, setAssemblyPick } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';
import * as sum from './worktop-summary.ts';

/** Sestava, které deska patří (všechny skříňky v ní); jinak null. */
function ownerOf(s: Session, w: Worktop) {
  const a = assemblyOfMember(s.model, w.cabinetIds[0] ?? '');
  return a && worktopsOfAssembly(s.model, a).some((x) => x.id === w.id) ? a : null;
}

/** Popisek tlačítka desky mimo vlastní sestavu: založit, sloučit, nebo přidat kusy do sestavy. */
export function joinLabel(m: Model, w: Worktop): string {
  const k = wholeKind(m, w.cabinetIds);
  const marks = (k.assemblyIds ?? []).map((id) => m.furnitureAssemblies[id]?.mark ?? '');
  if (k.kind === 'assembly' && marks.length > 1)
    return `Sloučit sestavy ${marks.join(' + ')} a upravit v editoru`;
  if (k.kind === 'assembly' && marks.length === 1) return `Přidat do sestavy ${marks[0]} a upravit v editoru`;
  return 'Seskupit a upravit v editoru';
}

/** Otevře editor sestavy s vybranou deskou; deska mimo sestavu nejdřív sestavu ze svých skříněk založí. */
export function editWorktop(s: Session, id: Id) {
  const w = s.model.worktops[id];
  if (!w) return;
  let a = ownerOf(s, w);
  if (!a && !w.cabinetIds.length) return s.toast('Deska nemá skříňky – sestavu z ní nejde založit.', 'bad');
  if (!a) {
    // skříňky ve dvou sestavách se sloučí; chyba assembly.create (různé skupiny) se ukáže hláškou příkazu
    const r = s.run('assembly.create', { memberIds: w.cabinetIds });
    const aid = r.ok ? r.created[0] : undefined;
    a = (aid && s.model.furnitureAssemblies[aid]) || null;
  }
  if (!a) return;
  openAssemblyEditor(s, a.id);
  setAssemblyPick(s, a.id, id);
}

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
        {a ? 'Upravit v editoru' : joinLabel(s.model, w)}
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
