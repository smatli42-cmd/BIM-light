// Zábradlí v Editoru typů: popis druhu pro kostru okna a nabídka Nový ▾ se vzory z knihovny
// (docs/maketa-editor-typu-ostatni.md 2.5 a část 1).
import { RAILING_TYPE_LIBRARY } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { railingThumb } from '../../railing-picture/index.ts';
import { TileButton } from '../shell/inputs.tsx';
import type { MemberEditor } from './MemberShell.tsx';
import { railingDefs, railingHelp } from './railing-fields.ts';
import { railingSections } from './railing-sections.tsx';
import { groups, pieces, views } from './railing-views.ts';
import { RAILINGS_TAB } from './tabs.ts';

function Templates({ s, close }: { s: Session; close: () => void }) {
  const create = (from: string) => {
    close();
    const r = s.run('railingType.create', { from });
    if (r.ok) s.typeEditor = r.created[0] ?? s.typeEditor;
    s.changed();
  };
  return (
    <>
      <section>
        <h5>Zábradlí</h5>
        <div class="fp-tiles-grid" style={{ '--cols': 6 }}>
          {RAILING_TYPE_LIBRARY.map((t) => (
            <TileButton
              key={t.key}
              testid={`type-template-${t.key}`}
              label={t.name}
              svg={railingThumb(t)}
              onClick={() => create(t.key)}
            />
          ))}
        </div>
      </section>
      <p>Klik založí nový typ podle vzoru a rovnou ho otevře. Madlo, sloupky a výplň se pak mění vpravo.</p>
    </>
  );
}

export const RAILING_KIND: MemberEditor = {
  command: 'railingType',
  ids: 'railingIds',
  tab: RAILINGS_TAB,
  types: (m) => m.railingTypes,
  pieces,
  holders: () => '',
  groups,
  memory: panelStore('editor-typu-zabradli', { open: ['fill'], tab: 'po' }),
  empty: 'Projekt zatím nemá typy zábradlí – vzniknou s prvním zábradlím, nebo je vytvoř tlačítkem Nový.',
  defs: railingDefs,
  views,
  help: railingHelp,
  sections: railingSections,
  create: (s, close) => <Templates s={s} close={close} />,
};
