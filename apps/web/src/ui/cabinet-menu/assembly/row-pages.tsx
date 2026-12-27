// Kusy sestavy: seznam v pořadí řady (klik vybere, Ctrl / Shift nebo zaškrtnutí přidá, dvojklik otevře, křížek vyjme), pod
// ním pole vybraného kusu nebo co natáhnout přes víc kusů, a stránky přidání –
// nová skříňka do řady, skříň z půdorysu, připojení jiné sestavy.
import { joinCandidates, orderedMembers, shownName, type Cabinet, type Id } from '@bim-light/core';
import type { ComponentType } from 'preact';
import { useState } from 'preact/hooks';
import { asmKind, openAsmPage } from '../../../session/assembly-menu.ts';
import { addingTo, startAdding, stopAdding } from '../../../session/assembly-add.ts';
import {
  assemblyPicks,
  dropAssemblyPick,
  setAssemblyPick,
  toggleAssemblyPick,
} from '../../../session/assembly-editor.ts';
import { Num } from '../../cabinet-panel/fields.tsx';
import { Act, Grid, Note, Row, Section, Tabs, Tile } from '../parts.tsx';
import { ASM_OFFERS, type AsmSub } from './catalog.ts';
import { AsmNewPart } from './look-pages.tsx';
import { markIn, piecePic, pieceSize } from './names.ts';
import { AsmTiles, ItemRow, type AsmCtx } from './parts.tsx';
import { SetPiece } from './set-piece.tsx';
import { pickedPieces } from './targets.ts';

type Page = ComponentType<{ x: AsmCtx }>;

function PieceRow({ x: { s, a }, c }: { x: AsmCtx; c: Cabinet }) {
  const on = assemblyPicks(a.id).includes(c.id);
  const mark = markIn(s.model, a, c);
  /** Široký panel ukazuje seznam i bez otevřené stránky; po výběru na něm zůstane taky. */
  const pick = (run: () => void) => {
    run();
    openAsmPage(s, a, 'kusy', 'pridat');
  };
  const drop = () => {
    if (s.run('assembly.removeMember', { assemblyId: a.id, memberIds: [c.id] }).ok)
      dropAssemblyPick(s, a.id, c.id);
  };
  return (
    <ItemRow
      testid={`asm-row-${mark}`}
      name={shownName(s.model, c) || mark}
      note={`${mark}, ${pieceSize(c)}`}
      pic={piecePic(s.model, c)}
      on={on}
      run={(e) =>
        pick(() =>
          e.ctrlKey || e.shiftKey
            ? toggleAssemblyPick(s, a.id, c.id)
            : setAssemblyPick(s, a.id, on ? null : c.id),
        )
      }
      piece={c.id}
      check={{ testid: `asm-check-${mark}`, run: () => pick(() => toggleAssemblyPick(s, a.id, c.id)) }}
      drop={{ label: 'Vyjmout ze sestavy', run: drop }}
    />
  );
}

/** Pod seznamem: pole jediného vybraného kusu, u víc kusů co přes ně natáhnout. */
function PickedPieces({ x }: { x: AsmCtx }) {
  const { s, a } = x;
  const kind = asmKind(s, a);
  if (kind === 'vice') return <AsmTiles x={x} title={ASM_OFFERS.vice.title} ids={ASM_OFFERS.vice.fns} />;
  const c = kind === 'kus' && s.model.cabinets[assemblyPicks(a.id)[0] ?? ''];
  return c ? <SetPiece key={c.id} x={x} c={c} /> : null;
}

export const PiecesPage: Page = ({ x }) => (
  <>
    <AsmTiles x={x} title="Přidat" ids={['pridatKus', 'existS', 'sloucitS']} />
    <Section title="Pořadí v řadě">
      {orderedMembers(x.s.model, x.a).map((c) => (
        <PieceRow key={c.id} x={x} c={c} />
      ))}
    </Section>
    <Note>Zaškrtnutím nebo s Ctrl vyberete víc kusů. Dvojklik kus otevře.</Note>
    <PickedPieces x={x} />
  </>
);

/** Skříňky, které se do řady přidávají nejčastěji. */
const TEMPLATES = [
  ['kitchen-base', 'Kuchyňská spodní', 'd_kuchS'],
  ['kitchen-sink', 'Pod dřez', 'd_drez'],
  ['kitchen-upper', 'Kuchyňská horní', 'd_kuchH'],
  ['doors', 'S dvířky', 'd_dvirka'],
  ['wardrobe', 'Šatní', 'd_satni'],
  ['chest', 'Komoda', 'd_komoda'],
  ['open-back', 'Regál', 'd_regal'],
] as const;
const SIDES = [
  ['left', 'Vlevo'],
  ['right', 'Vpravo'],
] as const;

const NewPiece: Page = ({ x }) => {
  const { s, a } = x;
  const [width, setWidth] = useState(600);
  const [side, setSide] = useState<'left' | 'right'>('right');
  const near = s.model.cabinets[pickedPieces(x)[0] ?? ''];
  const add = (template: string) => {
    const nextTo = near && { nextTo: near.id };
    const r = s.run('assembly.addCabinet', { assemblyId: a.id, template, width, side, ...nextTo });
    if (r.ok) setAssemblyPick(s, a.id, r.created[0] as Id);
  };
  return (
    <>
      <Section title={near ? `Vedle kusu ${markIn(s.model, a, near)}` : 'Kam přijde'}>
        <Tabs testid="asm-new-side" label="Strana" value={side} items={SIDES} on={setSide} />
        <div class="cp-row3">
          <Num label="Šířka" testid="asm-new-width" value={width} on={setWidth} />
        </div>
      </Section>
      <Section title="Klik ji vloží">
        <Grid>
          {TEMPLATES.map(([key, name, pic]) => (
            <Tile key={key} testid={`asm-new-${key}`} name={name} pic={pic} run={() => add(key)} />
          ))}
        </Grid>
      </Section>
      <Note>
        {near ? '' : 'Bez vybraného kusu přijde za poslední spodní skříňku. '}
        Výšku, hloubku a sokl vezme od souseda, kusy za ní se odsunou a pracovní deska se protáhne. Horní
        skříňka přijde do horní řady.
      </Note>
    </>
  );
};

const FromPlan: Page = ({ x: { s, a } }) => {
  const list = joinCandidates(s.model, a).cabinets;
  const picking = addingTo(s) === a.id;
  return (
    <>
      <Act
        full
        testid="asm-join-pick"
        on={picking}
        run={() => (picking ? stopAdding(s) : startAdding(s, a.id))}
      >
        Ukázat klikem v půdorysu
      </Act>
      <Section title="Volné skříně na podlaží">
        {list.map((c) => (
          <Row
            key={c.id}
            testid={`asm-join-${c.id}`}
            name={c.name || c.mark}
            note={`${c.mark}, ${pieceSize(c)}`}
            pic={piecePic(s.model, c)}
            run={() => {
              if (s.run('assembly.addMember', { assemblyId: a.id, memberIds: [c.id] }).ok)
                setAssemblyPick(s, a.id, c.id);
            }}
          />
        ))}
        {!list.length && <Note>Na podlaží není žádná volná skříň.</Note>}
      </Section>
      <Note>Skříň zůstane stát, kde je. Nejblíž k sestavě je první.</Note>
    </>
  );
};

const JoinPage: Page = ({ x: { s, a } }) => {
  const list = joinCandidates(s.model, a).assemblies;
  return (
    <>
      {list.map((o) => (
        <Row
          key={o.id}
          testid={`asm-merge-${o.id}`}
          name={o.name || o.mark}
          note={o.mark}
          pic="d_sestava"
          run={() => s.run('assembly.create', { memberIds: [a.id, o.id] })}
        />
      ))}
      <Note>
        {list.length
          ? `Vybraná sestava se vlije do ${a.mark} i se společnými díly a deskami.`
          : 'Na podlaží není žádná jiná sestava.'}
      </Note>
    </>
  );
};

export const SUB_BODIES: Readonly<Record<AsmSub, Page>> = {
  novaSkrinka: NewPiece,
  zPudorysu: FromPlan,
  sestavy: JoinPage,
  novyDil: AsmNewPart,
};
