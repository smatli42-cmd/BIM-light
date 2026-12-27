// Pracovní desky v panelu editoru sestavy (S3, ?flags=sestava-seskupit; pokyn uživatele 2026-12-21: veškerá
// práce s nábytkem v editoru): seznam desek sestavy s ×, tlačítko Pracovní deska (vybrané skříňky, bez výběru
// spodní řada – worktop.create jako v projektu) a detail vybrané desky = menu desky z menu-skupiny. Deska jde přes
// souvislou řadu: je-li mezi vybranými nevybraná skříňka, desku nezaloží a hláška řekne, kterou doplnit.
import { memberMarks, worktopCabinetsFor, worktopSkipped, type FurnitureAssembly } from '@bim-light/core';
import { assemblyPicks, setAssemblyPick } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';

/** Označení kusů do hlášky; stejné kusy mají stejné označení, proto jednou s počtem („A04.1 (2×), A04.2“). */
export function countedMarks(marks: readonly string[]): string {
  const count = (x: string) => marks.filter((y) => y === x).length;
  return [...new Set(marks)].map((x) => (count(x) > 1 ? `${x} (${count(x)}×)` : x)).join(', ');
}

/** Nová deska nad vybranými skříňkami (bez výběru nad spodní řadou) a její výběr v editoru. */
export function createAssemblyWorktop(s: Session, a: FurnitureAssembly) {
  const cabinetIds = worktopCabinetsFor(s.model, a, assemblyPicks(a.id));
  if (!cabinetIds.length) return;
  const gap = worktopSkipped(s.model, a, cabinetIds);
  if (gap.length) {
    const marks = memberMarks(s.model, a);
    const names = countedMarks(gap.map((c) => marks.get(c.id) ?? c.id));
    const one = gap.length === 1;
    const text = `Deska jde přes souvislou řadu – mezi vybranými ${one ? 'je nevybraná skříňka' : 'jsou nevybrané skříňky'} ${names}. Vyberte ${one ? 'ji' : 'je'} také (Ctrl + klik), nebo jen sousední skříňky.`;
    return void s.toast(text, 'bad');
  }
  const r = s.run('worktop.create', { cabinetIds });
  const id = r.ok ? r.created[0] : undefined;
  if (id) setAssemblyPick(s, a.id, id);
}
