// Skupina Grafika (atyp A6): piktogramy tříděného odpadu, text a loga nahraná do projektu. Dlaždice vezme grafiku do ruky,
// plochu a místo ukáže klik v kresbě.
import { assetUsers, type Asset } from '@bim-light/core';
import { placeToolOf } from '../../../session/item-place-tool.ts';
import { GROUPS } from '../catalog.ts';
import type { MenuCtx } from '../ctx.ts';
import { AssetPic } from '../graphic-parts.tsx';
import { Act, Fns, Grid, Section, Tile } from '../parts.tsx';
import { assetTile, takeGraphic } from '../targets-graphic.ts';
import { ClickLater } from './on-board.tsx';

function Files({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const list: Asset[] = Object.values(s.model.assets);
  if (!list.length) return null;
  const idle = list.filter((a) => !assetUsers(s.model, a.id).length);
  const clean = () => {
    const mark = s.editor.mark();
    for (const a of idle) s.run('asset.remove', { assetId: a.id });
    s.editor.squash(mark, 'Smazat nepoužité soubory');
    s.changed();
  };
  return (
    <Section title="Soubory v projektu">
      <Grid>
        {list.map((a) => (
          <Tile
            key={a.id}
            testid={`cm-asset-${a.name}`}
            name={a.name}
            title={a.name}
            pic={<AssetPic a={a} />}
            on={placeToolOf(c.id)?.tile === assetTile(a.id)}
            run={() => takeGraphic(x, assetTile(a.id), a.name, { assetId: a.id })}
          />
        ))}
      </Grid>
      {idle.length > 0 && (
        <div class="cm-tlac">
          <Act testid="cm-asset-clean" run={clean}>
            Smazat nepoužité soubory ({idle.length})
          </Act>
        </div>
      )}
    </Section>
  );
}

export function Graphics({ x }: { x: MenuCtx }) {
  return (
    <>
      <ClickLater
        x={x}
        text="Vyberte piktogram, text nebo logo a pak klikněte v kresbě na plochu, kam patří."
      />
      {GROUPS.grafika.parts.map(([title, ids]) => (
        <Fns key={title} x={x} title={title} ids={ids} />
      ))}
      <Files x={x} />
    </>
  );
}
