// Šablony a atypy: šablony rozdělení skříně a Moje atypy.
import { CABINET_TEMPLATES } from '@bim-light/core';
import { openMenuPage } from '../../../session/cabinet-menu.ts';
import { Thumb } from '../../cabinet-editor/TemplatePick.tsx';
import type { MenuCtx } from '../ctx.ts';
import { Grid, Note, Row, Section, Tile } from '../parts.tsx';
import { library } from './parts-library.tsx';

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
