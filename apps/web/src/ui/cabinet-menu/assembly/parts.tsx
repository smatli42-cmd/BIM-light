// Stavební kousky panelu sestavy: dlaždice funkce, mřížka funkcí, šipka zpět a řádek s křížkem. Vzhled je stejný jako
// v panelu skříně (parts.tsx).
import type { ComponentChildren } from 'preact';
import type { FurnitureAssembly, Id } from '@bim-light/core';
import { asmMenuOf, openAsmPage } from '../../../session/assembly-menu.ts';
import type { Session } from '../../../session/session.ts';
import type { FnText } from '../fn-texts.ts';
import { IconAct } from '../MenuHead.tsx';
import { Glyph, Grid, releaseKeys, Section, Tile } from '../parts.tsx';
import { Pic } from '../Pic.tsx';
import { ASM_FN, ASM_GROUPS, type AsmFn, type AsmGroup } from './catalog.ts';
import { ASM_TARGETS, runFn } from './targets.ts';

export interface AsmCtx {
  readonly s: Session;
  readonly a: FurnitureAssembly;
  /** Široká podoba: seznam skupin vlevo. */
  readonly wide: boolean;
}

export const asmPic = (id: AsmFn) => (ASM_FN[id] as FnText).pic ?? id;

export function AsmTile({ x, id, note }: { x: AsmCtx; id: AsmFn; note?: string }) {
  const t: FnText = ASM_FN[id];
  return (
    <Tile
      testid={`cm-fn-${id}`}
      name={t.name}
      note={note ?? t.note}
      pic={asmPic(id)}
      on={ASM_TARGETS[id].on?.(x)}
      run={() => runFn(x, id)}
    />
  );
}

export function AsmTiles({ x, title, ids }: { x: AsmCtx; title?: string; ids: readonly AsmFn[] }) {
  if (!ids.length) return null;
  return (
    <Section title={title}>
      <Grid>
        {ids.map((id) => (
          <AsmTile key={id} x={x} id={id} />
        ))}
      </Grid>
    </Section>
  );
}

export const AsmGroupTile = ({ x: { s, a }, g }: { x: AsmCtx; g: AsmGroup }) => (
  <Tile
    testid={`cm-group-${g}`}
    name={ASM_GROUPS[g].name}
    pic={ASM_GROUPS[g].pic}
    run={() => openAsmPage(s, a, g, 'pridat')}
  />
);

/** Šipka zpět s názvem stránky; v široké podobě jen nadpis, pokud stránka není uvnitř skupiny. */
export function AsmBack(p: { x: AsmCtx; name: string; to?: AsmGroup | null }) {
  const { s, a, wide } = p.x;
  if (wide && !p.to) return <h3 class="cm-nazev">{p.name}</h3>;
  return (
    <button
      type="button"
      class="cp-b cm-zpet"
      data-testid="cm-back"
      onClick={() => openAsmPage(s, a, p.to ?? null, asmMenuOf(s, a).tab)}
    >
      <Glyph d="back" />
      {p.name}
    </button>
  );
}

/** Řádek seznamu s obrázkem, souhrnem a křížkem. */
export function ItemRow(p: {
  testid: string;
  name: string;
  note?: string | undefined;
  pic: string | ComponentChildren;
  on?: boolean;
  run: (e: MouseEvent) => void;
  /** Kus sestavy: dvojklik na řádek ho otevře (AssemblyMenu). */
  piece?: Id;
  drop?: { readonly label: string; readonly run: () => void };
  /** Zaškrtávací pole vlevo: přidá řádek k výběru nebo ho ubere bez klávesy. */
  check?: { readonly testid: string; readonly run: () => void };
}) {
  return (
    <div class="cm-polozka">
      {p.check && (
        <input
          type="checkbox"
          data-testid={p.check.testid}
          aria-label={`Vybrat i ${p.name}`}
          title="Přidat k výběru"
          checked={p.on}
          onClick={(e) => {
            releaseKeys(e);
            p.check?.run();
          }}
        />
      )}
      <button
        type="button"
        class="cp-b cm-rad"
        data-testid={p.testid}
        aria-pressed={p.on}
        onClick={p.run}
        data-piece={p.piece}
      >
        {typeof p.pic === 'string' ? <Pic name={p.pic} plain={p.pic.startsWith('d_')} /> : p.pic}
        <span>
          <b>{p.name}</b>
          {p.note && <small>{p.note}</small>}
        </span>
        {!p.drop && <Glyph d="next" />}
      </button>
      {p.drop && <IconAct testid={`${p.testid}-x`} label={p.drop.label} icon="close" run={p.drop.run} />}
    </div>
  );
}
