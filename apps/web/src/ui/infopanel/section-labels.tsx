// Popisky oken, dveří a stěn v řezu a pohledu (docs/navrh-editor-popisek.md, etapa P5): zapnout je v tomto výkrese
// (položky kresby pohledu, display.setItems) a vrátit posunuté na výchozí místo (label.move).
import { itemVisibleInView, type Id } from '@bim-light/core';
import { setLocalItems } from '../../session/local-items.ts';
import type { Session } from '../../session/session.ts';
import { Chip, Chips, Link } from './parts.tsx';

const PARTS = [
  { key: 'window.viewTag', icon: 'window', label: 'Okna' },
  { key: 'door.viewTag', icon: 'door', label: 'Dveře' },
  { key: 'wall.sectionTag', icon: 'wall', label: 'Stěny' },
] as const;

export function SectionLabelParts({ s, sectionId }: { s: Session; sectionId: Id }) {
  const sec = s.model.sections[sectionId];
  if (!sec) return null;
  // V pohledu se žádná stěna neřeže, značku tam nemá.
  const parts = PARTS.filter((p) => p.key !== 'wall.sectionTag' || sec.kind === 'section');
  const moved = Object.keys(sec.labelOffsets ?? {});
  return (
    <>
      <div class="muted">Popisky kreslené v tomto výkrese</div>
      <Chips>
        {parts.map(({ key, icon, label }) => (
          <Chip
            key={key}
            icon={icon}
            testid={`section-labels-${key}`}
            on={itemVisibleInView(s.model.display, sec, key)}
            set={(visible) => setLocalItems(s, { [key]: { visible } })}
          >
            {label}
          </Chip>
        ))}
      </Chips>
      {moved.length > 0 && (
        <Link
          icon="undo"
          testid="section-labels-reset"
          title="Popisky oken, dveří a stěn, které v tomto výkrese někdo posunul"
          onClick={() => s.run('label.move', { elementIds: moved, sectionId, offset: null })}
        >
          Vrátit posunuté popisky ({moved.length})
        </Link>
      )}
    </>
  );
}
