// Kusy sestavy: seznam v pořadí řady (klik vybere, Ctrl / Shift přidá, dvojklik otevře, křížek vyjme) a stránky přidání –
// nová skříňka do řady, skříň z půdorysu, připojení jiné sestavy.
import { joinCandidates, orderedMembers, type Cabinet, type Id } from '@bim-light/core';
import type { ComponentType } from 'preact';
import { useState } from 'preact/hooks';
import { startAdding } from '../../../session/assembly-add.ts';
import {
  assemblyPicks,
  dropAssemblyPick,
  openAssemblyPiece,
  setAssemblyPick,
  toggleAssemblyPick,
} from '../../../session/assembly-editor.ts';
import { Num } from '../../cabinet-panel/fields.tsx';
import { Act, Grid, Note, Row, Section, Tabs, Tile } from '../parts.tsx';
import type { AsmSub } from './catalog.ts';
import { AsmNewPart } from './look-pages.tsx';
import { markIn, piecePic, pieceSize } from './names.ts';
import { AsmTiles, ItemRow, type AsmCtx } from './parts.tsx';
import { pickedPieces } from './targets.ts';

type Page = ComponentType<{ x: AsmCtx }>;

function PieceRow({ x: { s, a }, c }: { x: AsmCtx; c: Cabinet }) {
  const on = assemblyPicks(a.id).includes(c.id);
  const mark = markIn(s.model, a, c);
  const drop = () => {
    if (s.run('assembly.removeMember', { assemblyId: a.id, memberIds: [c.id] }).ok)
      dropAssemblyPick(s, a.id, c.id);
  };
  return (
    <ItemRow
      testid={`asm-row-${mark}`}
      name={c.name || mark}
      note={`${mark}, ${pieceSize(c)}`}
      pic={piecePic(s.model, c)}
      on={on}
      run={(e) =>
        e.ctrlKey || e.shiftKey
          ? toggleAssemblyPick(s, a.id, c.id)
          : setAssemblyPick(s, a.id, on ? null : c.id)
      }
      open={() => openAssemblyPiece(s, c.id)}
      drop={{ label: 'Vyjmout ze sestavy', run: drop }}
    />
  );
}

export const PiecesPage: Page = ({ x }) => (
  <>
    <AsmTiles x={x} title="Přidat" ids={['pridatKus', 'existS', 'sloucitS']} />
    <Section title="Pořadí v řadě">
      {orderedMembers(x.s.model, x.a).map((c) => (
        <PieceRow key={c.id} x={x} c={c} />
      ))}
    </Section>
    <Note>Klik kus vybere: v Nastavit ho posunete doleva nebo doprava. Dvojklik ho otevře.</Note>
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
  return (
    <>
      <Act full testid="asm-join-pick" run={() => startAdding(s, a.id)}>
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
