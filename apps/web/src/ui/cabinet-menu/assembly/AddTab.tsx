// Záložka Přidat v editoru sestavy (maketa KATALOG.sestava): skupiny, jejich funkce a seznamy toho, co v sestavě už je,
// výsledky hledání, nebo jen to, co patří k vybrané věci.
import { asmKind, asmMenuOf } from '../../../session/assembly-menu.ts';
import { plain } from '../search.ts';
import { Act, Grid, Note, Section } from '../parts.tsx';
import {
  ASM_CATALOG,
  ASM_FN,
  ASM_GROUPS,
  ASM_OFFERS,
  ASM_PARENT,
  ASM_SUBS,
  ASM_WORDS,
  isAsmGroup,
  isAsmSub,
  type AsmFn,
  type AsmGroup,
} from './catalog.ts';
import { ASM_PAGES } from './group-pages.tsx';
import { dropAsmPick } from './Head.tsx';
import { AsmBack, AsmGroupTile, AsmTile, AsmTiles, type AsmCtx } from './parts.tsx';
import { SUB_BODIES } from './row-pages.tsx';
import type { FnText } from '../fn-texts.ts';

/** Funkce, která název, poznámku, skupinu nebo běžné slovo začíná každým slovem dotazu. */
export function searchAsm(query: string): { id: AsmFn; group: AsmGroup }[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const out = new Map<AsmFn, AsmGroup>();
  for (const g of ASM_CATALOG)
    for (const id of ASM_GROUPS[g].parts.flatMap(([, ids]) => ids)) {
      const t: FnText = ASM_FN[id];
      const text = plain([t.name, t.note ?? '', ASM_WORDS[id] ?? '', ASM_GROUPS[g].name].join(' ')).split(
        /\s+/,
      );
      if (words.length && words.every((w) => text.some((x) => x.startsWith(w))) && !out.has(id))
        out.set(id, g);
    }
  return [...out].map(([id, group]) => ({ id, group }));
}

function Results({ x, query }: { x: AsmCtx; query: string }) {
  const found = searchAsm(query);
  if (!found.length) return <Note>Nic takového tu není. Zkuste „sokl“, „deska“ nebo „skříňka“.</Note>;
  return (
    <Grid>
      {found.map((f) => (
        <AsmTile key={f.id} x={x} id={f.id} note={ASM_GROUPS[f.group].name} />
      ))}
    </Grid>
  );
}

function Offers({ x }: { x: AsmCtx }) {
  const kind = asmKind(x.s, x.a);
  if (!kind) return null;
  const o = ASM_OFFERS[kind];
  return (
    <>
      {o.fns.length ? (
        <AsmTiles x={x} title={o.title} ids={o.fns} />
      ) : (
        <Note>K tomuhle dílu se nic nepřipojuje.</Note>
      )}
      {o.groups.length > 0 && (
        <Section title="Další na stejné místo">
          <Grid>
            {o.groups.map((g) => (
              <AsmGroupTile key={g} x={x} g={g} />
            ))}
          </Grid>
        </Section>
      )}
      <Act full testid="cm-all" run={() => dropAsmPick(x)}>
        Všechno, co jde přidat
      </Act>
    </>
  );
}

export function AsmAddTab({ x }: { x: AsmCtx }) {
  const { page, query } = asmMenuOf(x.s, x.a);
  const picked = asmKind(x.s, x.a);
  if (query && !page && !picked) return <Results x={x} query={query} />;
  if (isAsmSub(page)) {
    const Body = SUB_BODIES[page];
    return (
      <>
        <AsmBack x={x} name={ASM_SUBS[page]} to={picked && page !== 'novyDil' ? null : ASM_PARENT[page]} />
        <Body x={x} />
      </>
    );
  }
  const g = isAsmGroup(page) ? page : x.wide && !picked ? 'kusy' : null;
  if (g) {
    const Body = ASM_PAGES[g];
    return (
      <>
        <AsmBack x={x} name={ASM_GROUPS[g].name} />
        <Body x={x} />
      </>
    );
  }
  if (picked) return <Offers x={x} />;
  return (
    <Grid kind="kat">
      {ASM_CATALOG.map((id) => (
        <AsmGroupTile key={id} x={x} g={id} />
      ))}
    </Grid>
  );
}
