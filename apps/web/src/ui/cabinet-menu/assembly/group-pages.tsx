// Stránky skupin v editoru sestavy: dlaždice funkcí a pod nimi seznam toho, co v sestavě už je.
import { orderedMembers, sharedParts, worktopsOfAssembly } from '@bim-light/core';
import type { ComponentType } from 'preact';
import {
  assemblyPick,
  assemblyPicks,
  dropAssemblyPick,
  openAssemblyPiece,
  setAssemblyPick,
  toggleAssemblyPick,
} from '../../../session/assembly-editor.ts';
import { softPiece } from '../../../session/assembly-soft.ts';
import { openMenuPage } from '../../../session/cabinet-menu.ts';
import { placeToolOf } from '../../../session/item-place-tool.ts';
import { AssemblyPlinth } from '../../assembly-editor/AssemblyPlinth.tsx';
import { AssemblySoftRows } from '../../assembly-editor/AssemblySoft.tsx';
import { PANEL } from '../../item-place/take.ts';
import { sizeSummary } from '../../worktop/worktop-summary.ts';
import { menuCtx } from '../ctx.ts';
import { OwnPanel } from '../groups/soft.tsx';
import { Note, Row, Section } from '../parts.tsx';
import { ASM_GROUPS, type AsmGroup } from './catalog.ts';
import type { Asm } from './deck.ts';
import { markIn, piecePic, SHARED_PICS } from './names.ts';
import { AsmTiles, ItemRow, type AsmCtx } from './parts.tsx';
import { PiecesPage } from './row-pages.tsx';
import { BuiltIns, DeckRows } from './deck-pages.tsx';

type Page = ComponentType<{ x: AsmCtx }>;

const Parts = ({ x, g }: { x: AsmCtx; g: AsmGroup }) => (
  <>
    {ASM_GROUPS[g].parts.map(([title, ids]) => (
      <AsmTiles key={title} x={x} title={title} ids={ids} />
    ))}
  </>
);

const SharedPage: Page = ({ x }) => {
  const { s, a } = x;
  const list = sharedParts(s.model, a.id);
  return (
    <>
      <Parts x={x} g="spolecne" />
      {list.length > 0 && (
        <Section title="V sestavě">
          {list.map((c) => (
            <ItemRow
              key={c.id}
              testid={`asm-row-${c.mark}`}
              name={c.name}
              note={c.mark}
              pic={c.shared ? SHARED_PICS[c.shared.kind] : 'volna'}
              on={assemblyPicks(a.id).includes(c.id)}
              run={(e) =>
                e.ctrlKey || e.shiftKey ? toggleAssemblyPick(s, a.id, c.id) : setAssemblyPick(s, a.id, c.id)
              }
              drop={{
                label: 'Smazat společný díl',
                run: () => {
                  if (s.run('assembly.removeSharedPart', { ids: [c.id] }).ok) dropAssemblyPick(s, a.id, c.id);
                },
              }}
            />
          ))}
        </Section>
      )}
    </>
  );
};

/** Řádky pracovních desek sestavy. */
function TopRows({ s, a }: Asm) {
  const list = worktopsOfAssembly(s.model, a);
  if (!list.length) return null;
  return (
    <Section title="V sestavě">
      {list.map((w) => (
        <ItemRow
          key={w.id}
          testid={`asm-worktop-${w.mark}`}
          name={w.name || 'Pracovní deska'}
          note={[w.mark, sizeSummary(w)].filter(Boolean).join(', ')}
          pic="pracDeska"
          on={assemblyPick(a.id) === w.id}
          run={() => setAssemblyPick(s, a.id, w.id)}
          drop={{
            label: 'Smazat pracovní desku (skříňky zůstanou)',
            run: () => {
              if (s.run('worktop.delete', { worktopIds: [w.id] }).ok) dropAssemblyPick(s, a.id, w.id);
            },
          }}
        />
      ))}
    </Section>
  );
}

const WorktopPage: Page = ({ x }) => (
  <>
    <Parts x={x} g="pracdeska" />
    <TopRows s={x.s} a={x.a} />
    <DeckRows x={x} />
  </>
);

const PlinthPage: Page = ({ x }) => (
  <>
    <Parts x={x} g="sokl" />
    <div class="cm-dnes">
      <AssemblyPlinth s={x.s} a={x.a} />
    </div>
  </>
);

/** Čela, úchytky a díly z AI patří jednotlivým kusům: řádek otevře kus rovnou na správné stránce. */
const inPiece =
  (page: 'vzhled' | 'uchytky' | 'aidily', what: string): Page =>
  ({ x: { s, a } }) => (
    <>
      <Note>{what} se nastavují ve skříňce. Klik ji otevře, zpět vede drobeček nahoře.</Note>
      <Section>
        {orderedMembers(s.model, a).map((c) => (
          <Row
            key={c.id}
            testid={`asm-open-${page}-${markIn(s.model, a, c)}`}
            name={c.name || c.mark}
            note={markIn(s.model, a, c)}
            pic={piecePic(s.model, c)}
            run={() => {
              openAssemblyPiece(s, c.id);
              openMenuPage(s, c, page, 'pridat');
            }}
          />
        ))}
      </Section>
    </>
  );

const SoftPage: Page = ({ x: { s, a, wide } }) => {
  const c = softPiece(s, a);
  const hold = c && placeToolOf(c.id);
  return (
    <>
      {c && hold?.template === PANEL && !hold.pose && !hold.moving && (
        <OwnPanel x={menuCtx(s, c, wide, () => {})} />
      )}
      <AssemblySoftRows s={s} a={a} />
    </>
  );
};

export const ASM_PAGES: Readonly<Record<AsmGroup, Page>> = {
  kusy: PiecesPage,
  spolecne: SharedPage,
  pracdeska: WorktopPage,
  sokl: PlinthPage,
  vestavby: BuiltIns,
  vzhled: inPiece('vzhled', 'Čela'),
  uchytky: inPiece('uchytky', 'Úchytky'),
  calouneni: SoftPage,
  aidily: inPiece('aidily', 'Díly z AI'),
};
