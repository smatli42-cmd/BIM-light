// Vlastní vzory čalounění a vlastní konzole projektu (z AI) jako dlaždice za nabídkou programu, na konci cesta k AI.
import type { BoardJob } from '@bim-light/core';
import { openMenuPage } from '../../../session/cabinet-menu.ts';
import type { Session } from '../../../session/session.ts';
import { PartPic } from '../../cabinet-panel/part-pic.tsx';
import type { MenuCtx } from '../ctx.ts';
import { Act, Grid, Section, Tile } from '../parts.tsx';
import { jobTarget } from '../targets-job.ts';

export function OwnTiles(p: {
  x: MenuCtx;
  title: string;
  /** Testid dlaždice je `<testid>-<šablona>`. */
  testid: string;
  list: readonly { readonly id: string; readonly name: string }[];
  job: (s: Session, template: string) => BoardJob;
  ai: string;
}) {
  const { x, testid } = p;
  return (
    <>
      {p.list.length > 0 && (
        <Section title={p.title}>
          <Grid>
            {p.list.map((t) => {
              const target = jobTarget({
                tile: `${testid}:${t.id}`,
                name: t.name,
                job: (s) => p.job(s, t.id),
              });
              return target.can?.(x) === false ? null : (
                <Tile
                  key={t.id}
                  testid={`${testid}-${t.id}`}
                  name={t.name}
                  pic={<PartPic m={x.s.model} id={t.id} />}
                  on={target.on?.(x)}
                  run={() => target.run(x)}
                />
              );
            })}
          </Grid>
        </Section>
      )}
      <div class="cm-tlac">
        <Act testid={`${testid}-ai`} run={() => openMenuPage(x.s, x.c, 'novyDil', 'pridat')}>
          {p.ai}
        </Act>
      </div>
    </>
  );
}
