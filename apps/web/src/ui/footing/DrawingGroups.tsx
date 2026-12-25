// Skupiny info boxu pohledu pro základy (Z4): Popsat najednou v půdorysu základů a Základ v řezu (maketa R1).
import { footingDetail, type Id } from '@bim-light/core';
import { useEffect } from 'preact/hooks';
import { hoveredLayer, hoverLayer, showDetail } from '../../session/footing-detail.ts';
import type { Session } from '../../session/session.ts';
import { Group, isGroupOpen, Link } from '../infopanel/parts.tsx';

const TITLE =
  'Doplní popisy pasů a patek, výškové rámečky, popis zemnicího pásku, kóty a sklopený řez; co už je popsané, nechá';

function annotate(s: Session, storeyId: Id) {
  const r = s.run('foundation.annotate', { storeyId });
  if (r.ok && !r.created.length) s.toast('Základy už jsou popsané, nic nechybí.');
}

/** Popsat základy podlaží; bez základů není co. */
export function FootingLabelGroup({ s }: { s: Session }) {
  const { storeyId } = s.view;
  if (!Object.values(s.model.footings).some((f) => f.storeyId === storeyId)) return null;
  return (
    <Group s={s} k="popis-zaklady" icon="comp-tag" title="Popsat najednou" sum="popisy, výšky, kóty">
      <Link icon="footing" testid="foundation-annotate" title={TITLE} onClick={() => annotate(s, storeyId)}>
        Popsat základy
      </Link>
      <p class="muted">Podruhé doplní jen to, co chybí. Popisky i kóty jdou posunout a smazat.</p>
    </Group>
  );
}

/** Skladba u paty stěny v řezu: řádek zvýrazní vrstvu a vrstva řádek. */
export function FootingDetailGroup({ s, sectionId }: { s: Session; sectionId: Id }) {
  const d = footingDetail(s.model, sectionId);
  const open = !!d && isGroupOpen(s, 'zaklad-rez');
  useEffect(() => {
    showDetail(s, open ? sectionId : null);
    return () => showDetail(s, null);
  }, [s, sectionId, open]);
  if (!d) return null;
  const lit = hoveredLayer(s, sectionId);
  return (
    <Group s={s} k="zaklad-rez" icon="footing" title="Základ v řezu" sum={d.title}>
      {d.rows.map((r) => (
        <div
          key={`${r.key}-${r.label}`}
          class={r.key === lit ? 'ib-row ft-layer lit' : 'ib-row ft-layer'}
          data-testid={`footing-layer-${r.key}`}
          onMouseEnter={() => hoverLayer(s, sectionId, r.key)}
          onMouseLeave={() => hoverLayer(s, sectionId, null)}
        >
          <span class="muted">{r.label}</span>
          <strong>{r.value}</strong>
        </div>
      ))}
    </Group>
  );
}
