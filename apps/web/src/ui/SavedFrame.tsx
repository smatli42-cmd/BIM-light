// Uložený pohled v okně (pokyn uživatele 2026-12-31): světlý rámeček kolem pracovní plochy a štítek hned za popiskem
// okna. Je to vrstva rozhraní nad plátnem: kresbě nebere místo, nechytá myš a do PDF, na list ani do snímku nejde.
import type { Session } from '../session/session.ts';
import { leaveSavedView, type SavedWindow } from '../session/saved-window.ts';
import '../styles/saved-frame.css';

export const SavedFrame = ({ saved }: { saved: SavedWindow | null }) =>
  saved && <div class="saved-frame" data-testid="saved-frame" />;

/** Štítek uvnitř popisku okna, takže se s ním nikdy nepřekryje. */
export function SavedTag(p: { s: Session; index: number; saved: SavedWindow | null }) {
  const { s, index, saved } = p;
  if (!saved) return null;
  const { name, storeyId } = saved;
  const text = (
    <>
      <b>Uložený pohled „{name}“</b>
      <span class="saved-tag-more"> – zobrazení se mění jen tady</span>
    </>
  );
  const about = `Uložený pohled „${name}“ – zobrazení se mění jen tady`;
  if (!storeyId)
    return (
      <span class="saved-tag" data-testid="saved-tag" title={about}>
        {text}
      </span>
    );
  return (
    <button
      type="button"
      class="saved-tag"
      data-testid="saved-tag"
      title={`${about}. Klikněte pro návrat do pracovního okna ${s.model.storeys[storeyId]?.name ?? ''}.`}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={() => leaveSavedView(s, index, storeyId)}
    >
      {text}
    </button>
  );
}
