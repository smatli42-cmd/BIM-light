// Patička seznamu Obsahu (navrh-obsah 2.4, maketa paticka()): kde je otevřený pohled. Klik ho v seznamu ukáže –
// zruší hledání, rozbalí jeho skupinu a posune na něj. Při výběru víc řádků místo ní hromadné úpravy.
import type { Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openSavedView } from '../../session/view-actions.ts';
import { ViewBulk } from '../content/ViewBulk.tsx';
import { Icon } from '../icons/Icon.tsx';

export function OpenFooter({ name, onShow }: { name: string; onShow: () => void }) {
  return (
    <button class="cl-foot" data-testid="cl-footer" title="Ukázat otevřený pohled v seznamu" onClick={onShow}>
      <Icon name="locate" size={16} />
      <span>
        Otevřeno: <b>{name}</b>
      </span>
    </button>
  );
}

export function PickFooter({ s, ids, onEnd }: { s: Session; ids: readonly Id[]; onEnd: () => void }) {
  return (
    <div class="cl-bulk">
      <span class="cl-bulk-count">
        {ids.length ? `Vybráno ${ids.length}` : 'Klikněte na řádky, které chcete vybrat.'}
      </span>
      <button
        class="cl-more"
        data-testid="cl-pick-end"
        aria-label="Zrušit výběr"
        title="Zrušit výběr"
        onClick={onEnd}
      >
        <Icon name="close" size={16} />
      </button>
      {ids.length > 0 && <ViewBulk s={s} ids={ids} from={openSavedView(s)} />}
    </div>
  );
}
