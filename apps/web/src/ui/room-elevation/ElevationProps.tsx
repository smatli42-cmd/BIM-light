// Panel výběru okna výkresu obkladu (návrh ovládání výkresu obkladu VO2; odpověď uživatele 2026-12-08):
// vpravo v okně, sekce podle výběru – dělicí čára, díly, zóna, stěna (vlastní zóny), spárořez stěny, štětec,
// místnost (bez výběru). Sekce jsou seznam dat: zařizovací předměty, popisky a kóty (návrh 3.4) přibudou
// jako další položky. Komponenty a příkazy stejné jako dřív v info boxu místnosti.
import { NO_ZONES, type Room } from '@bim-light/core';
import type { ComponentType } from 'preact';
import type { FacePick } from '../../session/selection.ts';
import type { Session } from '../../session/session.ts';
import { FacePanel } from '../infobox/CoveringFacePanel.tsx';
import { RegionPick } from '../infobox/CoveringRegionPick.tsx';
import { FaceOrigin } from '../infobox/CoveringTiles.tsx';
import { ZoneEditor } from '../infobox/CoveringZones.tsx';
import { ZonePick } from '../infobox/CoveringZonePick.tsx';
import { BrushPalette } from './BrushPalette.tsx';
import { DividerProps } from './DividerProps.tsx';

type Props = { s: Session; r: Room };

interface Section {
  readonly id: string;
  readonly title: string;
  /** Kdy se sekce ukáže (vybraný líc této místnosti, nebo nic). */
  readonly when: (f: FacePick | null) => boolean;
  readonly body: ComponentType<Props>;
}

function RoomZones({ s, r }: Props) {
  return (
    <ZoneEditor
      s={s}
      zones={r.coverings?.wallZones ?? NO_ZONES}
      testid="elevation-room-zones"
      onSet={(zones) => s.run('covering.setZones', { roomId: r.id, zones })}
    />
  );
}

export const PROP_SECTIONS: readonly Section[] = [
  { id: 'divider', title: 'Dělicí čára', when: (f) => !!f?.divider, body: DividerProps },
  { id: 'parts', title: 'Díl plochy', when: (f) => !!f?.region, body: RegionPick },
  { id: 'zone', title: 'Zóna', when: (f) => f?.zone !== undefined, body: ZonePick },
  { id: 'face', title: 'Stěna', when: (f) => !!f && !f.divider, body: FacePanel },
  { id: 'tiles', title: 'Spárořez stěny', when: (f) => !!f && !f.divider, body: FaceOrigin },
  { id: 'brush', title: 'Štětec – typ úpravy', when: () => true, body: BrushPalette },
  { id: 'room', title: 'Zóny místnosti', when: (f) => !f, body: RoomZones },
];

/** Co je vybrané – nadpis panelu. */
function caption(f: FacePick | null): string {
  if (!f) return 'Nic nevybráno – místnost';
  if (f.divider) return `Dělicí čára ${f.divider}`;
  if (f.region) return f.parts?.length ? `Díly ${[f.region, ...f.parts].join(', ')}` : `Díl ${f.region}`;
  if (f.zone !== undefined) return `Zóna ${f.zone + 1}`;
  return 'Stěna';
}

export function ElevationProps({ s, r }: Props) {
  const raw = s.selection.face;
  const f = raw && raw.roomId === r.id ? raw : null;
  return (
    <aside class="elev-props infobox" data-testid="elevation-props">
      <div class="elev-props-head" data-testid="elevation-props-head">
        {caption(f)}
      </div>
      {PROP_SECTIONS.filter((x) => x.when(f)).map((x) => (
        <section key={x.id} class="elev-props-section" data-testid={`elevation-props-${x.id}`}>
          <h4>{x.title}</h4>
          <x.body s={s} r={r} />
        </section>
      ))}
    </aside>
  );
}
