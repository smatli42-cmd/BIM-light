// Vybraný společný díl sestavy v info boxu (A5c akceptační list 7–8): druh, rozsah od – do přes kusy řady,
// odsazení konců, rozměry podle druhu (tloušťka, přesah / zapuštění, výška, pěna, R, vratky soklu) a Smazat.
// Každá změna je příkaz assembly.updateSharedPart (stejně jako AI, jeden krok Zpět).
import {
  MAX_BOARD_LENGTH,
  memberMarks,
  rowMembers,
  sharedLengths,
  sharedPattern,
  sharedParamsOf,
  SHARED_PART_NAMES,
  cabinetBox,
  type Cabinet,
  type FurnitureAssembly,
  type SharedBinding,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { memberLabels } from './member-labels.ts';
import { PlinthEndsPick } from '../assembly-editor/PlinthEndsPick.tsx';
import { Section } from '../infobox/Section.tsx';
import { Txt } from '../cabinet/fields.tsx';
import { Num, Pick } from '../stair/StairFields.tsx';
import { SharedUpholstery } from './SharedUpholstery.tsx';

const RETURNS = [
  ['auto', 'U volného konce'],
  ['none', 'Žádné'],
  ['left', 'Vlevo'],
  ['right', 'Vpravo'],
  ['both', 'Obě strany'],
  ['around', 'Dokola'],
] as const;

export const ROWS = [
  ['lower', 'Spodní řada'],
  ['upper', 'Horní řada'],
  ['all', 'Všechny kusy'],
] as const;

/** Volby kusu konce rozsahu: '' = okraj řady (díl se s přidaným kusem prodlouží). */
export function endItems(s: Session, a: FurnitureAssembly, b: SharedBinding, end: 'from' | 'to') {
  const marks = new Map(memberLabels(memberMarks(s.model, a)));
  const items = rowMembers(s.model, a, b.row).map((c) => [c.id, marks.get(c.id) ?? c.mark] as const);
  return [['', end === 'from' ? 'První kus řady' : 'Poslední kus řady'] as const, ...items];
}

function EndPick(p: {
  s: Session;
  a: FurnitureAssembly;
  b: SharedBinding;
  end: 'from' | 'to';
  on: (v: string) => void;
}) {
  return (
    <Pick
      label={p.end === 'from' ? 'Od kusu' : 'Do kusu'}
      testid={`shared-${p.end}`}
      value={p.b[p.end] ?? ''}
      items={endItems(p.s, p.a, p.b, p.end)}
      on={p.on}
    />
  );
}

function Sizes({ s, c, b }: { s: Session; c: Cabinet; b: SharedBinding }) {
  const v = sharedParamsOf(b);
  const upd = (key: string, x: unknown) => s.run('assembly.updateSharedPart', { id: c.id, [key]: x });
  const soft = b.kind === 'seat' || b.kind === 'backrest';
  const patterned = soft && !!sharedPattern(c);
  const over = b.kind === 'plinth' ? 'Zapuštění za čelo (mm)' : 'Přesah vpředu (mm)';
  return (
    <Section title="Rozměry">
      <Num
        label="Tloušťka (mm)"
        testid="shared-thickness"
        value={v.thickness}
        on={(x) => upd('thickness', x)}
      />
      <Num label={over} testid="shared-overhang" value={v.overhang} on={(x) => upd('overhang', x)} />
      <Num
        label={b.kind === 'plinth' ? 'Výška (0 = podle kusů)' : 'Výška (mm)'}
        testid="shared-height"
        value={v.height}
        on={(x) => upd('height', x)}
      />
      {soft && <Num label="Pěna (mm)" testid="shared-foam" value={v.foam} on={(x) => upd('foam', x)} />}
      {soft && !patterned && (
        <Num label="Zaoblení R (mm)" testid="shared-radius" value={v.radius} on={(x) => upd('radius', x)} />
      )}
      {soft && <SharedUpholstery s={s} c={c} />}
      {b.kind === 'plinth' && <PlinthEndsPick s={s} c={c} value={v.ends} on={(x) => upd('ends', x)} />}
      {b.kind === 'plinth' && (
        <Pick
          label="Vratky"
          testid="shared-returns"
          value={v.returns ?? 'auto'}
          items={RETURNS}
          on={(x) => upd('returns', x)}
        />
      )}
    </Section>
  );
}

export function SharedPartInfo({ s, c, b }: { s: Session; c: Cabinet; b: SharedBinding }) {
  const a = s.model.furnitureAssemblies[b.assemblyId];
  if (!a) return null;
  const upd = (key: string, x: unknown) => s.run('assembly.updateSharedPart', { id: c.id, [key]: x });
  const box = cabinetBox(c);
  const len = Math.round(Math.max(box.dx, box.dy, box.dz));
  const rows = sharedLengths(c);
  return (
    <div data-testid="shared-sel">
      <Section title={`${c.mark} ${SHARED_PART_NAMES[b.kind]} – nábytková sestava ${a.mark}`}>
        <Txt label="Název" testid="shared-name" value={c.name} on={(x) => upd('name', x)} />
        <p data-testid="shared-length">
          Délka {rows.length > 1 ? rows.join(' + ') : len} mm
          {Math.max(...(rows.length > 1 ? rows : [len])) > MAX_BOARD_LENGTH
            ? ' – delší než deska, bude spoj'
            : ''}
        </p>
        <Pick label="Řada kusů" testid="shared-row" value={b.row} items={ROWS} on={(x) => upd('row', x)} />
        <EndPick s={s} a={a} b={b} end="from" on={(x) => upd('from', x || null)} />
        <EndPick s={s} a={a} b={b} end="to" on={(x) => upd('to', x || null)} />
        <Num
          label="Odsazení začátku (mm)"
          testid="shared-start"
          value={b.startOffset}
          on={(x) => upd('startOffset', x)}
        />
        <Num
          label="Odsazení konce (mm)"
          testid="shared-end"
          value={b.endOffset}
          on={(x) => upd('endOffset', x)}
        />
      </Section>
      <Sizes s={s} c={c} b={b} />
      <button data-testid="shared-delete" onClick={() => s.run('assembly.removeSharedPart', { ids: [c.id] })}>
        Smazat společný díl
      </button>
    </div>
  );
}
