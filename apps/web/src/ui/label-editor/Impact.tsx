// Věta pod náhledem: kolika popisek a ve kterých pohledech se změna typu projeví; klik ukáže seznam pohledů.
import {
  defaultSpotsOf,
  homeSpot,
  LABEL_TARGET_DEFS,
  labelTypesFor,
  labelTypeUsage,
  type LabelType,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { Chevron } from '../kit/Chevron.tsx';
import { Popover } from '../kit/Popover.tsx';
import { hiddenText, impactText, labelsCount, otherTypeText } from './texts.ts';

export function Impact({ s, type }: { s: Session; type: LabelType }) {
  const m = s.model;
  const use = labelTypeUsage(m, type.id);
  const isDefault = defaultSpotsOf(m.display, type).length > 0;
  // Dveře: výchozí v místě, na kterém náhled typ ukazuje.
  const place = homeSpot(m.display, type) === 'door.tag' ? { place: 'tag' } : {};
  if (!use.count)
    return (
      <div class="le-impact" data-testid="label-impact">
        <span>{use.hidden ? hiddenText(use.hidden) : 'Typ zatím nepoužívá žádná popiska.'}</span>
        {!isDefault && (
          <Button
            kind="link"
            testid="label-type-make-default"
            onClick={() => s.run('labelType.setDefault', { typeId: type.id, ...place })}
          >
            Nastavit jako výchozí
          </Button>
        )}
      </div>
    );
  const others = labelTypesFor(m.display, type.target)
    .filter((t) => t.id !== type.id)
    .map((t) => ({ name: t.name, n: labelTypeUsage(m, t.id).count }))
    .filter((t) => t.n > 0);
  return (
    <div class="le-impact" data-testid="label-impact">
      <Popover
        card
        class="btn-link"
        panelClass="le-use"
        testid="label-impact-open"
        button={
          <>
            {impactText(use)} <Chevron />
          </>
        }
      >
        {() => (
          <>
            <h5>
              {labelsCount(use.count)} typu {type.name}
            </h5>
            <ul data-testid="label-impact-list">
              {use.places.map((p) => (
                <li key={p.id}>
                  <span>{p.name}</span>
                  <span>{p.count}</span>
                </li>
              ))}
            </ul>
            {others.length > 0 && <hr />}
            {others.map((t) => (
              <p key={t.name} class="le-hint">
                {otherTypeText(t.n, LABEL_TARGET_DEFS[type.target].plural, t.name)}
              </p>
            ))}
          </>
        )}
      </Popover>
    </div>
  );
}
