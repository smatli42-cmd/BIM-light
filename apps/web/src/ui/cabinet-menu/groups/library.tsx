// Díly z AI a Šablony a atypy: dnešní cesty (Knihovna › Vlastní šablony, šablony rozdělení skříně, Moje atypy).
// Výběr dílu a místo na desce přidá etapa 2.
import { CABINET_TEMPLATES, type Cabinet } from '@bim-light/core';
import { OWN_TEMPLATES_CAT, setFurnitureUi } from '../../../session/furniture-library-state.ts';
import { openLibrary } from '../../../session/library-state.ts';
import { openMenuPage } from '../../../session/cabinet-menu.ts';
import type { Session } from '../../../session/session.ts';
import { Thumb } from '../../cabinet-editor/TemplatePick.tsx';
import { openGroup } from '../open.ts';
import type { MenuCtx } from '../ctx.ts';
import { Act, Grid, Note, Row, Section, Tile } from '../parts.tsx';

const library = (s: Session, cat: string | null) => {
  setFurnitureUi(s, { cat });
  openLibrary(s, 'furniture');
};

/** Kam dnes jde vlastní díl použít: podle druhu kusu. */
const USES = (c: Cabinet) =>
  c.kind === 'table'
    ? ([
        ['podnoz', 'Podnož stolu', 'pod_x', 'vlastní podnože vedle vestavěných'],
        ['calouneni', 'Čalounění', 'calouneni', 'vlastní vzory projektu'],
      ] as const)
    : ([
        ['uchytky', 'Úchytka', 'uch_madlo', 'vlastní úchytky vedle vestavěných'],
        ['calouneni', 'Čalounění', 'calouneni', 'vlastní vzory projektu'],
      ] as const);

export function AiParts({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  return (
    <>
      <Section title="Kde vlastní díl použít">
        {USES(c).map(([g, name, pic, note]) => (
          <Row
            key={g}
            testid={`cm-ai-${g}`}
            name={name}
            pic={pic}
            note={note}
            run={() => openGroup(s, c, g)}
          />
        ))}
      </Section>
      <Note>Podpěru police vyberete u vložené konzole v záložce Nastavit.</Note>
      <div class="cm-tlac">
        <Act testid="cm-ai-library" run={() => library(s, OWN_TEMPLATES_CAT)}>
          Spravovat díly…
        </Act>
      </div>
    </>
  );
}

export function Templates({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  return (
    <>
      <Section title="Začít ze šablony">
        <Grid>
          {CABINET_TEMPLATES.map((t) => (
            <Tile
              key={t.key}
              testid={`cm-template-${t.key}`}
              name={t.name}
              pic={
                <span class="cm-thumb">
                  <Thumb t={t} />
                </span>
              }
              run={() => s.run('cabinet.fromTemplate', { cabinetId: c.id, template: t.key })}
            />
          ))}
        </Grid>
      </Section>
      <Note>Šablona nastaví rozměry, vnitřek i čela. Skříň zůstane na místě.</Note>
      <Section title="Moje atypy">
        <Row
          testid="cm-atyps"
          name="Vložit atyp"
          pic="d_atyp"
          note="otevře Knihovnu nábytku"
          run={() => library(s, null)}
        />
        <Row
          testid="cm-save"
          name="Uložit tento kus"
          pic="ulozit"
          note="do Mých atypů"
          run={() => openMenuPage(s, c, 'ulozit', 'nastavit')}
        />
      </Section>
    </>
  );
}
