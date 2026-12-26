// Čalounění v panelu editoru sestavy (docs/STAV-nabytek-menu.md, E2; pokyn uživatele 2026-12-26: „je to stejné jako
// u pracovní desky“): dlaždice z makety menu nábytku, pod nimi seznam panelů, sedáků a opěráků sestavy s ×. Pole nástroje
// nebo vybraného panelu jsou nahoře v panelu. Díl na desce se nastavuje v editoru svého kusu.
import {
  itemPickKind,
  itemsOfAssembly,
  type Cabinet,
  type FurnitureAssembly,
  type Item,
} from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { editFurniturePart, holdSoft, pickSoft, softItem, softPiece } from '../../session/assembly-soft.ts';
import { dropSoft } from '../../session/assembly-soft-ref.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import type { Session } from '../../session/session.ts';
import { faceBehind, holderText } from '../item-place/face-names.ts';
import { PANEL, takePanel, takeSeat } from '../item-place/take.ts';
import { menuCtx } from '../cabinet-menu/ctx.ts';
import { FN, type FnText } from '../cabinet-menu/fn-texts.ts';
import { OwnPanel } from '../cabinet-menu/groups/soft.tsx';
import { ToolStrip } from '../cabinet-menu/MenuHead.tsx';
import { Grid, Tile } from '../cabinet-menu/parts.tsx';
import { SetItem } from '../cabinet-menu/set-item.tsx';
import { itemName } from '../cabinet-menu/selection.ts';
import '../../styles/cabinet-pics.css';
import '../../styles/cabinet-menu.css';
import '../../styles/cabinet-menu-parts.css';

type P = { s: Session; a: FurnitureAssembly };

/** Dlaždice skupiny: co vzít do ruky. */
const TILES = {
  calPanel: (s: Session, c: Cabinet) => takePanel(s, c, null),
  panelZed: (s: Session, c: Cabinet) => takePanel(s, c, faceBehind(c.id), 'panelZed'),
  sedakMezi: (s: Session, c: Cabinet) => takeSeat(s, c, 'sedakMezi', 'seat'),
  operakMezi: (s: Session, c: Cabinet) => takeSeat(s, c, 'operakMezi', 'back'),
} as const;
const IDS = Object.keys(TILES) as readonly (keyof typeof TILES)[];

function Tiles({ s, a, c }: P & { c: Cabinet }) {
  return (
    <Grid kind="c2">
      {IDS.map((id) => {
        const text: FnText = FN[id];
        return (
          <Tile
            key={id}
            testid={`asm-soft-${id}`}
            name={text.name}
            note={text.note}
            pic={id}
            on={placeToolOf(c.id)?.tile === id}
            run={() => {
              holdSoft(a, c.id);
              TILES[id](s, c);
            }}
          />
        );
      })}
    </Grid>
  );
}

function SoftRow({ s, a, it, on }: P & { it: Item; on: boolean }) {
  return (
    <li class={`ib-row asm-row asm-soft-row${on ? ' active' : ''}`}>
      <button
        data-testid={`asm-soft-row-${it.id}`}
        onClick={() => (on ? dropSoft(s, a.id) : pickSoft(s, a, it))}
      >
        <b>{it.mark}</b> {itemName(s.model, it)}
        <small>{holderText(s.model, it)}</small>
      </button>
      <button
        class="ib-x"
        data-testid={`asm-soft-x-${it.id}`}
        title="Smazat"
        onClick={() => s.run('item.delete', { itemIds: [it.id] })}
      >
        ×
      </button>
    </li>
  );
}

/** Seznam a dlaždice (uvnitř skupiny panelu). */
export function AssemblySoftRows({ s, a }: P) {
  const c = softPiece(s, a);
  const picked = softItem(s, a);
  return (
    <>
      <div class="cm asm-cm">{c && <Tiles s={s} a={a} c={c} />}</div>
      <ul class="ib-list">
        {itemsOfAssembly(s.model, a).map((it) => (
          <SoftRow key={it.id} s={s} a={a} it={it} on={it.id === picked?.id} />
        ))}
      </ul>
    </>
  );
}

/** Pole nástroje v ruce, nebo vybraného panelu; null = platí výběr kusu. */
export function AssemblySoftDetail({ s, a }: P) {
  const c = softPiece(s, a);
  const it = softItem(s, a);
  const hold = c && placeToolOf(c.id);
  const top = useRef<HTMLDivElement>(null);
  // Seznam bývá odrolovaný dolů: nová pole nahoře jsou hned vidět.
  useEffect(
    () => top.current?.firstElementChild?.scrollIntoView?.({ block: 'nearest' }),
    [hold?.tile, it?.id],
  );
  if (!c || !(hold || it)) return null;
  const x = menuCtx(s, c, false, () => {});
  const own = it && itemPickKind(s.model, it) === 'dil';
  return (
    <div ref={top} class="cm cp asm-cm asm-soft" data-testid="asm-detail-soft">
      {hold ? (
        <>
          <ToolStrip x={x} />
          {hold.template === PANEL && !hold.pose && !hold.moving && <OwnPanel x={x} />}
        </>
      ) : (
        it && (
          <>
            <h2 data-testid="asm-soft-title">{itemName(s.model, it)}</h2>
            {own ? (
              <button
                class="btn btn-sm btn-primary"
                data-testid="asm-soft-open"
                onClick={() => editFurniturePart(s, it)}
              >
                Upravit v editoru kusu
              </button>
            ) : (
              <SetItem x={x} />
            )}
          </>
        )
      )}
    </div>
  );
}
