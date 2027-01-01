// Tlačítko ⋯ na konci řádku stromu výkresů; pravé tlačítko myši na řádku je zkratka k téže nabídce.
import { Icon } from '../icons/Icon.tsx';

export function RowMore(p: { testid: string; name: string; onOpen: (anchor: HTMLElement) => void }) {
  return (
    <button
      class="cl-more"
      data-testid={p.testid}
      aria-label={`Nabídka: ${p.name}`}
      aria-haspopup="menu"
      title="Další volby"
      onClick={(e) => p.onOpen(e.currentTarget)}
    >
      <Icon name="more" size={16} />
    </button>
  );
}

/** Pravé tlačítko na řádku: nabídka se otevře u jeho ⋯. */
export const onRight = (open: (anchor: HTMLElement) => void) => (e: MouseEvent) => {
  e.preventDefault();
  const row = e.currentTarget as HTMLElement;
  open((row.nextElementSibling as HTMLElement | null) ?? row);
};
