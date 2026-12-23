// Počet popisek typu v pruhu pod názvem: klik ukáže seznam pohledů, kde se změna typu projeví.
import { LABEL_TARGET_DEFS, labelTypesFor, labelTypeUsage, type LabelType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Chevron } from '../kit/Chevron.tsx';
import { Popover } from '../kit/Popover.tsx';
import { labelsCount, otherTypeText } from './texts.ts';

/** Počet popisek jako odkaz; klik ukáže, ve kterých pohledech jsou. */
export function ImpactList(p: { s: Session; type: LabelType; text: string }) {
  const { type } = p;
  const m = p.s.model;
  const use = labelTypeUsage(m, type.id);
  const others = labelTypesFor(m.display, type.target)
    .filter((t) => t.id !== type.id)
    .map((t) => ({ name: t.name, n: labelTypeUsage(m, t.id).count }))
    .filter((t) => t.n > 0);
  return (
    <Popover
      card
      class="btn-link"
      panelClass="le-use"
      testid="label-impact-open"
      button={
        <>
          {p.text} <Chevron />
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
  );
}
