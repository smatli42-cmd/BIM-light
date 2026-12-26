// Nastavit celé sestavy (maketa NASTAV.sestava): rozměry a řádky Materiály, Označení a poloha, Kóty a výkres, Výpisy,
// Uložit do knihovny; dole Změnit slovy a Rozpustit sestavu.
import {
  cabinetBox,
  rowMembers,
  straightRow,
  worktopsOfAssembly,
  type FurnitureAssembly,
  type Model,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { openAsmPage } from '../../../session/assembly-menu.ts';
import { AskForm } from '../../cabinet-panel/AskWords.tsx';
import { Num } from '../../cabinet-panel/fields.tsx';
import { materialText } from '../../item-place/MaterialRow.tsx';
import { Act, Note, Row, Section } from '../parts.tsx';
import { ASM_SETTINGS, ASM_SET_IDS, type AsmSetting } from './catalog.ts';
import { topHeight, type Asm } from './deck.ts';
import type { AsmCtx } from './parts.tsx';
import { commonMaterial } from './whole-pages.tsx';

/** Délka a hloubka spodní řady a výška pracovní desky (bez ní skříní). */
function sizeOf(m: Model, a: FurnitureAssembly) {
  const lower = rowMembers(m, a, 'lower').filter((c) => c.corpus);
  const first = lower[0];
  if (!first) return null;
  const row = straightRow(m, a, first);
  const top = worktopsOfAssembly(m, a)[0];
  const k = cabinetBox(first);
  return {
    width: Math.round((row.at(-1)?.x1 ?? 0) - (row[0]?.x0 ?? 0)),
    depth: first.corpus?.depth ?? k.dy,
    height: top ? topHeight(m, top) : Math.round(first.elevation + k.z + k.dz),
    top: !!top,
    /** Linka do L nebo ostrůvek: délka celé sestavy nejde změnit jedním číslem. */
    straight: row.length === lower.length,
  };
}

function Sizes({ s, a }: Asm) {
  const v = sizeOf(s.model, a);
  if (!v) return null;
  const field = (key: 'width' | 'depth' | 'height', label: string) => (
    <Num
      label={label}
      testid={`asm-size-${key}`}
      of={a.id}
      value={v[key]}
      on={(n) => s.run('assembly.setSize', { assemblyId: a.id, [key]: n })}
    />
  );
  return (
    <Section title="Rozměry">
      <div class="cp-row3">
        {v.straight && field('width', 'Délka')}
        {field('depth', 'Hloubka')}
        {field('height', v.top ? 'Prac. deska' : 'Výška')}
      </div>
      {!v.straight && <Note>Délku řad v rohové sestavě měňte šířkou jednotlivých skříněk.</Note>}
    </Section>
  );
}

function summary(x: Asm, id: AsmSetting): string {
  const { s, a } = x;
  if (id === 'materialy') {
    const v = commonMaterial(s.model, a, ['door', 'drawerFront']);
    return v.used && v.one !== undefined
      ? `čela ${materialText(s.model, v.one)}`
      : 'společné pro všechny kusy';
  }
  if (id === 'poloha') return [a.mark, a.name].filter(Boolean).join(', ');
  if (id === 'vykres') return 'kóty, výkres atypu, legenda, 3D';
  if (id === 'vypisy') return 'dílce, kování, spotřebiče';
  return 'celá sestava';
}

/** Změnit slovy a Rozpustit; pole pro větu se otevře pod tlačítky. */
function Foot({ s, a }: Asm) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div class="cm-tlac">
        <Act testid="cm-words" on={open} run={() => setOpen(!open)}>
          Změnit slovy…
        </Act>
        <Act testid="asm-dissolve-panel" run={() => void s.run('assembly.dissolve', { assemblyId: a.id })}>
          Rozpustit sestavu
        </Act>
      </div>
      {open && (
        <AskForm
          s={s}
          who={`Nábytková sestava ${a.mark} (id ${a.id})`}
          example="spodní skříňky se zásuvkami, dřez doprava"
        />
      )}
    </>
  );
}

export function SetWhole({ x }: { x: AsmCtx }) {
  const { s, a } = x;
  return (
    <>
      <Sizes s={s} a={a} />
      <div>
        {ASM_SET_IDS.map((id) => (
          <Row
            key={id}
            testid={`cm-set-${id}`}
            name={ASM_SETTINGS[id][0]}
            pic={ASM_SETTINGS[id][1]}
            note={summary(x, id)}
            run={() => openAsmPage(s, a, id, 'nastavit')}
          />
        ))}
      </div>
      <Foot s={s} a={a} />
    </>
  );
}
