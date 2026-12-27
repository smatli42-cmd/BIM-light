// Doplňky obrázku, který přidává po jedné (pokyn uživatele 2026-12-27): bublina s nápovědou, počet s „−“ a umístění
// myší na přesné místo.
import { FN, type FnId } from './fn-texts.ts';
import { press, TARGETS, type Ctx } from './targets.ts';

export const plainName = (id: FnId) => FN[id].name.replace(/\u00ad/g, '');

/** Bublina ikony, která přidává nebo ubírá po jedné. */
export function stepTitle(id: FnId): string | undefined {
  const t = TARGETS[id];
  if (!t?.less) return undefined;
  const add = t.inside || id === 'zasuvky' || id === 'jenDv' ? 'klik přidá jednu a srovná je' : 'klik ji dá';
  return `${plainName(id)}: ${add}, Ctrl nebo Shift + klik jednu ubere`;
}

/** Počet u obrázku s „−“: ubere jednu bez klávesy. `at` rozliší panel (cm) a úzkou paletu (cm-pal). */
export function Less({ x, id, at = 'cm' }: { x: Ctx; id: FnId; at?: 'cm' | 'cm-pal' }) {
  const n = TARGETS[id]?.count?.(x) ?? 0;
  if (!n) return null;
  return (
    <button
      type="button"
      class="cp-b cm-mene"
      data-testid={`${at}-less-${id}`}
      aria-label={`${plainName(id)}: ubrat jednu, teď ${n}`}
      title="Ubrat jednu"
      onClick={() => press(x, id, true)}
    >
      <b>−</b>
      {n}
    </button>
  );
}

/** Nástroj s náhledem: další klik do kresby dá věc přesně na to místo. */
export function Place({ x, id, run }: { x: Ctx; id: FnId; run: (x: Ctx) => void }) {
  return (
    <button
      type="button"
      class="cp-b cm-misto"
      data-testid={`cm-place-${id}`}
      aria-label={`${plainName(id)}: umístit myší`}
      aria-pressed={TARGETS[id]?.on?.(x) ?? false}
      title="Umístit myší: další klik do kresby ji dá přesně na to místo"
      onClick={() => run(x)}
    >
      <svg class="cm-i" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M8 1.5v4M8 10.5v4M1.5 8h4M10.5 8h4M8 8h.01" />
      </svg>
    </button>
  );
}
