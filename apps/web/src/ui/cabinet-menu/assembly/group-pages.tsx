// Stránky skupin v editoru sestavy: dlaždice funkcí a pod nimi seznam toho, co v sestavě už je.
import { sharedParts, worktopsOfAssembly } from '@bim-light/core';
import type { ComponentType } from 'preact';
import {
  assemblyPick,
  assemblyPicks,
  dropAssemblyPick,
  setAssemblyPick,
  toggleAssemblyPick,
} from '../../../session/assembly-editor.ts';
import { openAsmPage } from '../../../session/assembly-menu.ts';
import { softPiece } from '../../../session/assembly-soft.ts';
import { setSpanByPieces, spanByPieces } from '../../../session/assembly-tool.ts';
import { setPartBrief } from '../../../session/part-brief.ts';
import { placeToolOf } from '../../../session/item-place-tool.ts';
import { AssemblyPlinth } from '../../assembly-editor/AssemblyPlinth.tsx';
import { AssemblySoftRows } from '../../assembly-editor/AssemblySoft.tsx';
import { PANEL } from '../../item-place/take.ts';
import { sizeSummary } from '../../worktop/worktop-summary.ts';
import { menuCtx } from '../ctx.ts';
import { assemblyFeet } from '../feet.ts';
import { OwnPanel } from '../groups/soft.tsx';
import { MoreFeet, UndersideFields } from '../groups/underside.tsx';
import { Section, Tabs } from '../parts.tsx';
import { ASM_GROUPS, type AsmGroup } from './catalog.ts';
import type { Asm } from './deck.ts';
import { SHARED_PICS } from './names.ts';
import { AsmHandlePage, AsmLookPage, AsmPartsPage } from './look-pages.tsx';
import { AsmTiles, ItemRow, type AsmCtx } from './parts.tsx';
import { PiecesPage } from './row-pages.tsx';
import { BuiltIns, DeckRows } from './deck-pages.tsx';
import { SetShared } from './set-shared.tsx';
import { pickedPieces } from './targets.ts';

type Page = ComponentType<{ x: AsmCtx }>;

const Parts = ({ x, g }: { x: AsmCtx; g: AsmGroup }) => (
  <>
    {ASM_GROUPS[g].parts.map(([title, ids]) => (
      <AsmTiles key={title} x={x} title={title} ids={ids} />
    ))}
  </>
);

const SPAN = (picked: boolean) =>
  [
    ['all', picked ? 'Přes vybrané' : 'Přes celou'],
    ['range', 'Od kusu do kusu'],
  ] as const;

const SharedPage: Page = ({ x }) => {
  const { s, a } = x;
  const list = sharedParts(s.model, a.id);
  const one = list.find((c) => c.id === assemblyPick(a.id));
  /** Výběr ze seznamu na něm zůstane; díl vybraný v kresbě otevře Nastavit. */
  const pick = (run: () => void) => {
    run();
    openAsmPage(s, a, 'spolecne', 'pridat');
  };
  return (
    <>
      <Tabs
        testid="asm-span"
        label="Přes které kusy díl povede"
        value={spanByPieces(a.id) ? 'range' : 'all'}
        items={SPAN(pickedPieces(x).length > 0)}
        on={(v) => setSpanByPieces(s, a.id, v === 'range')}
      />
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
                pick(() =>
                  e.ctrlKey || e.shiftKey
                    ? toggleAssemblyPick(s, a.id, c.id)
                    : setAssemblyPick(s, a.id, c.id),
                )
              }
              check={{
                testid: `asm-check-${c.mark}`,
                run: () => pick(() => toggleAssemblyPick(s, a.id, c.id)),
              }}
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
      {one?.shared && assemblyPicks(a.id).length === 1 && (
        <SetShared key={one.id} x={x} c={one} b={one.shared} />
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
    <UndersideFields f={assemblyFeet(x.s, x.a)} />
    <MoreFeet
      f={assemblyFeet(x.s, x.a)}
      onAi={() => {
        setPartBrief(x.s, { use: 'noha' });
        openAsmPage(x.s, x.a, 'novyDil', 'pridat');
      }}
    />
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
  vzhled: AsmLookPage,
  uchytky: AsmHandlePage,
  calouneni: SoftPage,
  aidily: AsmPartsPage,
};
