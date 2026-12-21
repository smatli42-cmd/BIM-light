// Pracovní desky v panelu editoru sestavy (S3, ?flags=sestava-seskupit; pokyn uživatele 2026-12-21: veškerá
// práce s nábytkem v editoru): seznam desek sestavy s ×, tlačítko Pracovní deska (vybrané skříňky, bez výběru
// spodní řada – worktop.create jako v projektu) a detail vybrané desky = menu desky z menu-skupiny.
import {
  worktopCabinetsFor,
  worktopsOfAssembly,
  type FurnitureAssembly,
  type Worktop,
} from '@bim-light/core';
import { flag } from '../../flags.ts';
import { assemblyPicks, setAssemblyPick } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';
import { WorktopMenu } from '../worktop/WorktopMenu.tsx';

/** Nová deska nad vybranými skříňkami (bez výběru nad spodní řadou) a její výběr v editoru. */
export function createAssemblyWorktop(s: Session, a: FurnitureAssembly) {
  const cabinetIds = worktopCabinetsFor(s.model, a, assemblyPicks(a.id));
  if (!cabinetIds.length) return;
  const r = s.run('worktop.create', { cabinetIds });
  const id = r.ok ? r.created[0] : undefined;
  if (id) setAssemblyPick(s, a.id, id);
}

/** Řádky desek a tlačítko Pracovní deska (uvnitř skupiny panelu). */
export function AssemblyWorktopRows({ s, a }: { s: Session; a: FurnitureAssembly }) {
  const list = worktopsOfAssembly(s.model, a);
  const picks = assemblyPicks(a.id);
  return (
    <>
      <ul class="ib-list">
        {list.map((w) => (
          <li key={w.id} class={`ib-row asm-row${picks.includes(w.id) ? ' active' : ''}`}>
            <button data-testid={`asm-worktop-${w.mark}`} onClick={() => setAssemblyPick(s, a.id, w.id)}>
              <b>{w.mark}</b> {w.name}
            </button>
            <button
              class="ib-x"
              data-testid={`asm-worktop-x-${w.mark}`}
              title="Smazat pracovní desku (skříňky zůstanou)"
              onClick={() => s.run('worktop.delete', { worktopIds: [w.id] })}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <div class="ib-buttons">
        <button
          data-testid="asm-worktop-create"
          title="Pracovní deska přes vybrané skříňky (Ctrl + klik přidá kus k výběru); bez výběru přes spodní řadu"
          onClick={() => createAssemblyWorktop(s, a)}
        >
          + Pracovní deska
        </button>
      </div>
    </>
  );
}

export const worktopsShown = () => flag('sestava-seskupit');

/** Detail vybrané desky: menu desky (pět sekcí) a smazání. */
export function AssemblyWorktopDetail({ s, a, w }: { s: Session; a: FurnitureAssembly; w: Worktop }) {
  return (
    <div class="asm-det" data-testid="asm-detail-worktop">
      <WorktopMenu s={s} w={w} />
      <button
        class="btn btn-sm"
        data-testid="asm-worktop-delete"
        onClick={() => {
          setAssemblyPick(s, a.id, null);
          s.run('worktop.delete', { worktopIds: [w.id] });
        }}
      >
        Smazat desku
      </button>
    </div>
  );
}
