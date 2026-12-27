// Vestavby v editoru sestavy: spotřebič do přihrádky vybrané skříňky, varná deska, dřez a umyvadlo na desku, digestoř nad ni.
import { orderedMembers, worktopsOfAssembly } from '@bim-light/core';
import type { ComponentType } from 'preact';
import { setAssemblyPick } from '../../../session/assembly-editor.ts';
import { pickSoft, softItem } from '../../../session/assembly-soft.ts';
import { rangeClick } from '../../../session/assembly-tool.ts';
import { pickedSpacesOf } from '../../../session/cabinet-board.ts';
import { SpaceAppliance } from '../../cabinet-editor/SpaceAppliance.tsx';
import { ApplianceDrop, ApplianceFixes } from '../appliance-fix.tsx';
import { menuCtx } from '../ctx.ts';
import { PickSpace } from '../groups/fronts.tsx';
import { Row, Section } from '../parts.tsx';
import { itemName } from '../selection.ts';
import { ASM_GROUPS } from './catalog.ts';
import { hoodsOver, itemsOnTop } from './deck.ts';
import { deckPic, markIn, piecePic, pieceSize } from './names.ts';
import { AsmTiles, ItemRow, type AsmCtx } from './parts.tsx';
import { HoodField } from './set-deck.tsx';
import { pickedPieces } from './targets.ts';

/** Varné desky, dřezy, umyvadla a digestoře sestavy s křížkem. */
export function DeckRows({ x }: { x: AsmCtx }) {
  const { s, a } = x;
  const m = s.model;
  const tops = worktopsOfAssembly(m, a);
  const list = tops.flatMap((w) => itemsOnTop(m, w));
  const hoods = tops.flatMap((w) => hoodsOver(m, w));
  if (!list.length && !hoods.length) return null;
  const drop = (id: string) => ({
    label: 'Smazat',
    run: () => void s.run('item.delete', { itemIds: [id] }),
  });
  return (
    <Section title="Na desce a nad ní">
      {list.map((it) => (
        <ItemRow
          key={it.id}
          testid={`asm-deck-${it.id}`}
          name={itemName(m, it)}
          note={it.mark}
          pic={deckPic(m, it)}
          on={softItem(s, a)?.id === it.id}
          run={() => pickSoft(s, a, it)}
          drop={drop(it.id)}
        />
      ))}
      {hoods.map((it) => (
        <div key={it.id}>
          <ItemRow
            testid={`asm-hood-${it.id}`}
            name={itemName(m, it)}
            note={it.mark}
            pic="digestor"
            run={() => {}}
            drop={drop(it.id)}
          />
          <HoodField s={s} a={a} it={it} tops={tops} />
        </div>
      ))}
    </Section>
  );
}

/** Skříňky, do kterých spotřebič jde: klik jednu vybere, se spotřebičem v ruce ho do ní osadí. */
const Into = ({ x: { s, a } }: { x: AsmCtx }) => (
  <>
    <Section title="Skříňky v řadě">
      {orderedMembers(s.model, a)
        .filter((k) => k.corpus)
        .map((k) => (
          <Row
            key={k.id}
            testid={`asm-into-${markIn(s.model, a, k)}`}
            name={k.name || k.mark}
            note={`${markIn(s.model, a, k)}, ${pieceSize(k)}`}
            pic={piecePic(s.model, k)}
            run={() => setAssemblyPick(s, a.id, rangeClick(s, a.id, k.id) ?? k.id)}
          />
        ))}
    </Section>
  </>
);

/** Vybraná skříňka: přihrádka obrázkem, spotřebiče a zpráva niky; bez výběru spotřebiče a pod nimi skříňky. */
export const BuiltIns: ComponentType<{ x: AsmCtx }> = ({ x }) => {
  const { s } = x;
  const c = s.model.cabinets[pickedPieces(x)[0] ?? ''];
  const [slot, top] = ASM_GROUPS.vestavby.parts;
  if (!c?.corpus)
    return (
      <>
        <AsmTiles x={x} title={slot?.[0] ?? ''} ids={slot?.[1] ?? []} />
        <AsmTiles x={x} title={top?.[0] ?? ''} ids={top?.[1] ?? []} />
        <Into x={x} />
        <DeckRows x={x} />
      </>
    );
  const m = menuCtx(s, c, x.wide, () => {});
  const path = pickedSpacesOf(c.id)[0];
  return (
    <>
      <div class="cm-dnes">
        <PickSpace x={m} mode="in" />
      </div>
      <ApplianceFixes s={s} c={c} />
      <AsmTiles x={x} title={slot?.[0] ?? ''} ids={slot?.[1] ?? []} />
      <div class="cm-dnes">{path && <SpaceAppliance s={s} c={c} path={path} />}</div>
      <ApplianceDrop s={s} c={c} />
      <AsmTiles x={x} title={top?.[0] ?? ''} ids={top?.[1] ?? []} />
      <DeckRows x={x} />
    </>
  );
};
