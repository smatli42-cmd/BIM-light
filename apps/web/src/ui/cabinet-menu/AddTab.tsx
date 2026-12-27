// Záložka Přidat (maketa 1.1, 1.2, 1.4): přehled skupin, otevřená skupina, výsledky hledání, nebo jen to, co patří
// k vybrané věci.
import { pickedSpacesOf } from '../../session/cabinet-board.ts';
import { menuOf, openMenuPage, pickKindOf } from '../../session/cabinet-menu.ts';
import {
  CATALOG,
  GROUPS,
  isGroup,
  menuKind,
  OFFERS,
  ROW_FNS,
  SETTINGS,
  SUB_NAMES,
  type GroupId,
  type SubId,
} from './catalog.ts';
import type { MenuCtx } from './ctx.ts';
import { GroupPage, SUB_PAGES } from './groups/index.tsx';
import { BaseKinds } from './groups/table.tsx';
import { dropPick } from './MenuHead.tsx';
import { Act, Fn, Fns, Glyph, Grid, GroupTile, Note, Row, Section } from './parts.tsx';
import { searchFns, searchSettings } from './search.ts';
import { usable } from './targets.ts';

function Results({ x, query }: { x: MenuCtx; query: string }) {
  const found = searchFns(x.s, x.c, query);
  const rows = searchSettings(query);
  if (!found.length && !rows.length)
    return <Note>Nic takového tu není. Zkuste „police“, „polštář“ nebo „noha“.</Note>;
  return (
    <>
      <Grid>
        {found.map((f) => (
          <Fn key={f.id} x={x} id={f.id} note={GROUPS[f.group].name} />
        ))}
      </Grid>
      <div>
        {rows.map((id) => (
          <Row
            key={id}
            testid={`cm-found-${id}`}
            name={SETTINGS[id][0]}
            pic={SETTINGS[id][1]}
            note="Nastavit"
            run={() => openMenuPage(x.s, x.c, id, 'nastavit')}
          />
        ))}
      </div>
    </>
  );
}

/** Co jde připojit k vybrané věci; skupiny jen ty, které kus má. */
function Offers({ x }: { x: MenuCtx }) {
  const kind = pickKindOf(x.c);
  if (!kind) return null;
  const o = OFFERS[kind];
  const groups = o.groups.filter((g) => CATALOG[menuKind(x.c)].includes(g));
  // Víc vybraných přihrádek: nejdřív to, co se dělá s nimi dohromady.
  const many = kind === 'prihradka' && pickedSpacesOf(x.c.id).length > 1;
  const fns = many ? o.fns.filter((id) => !(ROW_FNS as readonly string[]).includes(id)) : o.fns;
  const any = fns.some((id) => usable(x, id));
  return (
    <>
      {many && <Fns x={x} title="Vybrané přihrádky" ids={ROW_FNS} />}
      {any ? <Fns x={x} title={o.title} ids={fns} /> : <Note>K tomuhle dílu se nic nepřipojuje.</Note>}
      {o.more && <Fns x={x} title={o.more[0]} ids={o.more[1]} />}
      {groups.length > 0 && (
        <Section title="Další na stejné místo">
          <Grid>
            {groups.map((g) => (
              <GroupTile key={g} x={x} g={g} />
            ))}
          </Grid>
        </Section>
      )}
      <Act full testid="cm-all" run={() => dropPick(x)}>
        Všechno, co jde přidat
      </Act>
    </>
  );
}

/** Šipka zpět s názvem otevřené stránky; ze stránky ve skupině zpět do ní. */
export const Back = ({ x, name, to = null }: { x: MenuCtx; name: string; to?: string | null }) => (
  <button type="button" class="cp-b cm-zpet" data-testid="cm-back" onClick={() => openMenuPage(x.s, x.c, to)}>
    <Glyph d="back" />
    {name}
  </button>
);

/** Skupina, do které podstránka patří. */
const PARENT: Readonly<Record<SubId, GroupId>> = {
  podProfil: 'podnoz',
  posuvne: 'cela',
  ohyby: 'desky',
  lamely: 'desky',
  profil: 'desky',
  vyrezy: 'desky',
  hrany: 'desky',
  novyDil: 'aidily',
  predmety: 'kovani',
};
/** Předměty jsou u stolu, pultu a volné desky v Doplňcích desky. */
const parentOf = (x: MenuCtx, page: SubId) =>
  page === 'predmety' && CATALOG[menuKind(x.c)].includes('doplnky') ? 'doplnky' : PARENT[page];
const isSub = (id: string | null): id is SubId => !!id && id in SUB_NAMES;

export function AddTab({ x }: { x: MenuCtx }) {
  const { page, query } = menuOf(x.c);
  const picked = pickKindOf(x.c);
  if (query && !page && !picked) return <Results x={x} query={query} />;
  if (isSub(page)) {
    const Body = SUB_PAGES[page];
    return (
      <>
        <Back x={x} name={SUB_NAMES[page]} to={picked ? null : parentOf(x, page)} />
        <Body x={x} />
      </>
    );
  }
  const all = CATALOG[menuKind(x.c)];
  // V široké podobě je seznam skupin vlevo vždy vidět, takže vpravo je otevřená první skupina.
  const g = isGroup(page) ? page : x.wide && !picked ? all[0] : null;
  if (g)
    return (
      <>
        {x.wide ? <h3 class="cm-nazev">{GROUPS[g].name}</h3> : <Back x={x} name={GROUPS[g].name} />}
        <GroupPage x={x} g={g} />
      </>
    );
  if (picked) return <Offers x={x} />;
  const groups = (
    <Grid kind="kat">
      {all.map((id) => (
        <GroupTile key={id} x={x} g={id} />
      ))}
    </Grid>
  );
  if (!x.c.table) return groups;
  // U stolu je druh podnože hned vidět (připomínka uživatele 2026-12-26 / nohy 5).
  return (
    <>
      <BaseKinds x={x} title="Podnož: vyberte druh" />
      <Section title="Další nastavení a doplňky">{groups}</Section>
    </>
  );
}
