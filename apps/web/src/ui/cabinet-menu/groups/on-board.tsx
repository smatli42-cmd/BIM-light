// Čalounění a Doplňky: dlaždice toho, co jde na vybranou desku; vlastní vzory projektu vedle vzorů programu.
import { libraryInProject, partTemplates, type Model } from '@bim-light/core';
import { PartPic } from '../../cabinet-panel/part-pic.tsx';
import { GROUPS } from '../catalog.ts';
import { pickedBoard, type MenuCtx } from '../ctx.ts';
import { Fns, Grid, Note, Section, Tile } from '../parts.tsx';
import { PICK_BOARD, SOFT_KEYS, softOn } from '../targets-boards.ts';

/** Bez vybrané desky věta, co kliknout; deska stolu se bere sama. */
const PickFirst = ({ x }: { x: MenuCtx }) =>
  pickedBoard(x.c) || x.c.kind === 'table' ? null : <Note>{PICK_BOARD}</Note>;

/** Vzory projektu bez těch, které vznikly z nabízených vzorů programu (ty mají svou dlaždici). */
function ownPatterns(m: Model) {
  const known = new Set(SOFT_KEYS.map((k) => libraryInProject(m, `upholstery-${k}`)));
  return partTemplates(m, 'upholstery').filter((t) => !known.has(t.id));
}

export function Soft({ x }: { x: MenuCtx }) {
  const { s } = x;
  const own = ownPatterns(s.model);
  return (
    <>
      <PickFirst x={x} />
      <Fns x={x} title="Vzor" ids={GROUPS.calouneni.parts[0]?.[1] ?? []} />
      {own.length > 0 && (
        <Section title="Vlastní vzory">
          <Grid>
            {own.map((t) => (
              <Tile
                key={t.id}
                testid={`cm-soft-${t.id}`}
                name={t.name}
                pic={<PartPic m={s.model} id={t.id} />}
                run={() => softOn(t.id).run(x)}
              />
            ))}
          </Grid>
        </Section>
      )}
    </>
  );
}

export function Fittings({ x }: { x: MenuCtx }) {
  return (
    <>
      <PickFirst x={x} />
      {GROUPS.kovani.parts.map(([title, ids]) => (
        <Fns key={title} x={x} title={title} ids={ids} />
      ))}
    </>
  );
}
