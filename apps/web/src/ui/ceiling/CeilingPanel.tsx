// Panel podhledu místo info boxu (docs/navrh-podhledy.md 5): nástroj Podhled, jeden vybraný podhled, nebo víc podhledů
// najednou. Stejné díly jako schválený levý panel nábytku.
import {
  dormerOf,
  dormerPart,
  solvedCeiling,
  type Ceiling,
  type CeilingSolved,
  type Fixture,
} from '@bim-light/core';
import { deleteCeilings } from '../../session/ceiling-state.ts';
import { openEdgeOf } from '../../session/ceiling-edge.ts';
import { openLevelPage } from '../../session/ceiling-level.ts';
import { wordsOf } from '../../session/ceiling-words.ts';
import { pickedFixtures } from '../../session/ceiling-fixture.ts';
import { ComposeDormer } from '../dormer/ComposeDormer.tsx';
import type { Session } from '../../session/session.ts';
import { isCreateTool, showsSelection } from '../infobox/InfoContent.tsx';
import { Act } from '../cabinet-menu/parts.tsx';
import { HeightFields, TypeTiles } from './fields.tsx';
import { FixturePage } from './FixturePage.tsx';
import { NewCeiling } from './NewCeiling.tsx';
import { WholePic } from './pics.tsx';
import { heightParams } from './Levels.tsx';
import { SetCeiling } from './SetCeiling.tsx';
import '../../styles/cabinet-panel.css';
import '../../styles/cabinet-fields.css';
import '../../styles/cabinet-menu.css';
import '../../styles/cabinet-menu-parts.css';
import '../../styles/cabinet-menu-pics.css';
import '../../styles/cabinet-menu-new.css';
import '../../styles/ceiling.css';
import '../../styles/ceiling-edge.css';
import '../../styles/ceiling-fixture.css';
import '../../styles/ceiling-words.css';

type Shown = 'new' | readonly Ceiling[] | { readonly fixtures: readonly Fixture[] };

/** Co panel ukáže; null = info box patří něčemu jinému. */
export function ceilingPanel(s: Session): Shown | null {
  if (s.tool.id === 'ceiling') return 'new';
  if (!showsSelection(s) || isCreateTool(s.tool.id)) return null;
  const fixtures = pickedFixtures(s);
  if (fixtures) return { fixtures };
  const list = s.selection.of('ceilingIds').flatMap((id) => s.model.ceilings[id] ?? []);
  return list.length && list.length === s.selection.ids().length ? list : null;
}

/** Společná hodnota, nebo null, když se liší. */
const common = <V,>(list: readonly V[]): V | null =>
  list.every((v) => v === list[0]) ? (list[0] ?? null) : null;

/** Víc podhledů: společná výška, skladba a smazání. */
function Several({ s, list }: { s: Session; list: readonly CeilingSolved[] }) {
  const ceilingIds = list.map((x) => x.ceiling.id);
  const set = (p: Record<string, unknown>) => s.run('ceiling.update', { ceilingIds, ...p });
  return (
    <>
      <header class="cm-hd">
        <WholePic />
        <div>
          <h2 data-testid="infobox-title">Podhledy</h2>
          <p>{`vybráno: ${list.length}`}</p>
        </div>
      </header>
      <div class="cm-in">
        <HeightFields
          clear={common(list.map((x) => x.bottom - x.floor))}
          drop={common(list.map((x) => x.structure - x.bottom))}
          of={ceilingIds.join()}
          on={(h) => set(heightParams(h))}
        />
        <TypeTiles
          s={s}
          title="Skladba"
          value={common(list.map((x) => x.type.id))}
          on={(t) => set({ typeId: t.ref })}
        />
        <Act testid="ceiling-delete" run={() => deleteCeilings(s, ceilingIds)}>
          Smazat podhledy
        </Act>
      </div>
    </>
  );
}

function Body({ s, shown }: { s: Session; shown: Shown }) {
  if (shown === 'new') return <NewCeiling s={s} />;
  if ('fixtures' in shown) return <FixturePage s={s} list={shown.fixtures} />;
  const list = shown.flatMap((c) => solvedCeiling(s.model, c.id) ?? []);
  const [one] = list;
  if (!one) return null;
  return list.length > 1 ? (
    <Several s={s} list={list} />
  ) : (
    <SetCeiling key={one.ceiling.id} s={s} c={one.ceiling} type={one.type} solved={one} />
  );
}

/** Která stránka je otevřená: nová začíná nahoře, ne v místě, kam byl odrolovaný seznam. */
function pageKey(s: Session, shown: Shown): string {
  if (shown !== 'new' && 'fixtures' in shown)
    return shown.fixtures.length > 1 ? 'row' : (shown.fixtures[0]?.el.id ?? 'row');
  if (shown === 'new' || !shown[0]) return 'new';
  const edge = openEdgeOf(s, shown[0]);
  if (!edge) return openLevelPage(s)?.levelId ?? (wordsOf(s, shown[0]) ? 'words' : 'whole');
  return edge.kind === 'wall' ? edge.wallId : `${edge.a}|${edge.b}`;
}

/** Rovný podhled vikýře: výšku a zapnutí má vikýř, odsud na něj jde přejít. */
function DormerLink({ s, shown }: { s: Session; shown: Shown }) {
  const own = Array.isArray(shown) && shown.length === 1 ? (shown[0] as { id: string }) : undefined;
  const d = own && dormerOf(s.model, own.id);
  const part = d && (dormerPart(s.model, d, 'front') ?? dormerPart(s.model, d, 'roof'));
  if (!part) return null;
  const key = part.category === 'wall' ? 'wallIds' : 'roofIds';
  return (
    <p class="muted" data-testid="ceiling-dormer">
      Podhled patří vikýři, světlou výšku nastavíš u něj.{' '}
      <button
        data-testid="ceiling-dormer-open"
        onClick={() => (s.selection.only(key, [part.id]), s.changed())}
      >
        Nastavení vikýře
      </button>
    </p>
  );
}

export const CeilingPanel = ({ s, shown }: { s: Session; shown: Shown }) => (
  <aside key={pageKey(s, shown)} class="infobox panel cab-editor-props cab-r7-panel" data-testid="infobox">
    <div class="cm cp cl" data-testid="ceiling-panel">
      <DormerLink s={s} shown={shown} />
      <ComposeDormer s={s} />
      <Body s={s} shown={shown} />
    </div>
  </aside>
);

/** Podhledy ve výběru s jinými prvky: panel druhu je jen odkaz, vlastnosti ukáže samotný výběr podhledů. */
export function CeilingsPanel({ s }: { s: Session }) {
  const ids = s.selection.of('ceilingIds');
  if (!ids.length) return null;
  return (
    <section data-testid="sel-ceilings">
      <h2>{ids.length > 1 ? `Podhledy (${ids.length})` : 'Podhled'}</h2>
      <button data-testid="sel-ceilings-only" onClick={() => s.selection.only('ceilingIds', ids)}>
        Vybrat jen podhled
      </button>
    </section>
  );
}
