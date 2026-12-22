// Trámy v Editoru typů: popis druhu pro kostru okna a nabídka Nový ▾ se vzory z knihovny
// (docs/maketa-editor-typu-ostatni.md 2.4 a část 1).
import { BEAM_TYPE_LIBRARY, STEEL_TYPE_LIBRARY, type BeamType } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { sectionThumb } from '../../beam-picture/index.ts';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { TileButton } from '../shell/inputs.tsx';
import { beamDefs, beamHelp, sizeText } from './beam-fields.ts';
import { beamSections } from './beam-sections.tsx';
import { groups, holders, pieces, views } from './beam-views.ts';
import type { MemberEditor } from './MemberShell.tsx';
import { BEAMS_TAB } from './tabs.ts';

function create(s: Session, params: object, close: () => void) {
  close();
  const r = s.run('beamType.create', params);
  if (r.ok) s.typeEditor = r.created[0] ?? s.typeEditor;
  s.changed();
}

const OWN = { width: 100, height: 160 };

function Templates({ s, close }: { s: Session; close: () => void }) {
  const group = (title: string, list: readonly BeamType[]) => (
    <section>
      <h5>{title}</h5>
      <div class="fp-tiles-grid" style={{ '--cols': 6 }}>
        {list.map((t) => (
          <TileButton
            key={t.id}
            testid={`type-template-${t.source?.itemId ?? t.id}`}
            label={t.profile.kind === 'rect' ? sizeText(t) : t.name}
            title={t.name}
            svg={sectionThumb(t)}
            onClick={() => create(s, { template: t.source?.itemId }, close)}
          />
        ))}
      </div>
    </section>
  );
  return (
    <>
      {group('Řezivo C24', BEAM_TYPE_LIBRARY)}
      {group('Ocelové profily S235', STEEL_TYPE_LIBRARY)}
      <section>
        <h5>Bez vzoru</h5>
        <div class="fp-tiles-grid" style={{ '--cols': 6 }}>
          <TileButton
            testid="type-template-blank"
            label={`vlastní ${sizeText(OWN)}`}
            svg={sectionThumb({ ...OWN, profile: { kind: 'rect' } })}
            onClick={() => create(s, OWN, close)}
          />
        </div>
      </section>
      <p>Klik založí nový typ podle vzoru a rovnou ho otevře. Průřez a materiál se pak mění vpravo.</p>
    </>
  );
}

export const BEAM_KIND: MemberEditor = {
  command: 'beamType',
  ids: 'beamIds',
  tab: BEAMS_TAB,
  types: (m) => m.beamTypes,
  pieces,
  holders,
  groups,
  memory: panelStore('editor-typu-tramy', { open: ['sec'], tab: 'pr' }),
  empty: 'Projekt zatím nemá typy trámů – vytvoř typ tlačítkem Nový.',
  defs: beamDefs,
  views,
  help: beamHelp,
  sections: beamSections,
  create: (s, close) => <Templates s={s} close={close} />,
};
