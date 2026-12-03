// Info box pro vybranou stěnu, kterou nejde spočítat (revize 34-1, 10-3: chybí typ, nečíslo v souřadnicích –
// stav jen ze souboru s porušením). Panel vlastností by na ní spadl; tady je důvod a tlačítko Smazat.
import { wallDrawProblem, type Wall } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export function BrokenWalls({ s, walls }: { s: Session; walls: readonly Wall[] }) {
  if (!walls.length) return null;
  const remove = () => s.run('selection.delete', { wallIds: walls.map((w) => w.id) });
  return (
    <div class="section" data-testid="broken-walls">
      <strong>{walls.length > 1 ? 'Stěny nejdou nakreslit' : 'Stěnu nejde nakreslit'}</strong>
      <ul>
        {walls.map((w) => (
          <li key={w.id}>{wallDrawProblem(s.model, w)}</li>
        ))}
      </ul>
      <p class="hint">
        Prvek je v modelu, ale chybí mu data (porušení ze souboru). Smaž ho, nebo oprav soubor; ostatní
        porušení ukáže Kontrola › Zkontrolovat celý model.
      </p>
      <button data-testid="broken-walls-delete" onClick={remove}>
        Smazat
      </button>
    </div>
  );
}
