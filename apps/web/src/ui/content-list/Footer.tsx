// Patička seznamu Obsahu (navrh-obsah 2.4, maketa paticka()): kde je otevřený pohled. Klik ho v seznamu ukáže –
// zruší hledání, rozbalí jeho skupinu a posune na něj. Při výběru víc řádků je místo ní BulkFooter.tsx.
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
