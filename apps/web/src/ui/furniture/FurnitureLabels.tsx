// Popisky nábytku v rozhraní (I1c, připomínka uživatele 2026-12-14; jen se ?flags=i1c): „Přidat popisku“
// vybraným kusům, „Popsat nábytek“ v místnosti a „Popsat všechen nábytek“ podlaží (Revit Tag All Not
// Tagged). Logika je v jádře (furnitureLabel.add / addAll – stejně jako AI); tady tlačítka a hláška.
import { furnitureFactsOf, labeledFurniture, type Id } from '@bim-light/core';
import { flag } from '../../flags.ts';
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

/** Vybrané skříně a předměty: Přidat popisku (každému kusu bez popisky jednu). */
export function SelectedFurnitureLabels({ s }: { s: Session }) {
  if (!flag('i1c')) return null;
  const ids = [...s.selection.of('cabinetIds'), ...s.selection.of('itemIds')].filter(
    (id) => !!furnitureFactsOf(s.model, id),
  );
  if (!ids.length) return null;
  const done = labeledFurniture(s.model);
  const free = ids.filter((id) => !done.has(id));
  return (
    <Section
      title="Popiska nábytku"
      info="Popiska vedle kusu s jeho označením; kus s popiskou další nedostane."
    >
      <button
        data-testid="furniture-label-add"
        disabled={!free.length}
        onClick={() => runFurnitureLabels(s, 'furnitureLabel.add', { elementIds: free })}
      >
        Přidat popisku{ids.length > 1 ? ` (${free.length})` : ''}
      </button>
      {!free.length && <div class="muted">Popisku už má.</div>}
    </Section>
  );
}

/** Info box místnosti: Popsat nábytek v místnosti. */
export function RoomFurnitureLabels({ s, roomId, storeyId }: { s: Session; roomId: Id; storeyId: Id }) {
  if (!flag('i1c')) return null;
  return (
    <button
      data-testid="room-furniture-labels"
      title="Popiska s označením každému kusu nábytku v místnosti, který ji ještě nemá"
      onClick={() => runFurnitureLabels(s, 'furnitureLabel.addAll', { storeyId, roomId })}
    >
      Popsat nábytek
    </button>
  );
}

/** Podlaží (info box bez výběru, okno Nastavení podlaží): Popsat všechen nábytek. */
export function StoreyFurnitureLabels({ s, storeyId }: { s: Session; storeyId: Id }) {
  if (!flag('i1c')) return null;
  return (
    <button
      data-testid="storey-furniture-labels"
      title="Popiska s označením každému kusu nábytku podlaží, který ji ještě nemá"
      onClick={() => runFurnitureLabels(s, 'furnitureLabel.addAll', { storeyId })}
    >
      Popsat všechen nábytek
    </button>
  );
}
