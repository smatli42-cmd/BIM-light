// Smazání typu nebo funkce, kterou něco používá: první klik řekne, co se stane s prvky, druhý smaže. Nepoužívaná
// položka se smaže hned (vrátí ji Zpět, příručka vzhledu 8).
import { useState } from 'preact/hooks';
import { Button } from './Button.tsx';
import { IconButton } from '../icons/Icon.tsx';

export function DeleteUsed(p: {
  /** Co se maže, do bubliny: „typ V1“. */
  what: string;
  /** Co se stane s prvky, které položku používají; null = nikdo ji nepoužívá. */
  note: string | null;
  testid: string;
  onDelete: () => void;
}) {
  const [ask, setAsk] = useState(false);
  if (!ask || !p.note)
    return (
      <IconButton
        icon="trash"
        label={`Smazat ${p.what}`}
        testid={p.testid}
        onClick={() => (p.note ? setAsk(true) : p.onDelete())}
      />
    );
  return (
    <div class="del-ask" role="alert">
      <span data-testid={`${p.testid}-note`}>{p.note}</span>
      <Button small kind="danger" testid={`${p.testid}-ok`} onClick={() => (setAsk(false), p.onDelete())}>
        Smazat
      </Button>
      <Button small testid={`${p.testid}-keep`} onClick={() => setAsk(false)}>
        Nechat
      </Button>
    </div>
  );
}
