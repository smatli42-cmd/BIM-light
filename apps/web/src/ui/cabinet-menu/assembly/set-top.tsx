// Nastavit u pracovní desky (maketa: Přesahy desky, materiál) a její stránky Rohy, Spoje a Výřezy. Vše příkazy worktop.*
// a cutout.*, stejné jako posílá AI.
import {
  worktopCornerPoints,
  worktopGeometry,
  worktopJointSpan,
  worktopJunctionMarks,
  type Worktop,
} from '@bim-light/core';
import type { ComponentType } from 'preact';
import { useState } from 'preact/hooks';
import { openAsmPage } from '../../../session/assembly-menu.ts';
import { Txt } from '../../cabinet/fields.tsx';
import { Num } from '../../cabinet-panel/fields.tsx';
import { MaterialRow } from '../../item-place/MaterialRow.tsx';
import { choicesFor, cabinetMark, setChoice, type Choice } from '../../worktop/JunctionMarks.tsx';
import { cornerSummary, cutoutSummary, junctionSummary, markTitle } from '../../worktop/worktop-summary.ts';
import { IconAct } from '../MenuHead.tsx';
import { Act, Grid, Note, Row, Section, Tile } from '../parts.tsx';
import { TOP_SETTINGS, TOP_SET_IDS, type TopSetting } from './catalog.ts';
import { CornerMap } from './CornerMap.tsx';
import { topHeight } from './deck.ts';
import { type AsmCtx } from './parts.tsx';
import { Cutouts } from './set-cutouts.tsx';
import { addJoint } from './targets.ts';

interface P {
  x: AsmCtx;
  w: Worktop;
}

const SIDES = [
  ['front', 'Vpředu'],
  ['left', 'Vlevo'],
  ['right', 'Vpravo'],
  ['back', 'Vzadu'],
] as const;

function summary({ x: { s }, w }: P, id: TopSetting): string {
  if (id === 'rohy') return cornerSummary(w);
  if (id === 'vyrezy') return cutoutSummary(w);
  return junctionSummary(s.model, w, worktopGeometry(s.model, w)?.pieces.length ?? 1);
}

const upd = ({ x: { s }, w }: P, p: object) => void s.run('worktop.update', { worktopId: w.id, ...p });

const TopSizes = (q: P) => {
  const {
    x: { s, a },
    w,
  } = q;
  return (
    <Section title="Přesahy desky">
      <div class="cp-row3 cm-vic">
        {SIDES.map(([k, label]) => (
          <Num
            key={k}
            label={label}
            testid={`worktop-overhang-${k}`}
            of={w.id}
            value={w.overhang[k]}
            on={(v) => upd(q, { overhang: { [k]: v } })}
          />
        ))}
        <Num
          label="Tloušťka"
          testid="worktop-thickness"
          of={w.id}
          value={w.thickness}
          on={(thickness) => upd(q, { thickness })}
        />
        <Num
          label="Výška hrany"
          testid="worktop-height"
          of={w.id}
          value={topHeight(s.model, w)}
          on={(height) => s.run('assembly.setSize', { assemblyId: a.id, worktopId: w.id, height })}
        />
      </div>
    </Section>
  );
};

export function SetTop({ x, w }: P) {
  const { s, a } = x;
  return (
    <>
      <TopSizes x={x} w={w} />
      <Junctions x={x} w={w} />
      <MaterialRow
        s={s}
        testid="worktop-material"
        label="Deska"
        value={w.materialId}
        on={(materialId) => upd({ x, w }, { materialId })}
      />
      <div>
        {TOP_SET_IDS.map((id) => (
          <Row
            key={id}
            testid={`cm-set-${id}`}
            name={TOP_SETTINGS[id][0]}
            pic={TOP_SETTINGS[id][1]}
            note={summary({ x, w }, id)}
            run={() => openAsmPage(s, a, id, 'nastavit')}
          />
        ))}
      </div>
      <div class="cp-row2">
        <Txt label="Označení" testid="worktop-mark" value={w.mark} on={(mark) => upd({ x, w }, { mark })} />
        <Txt label="Název" testid="worktop-name" value={w.name} on={(name) => upd({ x, w }, { name })} />
      </div>
    </>
  );
}

function Corners({ x: { s, a }, w }: P) {
  const [pick, setPick] = useState(0);
  const list = worktopCornerPoints(s.model, w);
  const c = list[pick] ?? list[0];
  const set = (corners: object | null) => void s.run('worktop.setCorners', { worktopId: w.id, corners });
  if (!c) return <Note>Deska nemá skříňky, rohy nejde určit.</Note>;
  const at = list.indexOf(c);
  return (
    <>
      <CornerMap m={s.model} a={a} w={w} pick={at} on={setPick} />
      <Section title={`Roh ${at + 1}`}>
        <div class="cp-row3">
          <Num
            label="Poloměr"
            testid="top-radius"
            of={`${w.id}/${at}`}
            value={c.radius}
            on={(radius) => set([{ at: c.at, radius }])}
          />
        </div>
      </Section>
      <Note>Klikněte na roh v obrázku. Přední hrana je dole, 0 = ostrý roh.</Note>
      {!!w.corners?.length && (
        <Act testid="top-corners-sharp" run={() => set(null)}>
          Všechny rohy ostré
        </Act>
      )}
    </>
  );
}

const CHOICE_PIC = { none: 'deskaVol', miter: 'spojP', butt: 'spojT' } as const;
const CHOICE_NAME = (c: Choice, both: boolean): [string, string] =>
  c.kind === 'none'
    ? ['Bez spoje', 'jeden kus']
    : c.kind === 'miter'
      ? ['Na pokos', '']
      : ['Na tupo', both ? (c.other ? 'končí druhá řada' : 'končí tahle řada') : ''];

/** Spoje v rohu a v T: volby jsou hned po výběru desky, na stránce Spoje i s půdorysem. */
function Junctions({ x: { s }, w }: P) {
  const marks = worktopJunctionMarks(s.model, w);
  return (
    <>
      {marks.map((k) => (
        <Section
          key={`${k.cabinetId}${k.end}`}
          title={`${markTitle(k.shape)}, řada od ${cabinetMark(s, k.cabinetId)}`}
        >
          <Grid>
            {choicesFor(k).map((c) => {
              const [name, note] = CHOICE_NAME(c, k.shape === 'L');
              const id = `${c.kind}${c.other ? '-other' : ''}`;
              return (
                <Tile
                  key={id}
                  testid={`top-junction-${k.cabinetId}-${k.end}-${id}`}
                  name={name}
                  note={note}
                  pic={CHOICE_PIC[c.kind]}
                  on={c.on(k)}
                  run={() => setChoice(s, w, k, c)}
                />
              );
            })}
          </Grid>
        </Section>
      ))}
    </>
  );
}

/** Rovné spoje: vzdálenost od levého konce desky, křížek spoj zruší. */
function Joints({ x: { s }, w }: P) {
  const all = [...w.joints].sort((p, q) => p - q);
  const set = (joints: number[]) =>
    void s.run('worktop.update', { worktopId: w.id, joints: [...joints].sort((p, q) => p - q) });
  return (
    <Section title="Spoj v řadě">
      {all.map((v, i) => (
        <div class="cm-spoj" key={i}>
          <Num
            label={`Spoj ${i + 1} od levého konce`}
            testid={`top-joint-${i + 1}`}
            of={w.id}
            value={v}
            on={(n) => set(all.map((q, j) => (j === i ? n : q)))}
          />
          <IconAct
            testid={`top-joint-${i + 1}-x`}
            icon="close"
            label={`Zrušit spoj ${i + 1}`}
            run={() => set(all.filter((_, j) => j !== i))}
          />
        </div>
      ))}
      <div class="cm-tlac cm-pod">
        <Act testid="top-joint-add" run={() => void addJoint(s, w)}>
          Přidat spoj
        </Act>
      </div>
      <Note>
        Deska je dlouhá {Math.round(worktopJointSpan(s.model, w)).toLocaleString('cs-CZ')} mm. Nový spoj
        přijde do půlky nejdelšího kusu.
      </Note>
    </Section>
  );
}

const Joins = (p: P) => (
  <>
    <CornerMap m={p.x.s.model} a={p.x.a} w={p.w} />
    <Junctions {...p} />
    <Joints {...p} />
  </>
);

export const TOP_PAGES: Readonly<Record<TopSetting, ComponentType<P>>> = {
  rohy: Corners,
  spoje: Joins,
  vyrezy: Cutouts,
};
