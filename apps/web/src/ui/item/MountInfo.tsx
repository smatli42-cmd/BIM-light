// Uložení předmětu v info boxu (navrh-jednotny-predmet J1, přepínač predmet): na čem kus leží a tlačítko
// Uvolnit – příkaz item.update { mount: { kind: 'free' } }, stejně jako AI.
import { faceOf, mountHostName, type Item } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';

export function MountSection({ s, it }: { s: Session; it: Item }) {
  const face = faceOf(it);
  if (!flag('predmet') || !face) return null;
  const side = face.side === 'top' ? 'na ploše' : 'pod plochou';
  return (
    <Section
      title="Uložení"
      info="Kus jde s hostitelem (posun, otočení, změna výšky). Výšku dává plocha; po uvolnění stojí volně."
    >
      <div class="muted" data-testid="item-mount">
        {side}: {mountHostName(s.model, face.host)}
      </div>
      <button
        data-testid="item-mount-free"
        title="Předmět zůstane stát na místě, ale přestane jít s hostitelem"
        onClick={() => s.run('item.update', { itemId: it.id, mount: { kind: 'free' } })}
      >
        Uvolnit
      </button>
    </Section>
  );
}
