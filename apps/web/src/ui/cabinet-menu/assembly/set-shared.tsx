// Nastavit u společného dílu (maketa: Přes které kusy, Rozměry, Druh soklu, Materiál) se všemi poli dosavadního detailu.
// Každá změna je jeden příkaz assembly.updateSharedPart; při tahu konce v kresbě pole ukazují živé hodnoty.
import {
  cabinetBox,
  MAX_BOARD_LENGTH,
  sharedLengths,
  sharedParamsOf,
  sharedPattern,
  type Cabinet,
  type PlinthReturns,
  type SharedBinding,
} from '@bim-light/core';
import { endLive } from '../../../session/assembly-editor.ts';
import { SharedUpholstery } from '../../assembly/SharedUpholstery.tsx';
import { endItems, ROWS } from '../../assembly/SharedPartInfo.tsx';
import { PlinthEndsPick } from '../../assembly-editor/PlinthEndsPick.tsx';
import { Txt } from '../../cabinet/fields.tsx';
import { Num, Select } from '../../cabinet-panel/fields.tsx';
import { MaterialRow } from '../../item-place/MaterialRow.tsx';
import { Note, Section, Tabs } from '../parts.tsx';
import { AsmTiles, type AsmCtx } from './parts.tsx';

interface P {
  x: AsmCtx;
  c: Cabinet;
  b: SharedBinding;
}
const update =
  ({ x, c }: P) =>
  (key: string, v: unknown) =>
    void x.s.run('assembly.updateSharedPart', { id: c.id, [key]: v });

/** Délky desek po řadách (linka do L má dvě), rovný díl jedna. */
function lengthsOf(c: Cabinet): number[] {
  const rows = sharedLengths(c);
  const k = cabinetBox(c);
  return rows.length > 1 ? rows : [Math.round(Math.max(k.dx, k.dy, k.dz))];
}

function Range(p: P) {
  const { x, b, c } = p;
  const upd = update(p);
  const live = endLive()?.id === c.id ? endLive() : null;
  const lens = live ? [live.length] : lengthsOf(c);
  const end = (key: 'from' | 'to', label: string) => (
    <Select
      label={label}
      testid={`shared-${key}`}
      value={b[key] ?? ''}
      items={endItems(x.s, x.a, b, key)}
      on={(v) => upd(key, v || null)}
    />
  );
  const offset = (side: 'start' | 'end', label: string) => {
    const now = live?.end === side ? live.offset : null;
    return (
      <div class={now === null ? '' : 'asm-live'}>
        <Num
          label={label}
          testid={`shared-${side}`}
          of={c.id}
          value={now ?? b[`${side}Offset`]}
          on={(v) => upd(`${side}Offset`, v)}
        />
      </div>
    );
  };
  return (
    <Section title="Přes které kusy">
      <div class="cp-row2">
        {end('from', 'Od kusu')}
        {end('to', 'Do kusu')}
      </div>
      <div class="cp-row3 cm-pod">
        {offset('start', 'Přesah L')}
        {offset('end', 'Přesah P')}
        <Select label="Řada" testid="shared-row" value={b.row} items={ROWS} on={(v) => upd('row', v)} />
      </div>
      <p class="cm-pozn cm-pod" data-testid="shared-length">
        Délka {lens.map((n) => n.toLocaleString('cs-CZ')).join(' + ')} mm
        {Math.max(...lens) > MAX_BOARD_LENGTH ? ', delší než deska – bude spoj' : ''}
      </p>
    </Section>
  );
}

function Sizes(p: P) {
  const { b, c } = p;
  const upd = update(p);
  const v = sharedParamsOf(b);
  const soft = b.kind === 'seat' || b.kind === 'backrest';
  const num = (key: 'thickness' | 'overhang' | 'height' | 'foam' | 'radius', label: string) => (
    <Num label={label} testid={`shared-${key}`} of={c.id} value={v[key]} on={(n) => upd(key, n)} />
  );
  return (
    <Section title="Rozměry">
      <div class="cp-row3">
        {num('thickness', 'Tloušťka')}
        {num('overhang', b.kind === 'plinth' ? 'Zapuštění' : 'Přesah vpředu')}
        {num('height', 'Výška')}
      </div>
      {soft && (
        <div class="cp-row3 cm-pod">
          {num('foam', 'Pěna')}
          {!sharedPattern(c) && num('radius', 'Zaoblení R')}
        </div>
      )}
    </Section>
  );
}

const WAYS = [
  ['auto', 'Samy'],
  ['own', 'Ručně'],
  ['around', 'Dokola'],
] as const;
const ENDS = [
  ['ne', 'Rovný'],
  ['ano', 'Vratka'],
] as const;
/** Konce soklu ze dvou polí zpět na hodnotu příkazu. */
const returnsOf = (left: boolean, right: boolean): PlinthReturns =>
  left && right ? 'both' : left ? 'left' : right ? 'right' : 'none';

function PlinthFields(p: P) {
  const { x, b, c } = p;
  const upd = update(p);
  const v = sharedParamsOf(b);
  const r = v.returns ?? 'auto';
  const [left, right] = [r === 'left' || r === 'both', r === 'right' || r === 'both'];
  const own = r !== 'auto' && r !== 'around';
  const end = (label: string, testid: string, on: boolean, next: (v: boolean) => PlinthReturns) => (
    <Select
      label={label}
      testid={testid}
      value={on ? 'ano' : 'ne'}
      items={ENDS}
      on={(q) => upd('returns', next(q === 'ano'))}
    />
  );
  return (
    <>
      <AsmTiles x={x} title="Druh soklu" ids={['soklZ', 'soklP', 'soklN']} />
      <Section title="Konce soklu">
        <Tabs
          testid="shared-returns"
          label="Konce soklu"
          value={own ? 'own' : r}
          items={WAYS}
          on={(w) => upd('returns', w === 'own' ? 'both' : w)}
        />
        <div class="cp-row3 cm-pod">
          {own && end('Konec vlevo', 'shared-end-left', left, (q) => returnsOf(q, right))}
          {own && end('Konec vpravo', 'shared-end-right', right, (q) => returnsOf(left, q))}
          {r !== 'none' && (
            <Num
              label="Délka vratky"
              testid="shared-depth"
              of={c.id}
              value={v.depth ?? 0}
              on={(n) => upd('depth', n)}
            />
          )}
        </div>
        {r === 'auto' && (
          <Note>Vratka je na volném konci řady, u stěny a u dalšího kusu je konec rovný.</Note>
        )}
      </Section>
      <PlinthEndsPick s={x.s} c={c} value={v.ends} on={(n) => upd('ends', n)} />
    </>
  );
}

/** Materiál dílců kromě pěny. */
function materialOf(c: Cabinet) {
  const board = c.boards.find((q) => !q.gen?.endsWith('-foam'));
  return board && (board.materialId ?? c.roles[board.role]?.materialId);
}

export function SetShared(p: P) {
  const { x, c, b } = p;
  const upd = update(p);
  return (
    <>
      <Range {...p} />
      <Sizes {...p} />
      {b.kind === 'plinth' && <PlinthFields {...p} />}
      {(b.kind === 'seat' || b.kind === 'backrest') && (
        <Section title="Vzor">
          <div class="cm-dnes">
            <SharedUpholstery s={x.s} c={c} />
          </div>
        </Section>
      )}
      <MaterialRow
        s={x.s}
        testid="shared-material"
        label={b.kind === 'seat' || b.kind === 'backrest' ? 'Podklad' : 'Materiál'}
        value={materialOf(c)}
        on={(id) => upd('materialId', id)}
      />
      <Txt label="Název" testid="shared-name" value={c.name} on={(v) => upd('name', v)} />
    </>
  );
}
