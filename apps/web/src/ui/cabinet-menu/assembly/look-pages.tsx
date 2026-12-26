// Vzhled čel, Úchytky a Díly z AI v editoru sestavy: změna pro celou sestavu, nebo jen pro vybrané kusy. Těla stránek jsou
// stejná jako ve skříni (groups/look.tsx, handles.tsx, parts-library.tsx), liší se jen rozsahem.
import {
  faceOf,
  itemPickKind,
  itemsOfAssembly,
  orderedMembers,
  sourceKey,
  type FurnitureAssembly,
  type Item,
} from '@bim-light/core';
import { assemblyPicks, toggleAssemblyPick } from '../../../session/assembly-editor.ts';
import { openAsmPage } from '../../../session/assembly-menu.ts';
import { holdSoft, pickSoft, softItem, softPiece } from '../../../session/assembly-soft.ts';
import { dropSoft } from '../../../session/assembly-soft-ref.ts';
import { lookScopeOf, setLookScope } from '../../../session/look-scope.ts';
import type { Session } from '../../../session/session.ts';
import { DilPic } from '../../item-place/DilPic.tsx';
import { holderText } from '../../item-place/face-names.ts';
import { menuCtx } from '../ctx.ts';
import { assemblyFeet } from '../feet.ts';
import { HandleBody } from '../groups/handles.tsx';
import { LookBody } from '../groups/look.tsx';
import { NewPart } from '../groups/new-part.tsx';
import { AiParts } from '../groups/parts-library.tsx';
import { assemblyLook } from '../look.ts';
import { Act, Note, Section } from '../parts.tsx';
import { itemName } from '../selection.ts';
import { markIn } from './names.ts';
import { ItemRow, type AsmCtx } from './parts.tsx';
import { dropTools, pickedPieces } from './targets.ts';

/** Kusy sestavy jako výběr: klik kus vybere nebo odebere, Celá sestava výběr zruší. */
function Pieces({ x }: { x: AsmCtx }) {
  const { s, a } = x;
  const picked = pickedPieces(x);
  return (
    <Section title="Jen některé kusy">
      <div class="cm-tlac male">
        {orderedMembers(s.model, a).map((c, i) => {
          // Stejné kusy mají stejné označení, rozliší je pořadí v řadě.
          const name = `${i + 1}. ${markIn(s.model, a, c)}`;
          return (
            <Act
              key={c.id}
              testid={`asm-look-${i + 1}`}
              on={picked.includes(c.id)}
              run={() => toggleAssemblyPick(s, a.id, c.id)}
            >
              {name}
            </Act>
          );
        })}
      </div>
    </Section>
  );
}

const lookOf = (x: AsmCtx) => assemblyLook(x.s, x.a, pickedPieces(x));

export const AsmLookPage = ({ x }: { x: AsmCtx }) => (
  <>
    <Pieces x={x} />
    <LookBody l={lookOf(x)} />
  </>
);

export const AsmHandlePage = ({ x }: { x: AsmCtx }) => (
  <>
    <Pieces x={x} />
    <HandleBody l={lookOf(x)} onAi={() => openAsmPage(x.s, x.a, 'novyDil', 'pridat')} />
  </>
);

/** Díly na kusech a společných dílech sestavy (co leží na pracovní desce, vedou Vestavby). */
export const aiPartsOf = (s: Session, a: FurnitureAssembly): Item[] =>
  itemsOfAssembly(s.model, a).filter((it) => {
    const host = faceOf(it)?.host;
    return itemPickKind(s.model, it) === 'dil' && !!host && !('worktop' in host);
  });
const templateKey = (s: Session, it: Item) => {
  const type = s.model.itemTypes[it.typeId];
  return type ? sourceKey(type.source) : '';
};

/** Kterých dílů se výměna týká: jen vybraného, nebo všech stejných v sestavě. */
function swapScope({ s, a }: AsmCtx, it: Item) {
  const all = aiPartsOf(s, a).filter((q) => q.typeId === it.typeId);
  const same = all.length > 1;
  const scope = lookScopeOf(`${a.id}/dil`, it.id, same ? ['picked', 'all'] : ['picked']);
  return { all, same, scope };
}

function SwapScope({ x, it }: { x: AsmCtx; it: Item }) {
  const { all, same, scope } = swapScope(x, it);
  if (!same) return null;
  const set = (v: 'picked' | 'all') => setLookScope(x.s, `${x.a.id}/dil`, it.id, v);
  return (
    <Section title="Vyměnit">
      <div class="cm-tlac">
        <Act testid="asm-dil-one" on={scope === 'picked'} run={() => set('picked')}>
          Jen vybraný
        </Act>
        <Act testid="asm-dil-all" on={scope === 'all'} run={() => set('all')}>
          {`Všechny stejné (${all.length})`}
        </Act>
      </div>
    </Section>
  );
}

function PlacedParts({ x }: { x: AsmCtx }) {
  const { s, a } = x;
  const list = aiPartsOf(s, a);
  const on = softItem(s, a)?.id;
  if (!list.length) return null;
  return (
    <Section title="V sestavě">
      {list.map((it) => (
        <ItemRow
          key={it.id}
          testid={`asm-dil-row-${it.mark}`}
          name={itemName(s.model, it)}
          note={[it.mark, holderText(s.model, it)].filter(Boolean).join(', ')}
          pic={<DilPic m={s.model} id={templateKey(s, it)} />}
          on={it.id === on}
          run={() => (it.id === on ? dropSoft(s, a.id) : pickSoft(s, a, it))}
          drop={{ label: 'Smazat díl', run: () => s.run('item.delete', { itemIds: [it.id] }) }}
        />
      ))}
    </Section>
  );
}

/** Kus, u kterého se díl bere do ruky; umístit ho jde na kterýkoli kus sestavy. */
const holder = ({ s, a, wide }: AsmCtx) => {
  const c = softPiece(s, a);
  return c && menuCtx(s, c, wide, () => {});
};

/** Noha a podnož z knihovny přijde pod všechny kusy; s vybraným kusem jen pod něj. */
const underAll = (x: AsmCtx) =>
  assemblyPicks(x.a.id).length === 1 && pickedPieces(x)[0] ? {} : { under: assemblyFeet(x.s, x.a) };

export function AsmPartsPage({ x }: { x: AsmCtx }) {
  const { s, a } = x;
  const own = holder(x);
  if (!own) return <Note>Sestava nemá žádný kus.</Note>;
  const it = softItem(s, a);
  const picked = it && aiPartsOf(s, a).some((q) => q.id === it.id) ? it : null;
  const only = assemblyPicks(a.id).length === 1 ? pickedPieces(x)[0] : undefined;
  const swap = picked && swapScope(x, picked);
  return (
    <>
      {only && (
        <Note>{`Díl vezmete do ruky u ${markIn(s.model, a, own.c)}, položit jde na kterýkoli kus.`}</Note>
      )}
      {picked && <SwapScope x={x} it={picked} />}
      <AiParts
        x={own}
        before={() => {
          dropTools(x);
          holdSoft(a, own.c.id);
        }}
        {...underAll(x)}
        onNew={() => openAsmPage(s, a, 'novyDil', 'pridat')}
        {...(swap && swap.scope === 'all' && { also: swap.all })}
      />
      <PlacedParts x={x} />
    </>
  );
}

export function AsmNewPart({ x }: { x: AsmCtx }) {
  const own = holder(x);
  return own && <NewPart x={own} {...underAll(x)} before={() => holdSoft(x.a, own.c.id)} />;
}
