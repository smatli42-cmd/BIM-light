// Menu pracovní desky s přepínačem menu-skupiny (maketa A, DeskaSpoj; prirucka-vzhledu 5 Sekce panelu):
// hlavička a pět sekcí se souhrnem – Rozměr a přesah, Spoje, Rohy, Výřezy, Materiál a označení. Otevřená je
// nejvýš jedna; pole uvnitř jsou stejná jako v dosavadním info boxu (worktop.update / setJunction).
import { worktopGeometry, type Worktop } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Txt } from '../cabinet/fields.tsx';
import { WorktopCutouts } from '../cutout/CutoutList.tsx';
import { Glyph } from '../group-edit/glyphs.tsx';
import { MaterialPicker } from '../materials/MaterialPicker.tsx';
import { Num } from '../stair/StairFields.tsx';
import { WorktopJunctions } from './WorktopJunctions.tsx';
import * as sum from './worktop-summary.ts';

type Key = 'size' | 'junctions' | 'corners' | 'cutouts' | 'material';

function Row(p: {
  k: Key;
  title: string;
  summary: string;
  open: Key | null;
  set: (k: Key | null) => void;
  children: ComponentChildren;
}) {
  const on = p.open === p.k;
  return (
    <>
      <button
        type="button"
        class="sr"
        aria-expanded={on}
        data-testid={`worktop-sec-${p.k}`}
        onClick={() => p.set(on ? null : p.k)}
      >
        <Glyph name="group" size={18} />
        <span>
          <b>{p.title}</b>
          <small data-testid={`worktop-sum-${p.k}`}>{p.summary}</small>
        </span>
        <Glyph name="chevron" size={14} />
      </button>
      {on && <div class="so">{p.children}</div>}
    </>
  );
}

const SIDES = [
  ['front', 'Přesah vpředu'],
  ['back', 'Přesah vzadu'],
  ['left', 'Přesah vlevo'],
  ['right', 'Přesah vpravo'],
] as const;

function SizeFields({ s, w }: { s: Session; w: Worktop }) {
  const update = (p: Record<string, unknown>) => s.run('worktop.update', { worktopId: w.id, ...p });
  return (
    <>
      <Num
        label="Tloušťka"
        testid="worktop-thickness"
        value={w.thickness}
        on={(v) => update({ thickness: v })}
      />
      {SIDES.map(([k, label]) => (
        <Num
          key={k}
          label={label}
          testid={`worktop-overhang-${k}`}
          value={w.overhang[k]}
          on={(v) => update({ overhang: { [k]: v } })}
        />
      ))}
    </>
  );
}

function MaterialFields({ s, w }: { s: Session; w: Worktop }) {
  const update = (p: Record<string, unknown>) => s.run('worktop.update', { worktopId: w.id, ...p });
  return (
    <>
      <Txt label="Označení" testid="worktop-mark" value={w.mark} on={(v) => update({ mark: v })} />
      <Txt label="Název" testid="worktop-name" value={w.name} on={(v) => update({ name: v })} />
      <label>
        Materiál
        <MaterialPicker
          s={s}
          testid="worktop-material"
          value={w.materialId ?? ''}
          empty="bez materiálu"
          label="materiál pracovní desky"
          onPick={(id) => update({ materialId: id || null })}
        />
      </label>
    </>
  );
}

export function WorktopMenu({ s, w }: { s: Session; w: Worktop }) {
  const [open, set] = useState<Key | null>('junctions');
  const n = worktopGeometry(s.model, w)?.pieces.length ?? 1;
  const row = { open, set };
  return (
    <div data-testid="worktop-menu">
      <div class="mh">
        <i>
          <Glyph name="group" size={18} />
        </i>
        <span>
          <h4>Pracovní deska {w.mark}</h4>
          <small>{sum.headSummary(s.model, w, n)}</small>
        </span>
      </div>
      <Row k="size" title="Rozměr a přesah" summary={sum.sizeSummary(w)} {...row}>
        <SizeFields s={s} w={w} />
      </Row>
      <Row k="junctions" title="Spoje" summary={sum.junctionSummary(s.model, w, n)} {...row}>
        <WorktopJunctions s={s} w={w} />
        <p class="mr-hint">Značka spoje je i ve výkresu – klik na ni nabídne druh spoje.</p>
      </Row>
      <Row k="corners" title="Rohy" summary={sum.cornerSummary(w)} {...row}>
        <p class="mr-hint">
          Zaoblení rohu zadá příkaz worktop.setCorners (bod u rohu a poloměr v mm), třeba přes okno AI.
        </p>
      </Row>
      <Row k="cutouts" title="Výřezy" summary={sum.cutoutSummary(w)} {...row}>
        <WorktopCutouts s={s} w={w} />
      </Row>
      <Row k="material" title="Materiál a označení" summary={sum.materialSummary(s.model, w)} {...row}>
        <MaterialFields s={s} w={w} />
      </Row>
    </div>
  );
}
