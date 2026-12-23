// Detail vybraného společného dílu v panelu editoru sestavy podle schválené makety A5d (stav s3): záhlaví
// „A05.S1 Sokl · délka 2 520 mm“, pole po dvou (Název | Řada kusů, Od | Do kusu, Odsazení začátku | konce),
// rozměry po třech (Tloušťka | Zapuštění | Výška) a Vratky. Během tahu konce ukazuje pole odsazení a délka
// živou hodnotu (modrý rámeček). Každá změna je příkaz assembly.updateSharedPart jako v info boxu (A5c).
import {
  MAX_BOARD_LENGTH,
  SHARED_PART_NAMES,
  cabinetBox,
  sharedLengths,
  sharedPattern,
  sharedParamsOf,
  type Cabinet,
  type FurnitureAssembly,
  type SharedBinding,
} from '@bim-light/core';
import { endLive } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';
import { SharedUpholstery } from '../assembly/SharedUpholstery.tsx';
import { RETURNS, ROWS, endItems } from '../assembly/SharedPartInfo.tsx';
import { PlinthEndsPick } from './PlinthEndsPick.tsx';
import { Num, Select } from '../cabinet-panel/fields.tsx';

const num = (n: number) => n.toLocaleString('cs-CZ').replace(/\u00a0/g, ' ');

function Name({ value, on }: { value: string; on: (v: string) => void }) {
  return (
    <label class="cp-num">
      <span>Název</span>
      <input
        class="cp-i asm-txt"
        data-testid="shared-name"
        key={value}
        defaultValue={value}
        onKeyDown={(e) => {
          const v = e.currentTarget.value.trim();
          if (e.key === 'Enter' && v !== value) on(v);
        }}
      />
    </label>
  );
}

function Sizes(p: { s: Session; c: Cabinet; b: SharedBinding; upd: (k: string, v: unknown) => void }) {
  const { b, upd } = p;
  const v = sharedParamsOf(b);
  const soft = b.kind === 'seat' || b.kind === 'backrest';
  return (
    <>
      <div class="cp-row3">
        <Num label="Tloušťka" testid="shared-thickness" value={v.thickness} on={(x) => upd('thickness', x)} />
        <Num
          label={b.kind === 'plinth' ? 'Zapuštění' : 'Přesah'}
          testid="shared-overhang"
          value={v.overhang}
          on={(x) => upd('overhang', x)}
        />
        <Num label="Výška" testid="shared-height" value={v.height} on={(x) => upd('height', x)} />
      </div>
      {soft && (
        <div class="cp-row2">
          <Num label="Pěna" testid="shared-foam" value={v.foam} on={(x) => upd('foam', x)} />
          {!sharedPattern(p.c) && (
            <Num label="Zaoblení R" testid="shared-radius" value={v.radius} on={(x) => upd('radius', x)} />
          )}
        </div>
      )}
      {soft && <SharedUpholstery s={p.s} c={p.c} />}
      {b.kind === 'plinth' && <PlinthEndsPick s={p.s} c={p.c} value={v.ends} on={(x) => upd('ends', x)} />}
      {b.kind === 'plinth' && (
        <div class="cp-row2">
          <Select
            label="Vratky"
            testid="shared-returns"
            value={v.returns ?? 'auto'}
            items={RETURNS}
            on={(x) => upd('returns', x)}
          />
          {/* 0 = vratky až k zádům kusů (připomínka A5d: vratky nešly zkrátit). */}
          <Num
            label="Hloubka vratek"
            testid="shared-depth"
            value={v.depth ?? 0}
            on={(x) => upd('depth', x)}
          />
        </div>
      )}
    </>
  );
}

/** Délky desek po řadách (linka do L: dvě), rovný díl jedna délka celého dílu. */
function lengthsOf(c: Cabinet): number[] {
  const box = cabinetBox(c);
  const rows = sharedLengths(c);
  return rows.length > 1 ? rows : [Math.round(Math.max(box.dx, box.dy, box.dz))];
}

export function SharedDetail(p: { s: Session; a: FurnitureAssembly; c: Cabinet; b: SharedBinding }) {
  const { s, a, c, b } = p;
  const upd = (key: string, x: unknown) => s.run('assembly.updateSharedPart', { id: c.id, [key]: x });
  const live = endLive()?.id === c.id ? endLive() : null;
  const lens = live ? [live.length] : lengthsOf(c);
  const off = (end: 'start' | 'end') => (live?.end === end ? live.offset : null);
  const offField = (end: 'start' | 'end', label: string, testid: string, value: number) => (
    <div class={off(end) === null ? '' : 'asm-live'}>
      <Num label={label} testid={testid} value={off(end) ?? value} on={(x) => upd(`${end}Offset`, x)} />
    </div>
  );
  return (
    <div class="asm-det asm-det-shared" data-testid="asm-detail-shared">
      <div class="asm-det-h">
        <b>{`${c.mark} ${SHARED_PART_NAMES[b.kind]}`}</b>
        <span data-testid="shared-length">
          délka {lens.map(num).join(' + ')} mm
          {Math.max(...lens) > MAX_BOARD_LENGTH ? ' – delší než deska, bude spoj' : ''}
        </span>
      </div>
      <div class="cp-row2">
        <Name value={c.name} on={(x) => upd('name', x)} />
        <Select label="Řada kusů" testid="shared-row" value={b.row} items={ROWS} on={(x) => upd('row', x)} />
      </div>
      <div class="cp-row2">
        <Select
          label="Od kusu"
          testid="shared-from"
          value={b.from ?? ''}
          items={endItems(s, a, b, 'from')}
          on={(x) => upd('from', x || null)}
        />
        <Select
          label="Do kusu"
          testid="shared-to"
          value={b.to ?? ''}
          items={endItems(s, a, b, 'to')}
          on={(x) => upd('to', x || null)}
        />
      </div>
      <div class="cp-row2">
        {offField('start', 'Odsazení začátku', 'shared-start', b.startOffset)}
        {offField('end', 'Odsazení konce', 'shared-end', b.endOffset)}
      </div>
      <Sizes s={s} c={c} b={b} upd={upd} />
    </div>
  );
}
