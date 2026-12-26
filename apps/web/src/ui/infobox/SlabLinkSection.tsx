// Info box desky – vazba obrysu (návrh deska-sleduje-stěny): deska podle místnosti, nebo hrany navázané na
// stěny dotykem („navázáno 4 ze 4 hran“). Odpojené hrany vrátí „Obnovit vazbu“ (slab.restoreLink), „Zrušit
// vazbu“ odpojí všechny hrany (zámek). Jednotlivé hrany: znak řetízku ve výkresu a SlabEdgeFields.
import { slabLinkState, type Model, type Slab } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from './Section.tsx';
import { SlabEdgeFields } from './SlabEdgeFields.tsx';

/** Text stavu vazby pro info box. */
export function linkText(m: Model, s: Slab): string {
  const l = s.link;
  if (l)
    return `vázáno na místnost ${m.rooms[l.roomId]?.number ?? ''} ${m.rooms[l.roomId]?.name ?? ''}`.trim();
  const edges = s.edges ?? [];
  const linked = edges.filter((e) => e.link).length;
  const detached = edges.filter((e) => e.detached).length;
  if (!linked && !detached) return 'bez vazby (žádná hrana se nedotýká stěny)';
  const off = detached ? `, odpojeno ${detached}` : '';
  // „ze“ před číslem, které se čte od dv- / tř- / čt- / s- (ze 2, 3, 4, 7, 20 …), jinak „z“.
  const z = /^[2347]/.test(String(edges.length)) ? 'ze' : 'z';
  return `navázáno ${linked} ${z} ${edges.length} hran na stěny${off}`;
}

export function SlabLinkSection({ s, slab }: { s: Session; slab: Slab }) {
  const edges = slab.edges ?? [];
  const detached = edges.some((e) => e.detached);
  const linked = !!slab.link || edges.some((e) => e.link);
  return (
    <Section
      title="Vazba obrysu"
      info="Hrana desky, která se dotýká stěny, jde se stěnou při každé změně (posun, délka, tloušťka). Deska podle místnosti jde s místností. Odpojená hrana stojí, dokud vazbu neobnovíte."
    >
      <div class="ib-row">
        <span class="muted">Obrys</span>
        <strong data-testid="slab-link">{linkText(s.model, slab)}</strong>
      </div>
      {slabLinkState(s.model, slab) === 'cannotCompute' && (
        <p class="warn" data-testid="slab-link-warn">
          Vazbu na stěny teď nejde spočítat – deska drží poslední tvar.
        </p>
      )}
      {!slab.link && (
        <>
          <p class="muted">Klik na řetízek u hrany ji odpojí nebo obnoví.</p>
          <SlabEdgeFields s={s} slab={slab} />
        </>
      )}
      {detached && !slab.link && (
        <button
          data-testid="slab-restore-link"
          onClick={() => s.run('slab.restoreLink', { slabId: slab.id })}
        >
          Obnovit vazbu
        </button>
      )}
      {linked && (
        <button data-testid="slab-unlink" onClick={() => s.run('slab.unlink', { slabIds: [slab.id] })}>
          Zrušit vazbu
        </button>
      )}
    </Section>
  );
}
