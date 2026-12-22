// Popisky nábytku v rozhraní (I1c, připomínka uživatele 2026-12-14): „Přidat popisku“
// vybraným kusům, „Popsat nábytek“ v místnosti, „Popsat všechen nábytek“ podlaží a „Přečíslovat nábytek“ (Revit Tag All Not
// Tagged). Logika je v jádře (furnitureLabel.add / addAll – stejně jako AI); tady tlačítka a hláška.
import { furnitureFactsOf, furnitureMarks, labeledFurniture, type Id } from '@bim-light/core';
import { activeSectionId } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';

/** „Přidána 1 popiska“, „Přidány 3 popisky“, „Přidáno 5 popisek“. */
export function addedLabelsText(n: number): string {
  if (n === 1) return 'Přidána 1 popiska';
  if (n >= 2 && n <= 4) return `Přidány ${n} popisky`;
  return `Přidáno ${n} popisek`;
}

/** Spustí příkaz a ohlásí počet nových popisek ve stavovém řádku. */
export function runFurnitureLabels(s: Session, name: string, params: unknown) {
  const r = s.run(name, params);
  if (!r.ok) return;
  const n = r.created.length;
  s.toast(n ? addedLabelsText(n) : 'Všechny kusy už popisku mají');
}

/** Přečíslovat nábytek celého projektu za sebou podle polohy (furniture.renumberMarks). */
export function runRenumberFurniture(s: Session) {
  const before = furnitureMarks(s.model);
  if (!s.run('furniture.renumberMarks', {}).ok) return;
  const changed = [...furnitureMarks(s.model)].some(([id, mark]) => before.get(id) !== mark);
  s.toast(changed ? 'Nábytek je přečíslovaný za sebou' : 'Nábytek už za sebou očíslovaný je');
}

export const LABEL_ALL_TITLE =
  'Kusy bez popisky očísluje za sebou podle polohy (A01, A02…) a dá jim popisku; popsané kusy a ručně zapsaná označení se nemění';
export const RENUMBER_TITLE =
  'Přečísluje nábytek celého projektu za sebou: podlaží, místnosti podle čísla, řady zleva doprava. Ručně zapsaná označení zůstanou, popisky se přepíšou';

/** Výkres, do kterého popisky patří: otevřený řez / pohled, jinak půdorys. */
const target = (s: Session) => {
  const sectionId = activeSectionId(s);
  return sectionId ? { sectionId } : {};
};

/** Vybrané skříně a předměty: Přidat popisku (každému kusu bez popisky na tomto výkrese jednu). */
export function SelectedFurnitureLabels({ s }: { s: Session }) {
  const ids = [...s.selection.of('cabinetIds'), ...s.selection.of('itemIds')].filter(
    (id) => !!furnitureFactsOf(s.model, id),
  );
  if (!ids.length) return null;
  const to = target(s);
  const done = labeledFurniture(
    s.model,
    to.sectionId ? { kind: 'section', sectionId: to.sectionId } : undefined,
  );
  const free = ids.filter((id) => !done.has(id));
  return (
    <Section
      title="Popiska nábytku"
      info="Kolečko s označením na středu kusu. Odtažené mimo kus dostane odkazovou čáru (vypne se ve vlastnostech popisky). Kus s popiskou další nedostane."
    >
      <button
        data-testid="furniture-label-add"
        disabled={!free.length}
        onClick={() => runFurnitureLabels(s, 'furnitureLabel.add', { elementIds: free, ...to })}
      >
        Přidat popisku{ids.length > 1 ? ` (${free.length})` : ''}
      </button>
      {!free.length && <div class="muted">Popisku už má.</div>}
    </Section>
  );
}

/** Info box místnosti: Popsat nábytek v místnosti. */
export function RoomFurnitureLabels({ s, roomId, storeyId }: { s: Session; roomId: Id; storeyId: Id }) {
  return (
    <button
      data-testid="room-furniture-labels"
      title={LABEL_ALL_TITLE}
      onClick={() => runFurnitureLabels(s, 'furnitureLabel.addAll', { storeyId, roomId })}
    >
      Popsat nábytek
    </button>
  );
}

/** Podlaží (info box bez výběru, okno Nastavení podlaží): Popsat všechen nábytek. */
export function StoreyFurnitureLabels({ s, storeyId }: { s: Session; storeyId: Id }) {
  return (
    <>
      <button
        data-testid="storey-furniture-labels"
        title={LABEL_ALL_TITLE}
        onClick={() => runFurnitureLabels(s, 'furnitureLabel.addAll', { storeyId })}
      >
        Popsat všechen nábytek
      </button>
      <button data-testid="furniture-renumber" title={RENUMBER_TITLE} onClick={() => runRenumberFurniture(s)}>
        Přečíslovat nábytek
      </button>
    </>
  );
}
