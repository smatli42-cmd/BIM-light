// Hláška nahoře, když adresa ?flags= zapnula přepínače funkcí (docs/postup-ci-prepinace.md): uživatel při
// schvalování vidí, že se dívá na verzi se zapnutou novou funkcí, a pozná překlep v adrese.
import { useState } from 'preact/hooks';
import { FLAGS, flag, flagsFromPage } from '../../flags.ts';

export function FlagsBanner() {
  const [open, setOpen] = useState(true);
  const { on, unknown } = flagsFromPage();
  if (!open || (on.size === 0 && unknown.length === 0)) return null;
  const described = FLAGS.filter((f) => on.has(f.name)).map((f) => `${f.name} (${f.description})`);
  return (
    <div class="flags-banner" role="status" data-testid="flags-banner">
      <span>
        {described.length > 0 && `Zapnuté přepínače funkcí: ${described.join(', ')}.`}
        {unknown.length > 0 && ` Neznámý přepínač: ${unknown.join(', ')} (adresa ?flags=).`}
        {flag('ukazka-prepinace') && ' Ukázkový přepínač funguje.'}
      </span>
      <button data-testid="flags-close" onClick={() => setOpen(false)}>
        Zavřít
      </button>
    </div>
  );
}
