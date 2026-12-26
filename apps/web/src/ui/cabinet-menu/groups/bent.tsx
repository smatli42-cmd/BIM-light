// Ohýbaná deska (Desky a tvary): jde podle obrysu vodorovné desky po vybraných hranách i jen části hrany, nebo po nakreslené
// dráze. Hotová deska ukáže kusy s poloměry a mění se na místě.
import {
  BEND_KINDS,
  BEND_NAMES,
  bentPieces,
  boardOutlineEdges,
  type BentBoard,
  type Board,
  type Cabinet,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { editBentPath } from '../../../session/board-shape.ts';
import { Check, Num, Select } from '../../cabinet-panel/fields.tsx';
import { pickedBoard, type MenuCtx } from '../ctx.ts';
import { Act, Note, Section, Stepper } from '../parts.tsx';
import { EdgeRangePick, type EdgeRange } from './edge-pick.tsx';

const mm = (v: number) => Math.round(v).toLocaleString('cs-CZ');
const KINDS = BEND_KINDS.map((k) => [k, BEND_NAMES[k]] as const);
const flats = (c: Cabinet) => c.boards.filter((b) => b.orientation === 'flat');

/** Výchozí úsek: oblouk s hranami kolem něj, bez oblouku přední hrana; čelo 25 mm za hranou desky. */
function startRange(b: Board): EdgeRange {
  const edges = boardOutlineEdges(b);
  const arc = edges.findIndex((e) => e.bulge > 0);
  const front = Math.max(
    0,
    edges.findIndex((e) => e.name === 'přední'),
  );
  if (arc < 0) return { from: front, to: front, offset: 25 };
  const n = edges.length;
  return { from: (arc - 1 + n) % n, to: (arc + 1) % n, offset: 25 };
}

function NewBent({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const list = flats(c);
  const start = pickedBoard(c);
  const [id, setId] = useState(start?.orientation === 'flat' ? start.id : (list.at(-1)?.id ?? ''));
  const b = list.find((q) => q.id === id) ?? list.at(-1);
  const [own, setOwn] = useState<EdgeRange | null>(null);
  if (!b)
    return <Note>Ohýbaná deska jde podle obrysu vodorovné desky. Nejdřív vložte polici nebo desku.</Note>;
  const r = own ?? startRange(b);
  const add = () =>
    s.run('cabinet.addBentBoard', {
      cabinetId: c.id,
      follow: { boardId: b.id, ...r },
      name: 'ohýbaná deska',
    });
  return (
    <Section title="Nová ohýbaná deska">
      <div class="cm-dnes">
        <Select
          label="Podle desky"
          testid="cm-bent-board"
          value={b.id}
          items={list.map((q) => [q.id, q.name] as const)}
          on={(v) => {
            setId(v);
            setOwn(null);
          }}
        />
        <EdgeRangePick b={b} r={r} of={`new-${b.id}`} on={setOwn} />
        <Act testid="cm-bent-add" full run={add}>
          Přidat ohýbanou desku
        </Act>
      </div>
    </Section>
  );
}

/** Kusy desky: rovné a ohýbané s poloměrem a hláškou, když je poloměr pod mezí materiálu. */
const Pieces = ({ c, b }: { c: Cabinet; b: BentBoard }) => (
  <div data-testid={`cm-bent-pieces-${b.id}`}>
    {bentPieces(c, b).map((p) => (
      <div key={p.index}>
        <div class="cp-fit">
          <span>{p.kind === 'bent' ? `Ohyb R ${mm(p.radius ?? 0)}, ${p.angle}°` : 'Rovný kus'}</span>
          <b>{p.kind === 'bent' ? `${mm(p.outer)} / ${mm(p.inner)}` : mm(p.length)}</b>
        </div>
        {p.warnings.map((w) => (
          <Note key={w}>{w}</Note>
        ))}
      </div>
    ))}
  </div>
);

function Sizes({ x: { s, c }, b }: { x: MenuCtx; b: BentBoard }) {
  const set = (p: object) => s.run('cabinet.setBentBoard', { cabinetId: c.id, id: b.id, ...p });
  const num = (key: 'z' | 'height' | 'thickness', label: string) => (
    <Num
      label={label}
      testid={`cm-bent-${key}`}
      of={`${c.id}/${b.id}`}
      value={b[key]}
      on={(v) => set({ [key]: v })}
    />
  );
  return (
    <>
      <div class="cp-row3">
        {num('z', 'Spodek')}
        {num('height', 'Výška')}
        {num('thickness', 'Tloušťka')}
      </div>
      <div class="cp-row2">
        <Select
          label="Ohyb z"
          testid="cm-bent-kind"
          value={b.bend.kind}
          items={KINDS}
          on={(kind) => set({ bend: { kind } })}
        />
        <Stepper
          label="Vrstvy"
          testid="cm-bent-layers"
          value={b.bend.layers}
          min={1}
          max={6}
          on={(layers) => set({ bend: { layers } })}
        />
      </div>
      <Check
        label="Celý pás ohýbaný"
        testid="cm-bent-whole"
        on={b.split === 'none'}
        set={(on) => set({ split: on ? 'none' : 'tangent' })}
      />
    </>
  );
}

function Bent({ x, b }: { x: MenuCtx; b: BentBoard }) {
  const { s, c } = x;
  const host = b.follow && c.boards.find((q) => q.id === b.follow?.boardId);
  return (
    <Section title={b.name}>
      <div class="cm-dnes" data-testid={`cm-bent-${b.id}`}>
        {host && b.follow && (
          <EdgeRangePick
            b={host}
            r={b.follow}
            of={`${c.id}/${b.id}`}
            on={(r) =>
              s.run('cabinet.setBentBoard', {
                ...{ cabinetId: c.id, id: b.id },
                follow: { boardId: host.id, ...r },
              })
            }
          />
        )}
        <Sizes x={x} b={b} />
        <Pieces c={c} b={b} />
        <div class="cm-tlac">
          <Act testid={`cm-bent-path-${b.id}`} run={() => void editBentPath(s, c.id, b.id)}>
            Nakreslit dráhu
          </Act>
          <Act
            testid={`cm-bent-delete-${b.id}`}
            run={() => s.run('cabinet.deleteBentBoard', { cabinetId: c.id, id: b.id })}
          >
            Smazat
          </Act>
        </div>
      </div>
    </Section>
  );
}

export const BentPage = ({ x }: { x: MenuCtx }) => (
  <>
    {(x.c.bentBoards ?? []).map((b) => (
      <Bent key={b.id} x={x} b={b} />
    ))}
    <NewBent key={x.c.id} x={x} />
  </>
);
