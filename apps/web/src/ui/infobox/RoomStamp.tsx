// Obsah razítka místnosti (základy 27, 31): které údaje razítko ukazuje a v jakém pořadí. Rychlá volba nad položkou
// kresby `room.stamp` – platí ve stylu pohledu, nebo jen v pohledu, když má razítko upravené místně.
import { ROOM_STAMP_FIELDS, ROOM_STAMP_LABELS, viewItemSpec } from '@bim-light/core';
import { localKeys, setLookItems } from '../../session/look-items.ts';
import type { Session } from '../../session/session.ts';
import { OrderedChecks } from '../kit/OrderedChecks.tsx';
import { Section } from './Section.tsx';
import { slovo } from '../../session/sada-okna.ts';

export function RoomStampSection({ s }: { s: Session }) {
  const style = s.model.display.styles[s.view.styleId];
  if (!style) return null;
  const on = viewItemSpec(s.model.display, s.view, 'room.stamp').options['fields']
    ?.value as readonly string[];
  const local = localKeys(s.view, ['room.stamp']).length > 0;
  return (
    <Section
      title={`Razítko místnosti – ${local ? 'jen tento pohled' : `${slovo('styl', 'sada')} ${style.name}`}`}
      info={slovo(
        'Co ukazují všechna razítka v pohledech s tímto stylem a v jakém pořadí. Přenáší se s nastavením zobrazení.',
        'Co ukazují všechna razítka v pohledech v této sadě a v jakém pořadí. Přenáší se s nastavením zobrazení.',
      )}
    >
      <OrderedChecks
        all={ROOM_STAMP_FIELDS}
        on={on}
        names={ROOM_STAMP_LABELS}
        testid="stamp"
        save={(fields) => setLookItems(s, s.view, { 'room.stamp': { options: { fields } } })}
      />
    </Section>
  );
}
