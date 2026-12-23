// Pole sekcí stěny, desky a střechy: číslo z tabulky fields.ts, materiál se vzorkem šrafy, poznámky a volba skladby.
import { materialFill, materialLines, type Id } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import type { Session } from '../../../session/session.ts';
import { openMaterials, startMaterialPick } from '../../../session/material-pick.ts';
import { NumField } from '../../field-picture/NumField.tsx';
import { LinkBtn, Row, Seg, type FieldRef, type Option } from '../../field-picture/parts.tsx';
import { HatchSwatch } from '../../HatchSwatch.tsx';
import { Icon } from '../../icons/Icon.tsx';
import type { IconName } from '../../icons/paths.ts';
import type { LayerCtx } from './ctx.ts';
import { numDefs, type NumDef } from './fields.ts';

const defOf = (c: LayerCtx, id: string): NumDef | undefined => numDefs(c.m, c).find((d) => d.id === id);

export function NumBox({ c, id }: { c: LayerCtx; id: string }) {
  const d = defOf(c, id);
  if (!d) return null;
  return (
    <NumField
      key={`${c.id}-${id}`}
      testid={id}
      value={c.typed(id) ?? d.value}
      onSet={(v) => void c.s.run(d.command, d.params(v))}
    />
  );
}

export function Num({ c, id }: { c: LayerCtx; id: string }) {
  const d = defOf(c, id);
  if (!d) return null;
  return (
    <Row label={d.label} k={d.k} v={d.v}>
      <NumBox c={c} id={id} />
    </Row>
  );
}

const MORE = '#materialy';

/** Vzorek šrafy a barvy materiálu. */
export function Swatch({ s, id }: { s: Session; id: Id }) {
  const m = s.model.materials[id];
  if (!m) return null;
  return (
    <HatchSwatch
      hatch={s.model.display.hatches[m.hatchId]}
      lines={materialLines(m)}
      fill={materialFill(m)}
      size={19}
    />
  );
}

/** Materiál: vzorek, název a štítek; poslední volba otevře knihovnu materiálů a vybraný vrátí. */
export function MaterialSelect(p: {
  s: Session;
  testid: string;
  value: Id;
  /** Co se vybírá („materiál vrstvy 2“). */
  label: string;
  tag?: string;
  /** Volba bez materiálu ('') a její text. */
  none?: string;
  onPick: (id: Id) => void;
}) {
  const mats = Object.values(p.s.model.materials).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  const pick = (el: HTMLSelectElement) => {
    if (el.value !== MORE) return p.onPick(el.value);
    el.value = p.value;
    startMaterialPick(p.s, p.value || null, p.label, p.onPick);
  };
  return (
    <span class={`lt-mat${p.tag ? ' tagged' : ''}`}>
      <Swatch s={p.s} id={p.value} />
      <select
        class="fp-select"
        data-testid={p.testid}
        aria-label={p.label}
        title={p.s.model.materials[p.value]?.name}
        value={p.value}
        onChange={(e) => pick(e.currentTarget)}
      >
        {p.none && <option value="">{p.none}</option>}
        {mats.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
        <option value={MORE}>Materiály… (nový, z knihovny)</option>
      </select>
      {p.tag && <i class="lt-tag">{p.tag}</i>}
    </span>
  );
}

export const MaterialRow = (p: Parameters<typeof MaterialSelect>[0] & FieldRef & { title?: string }) => (
  <Row label={p.title ?? 'Materiál'} k={p.k ?? ''} v={p.v ?? ''} box>
    <MaterialSelect {...p} />
  </Row>
);

/** Vysvětlivka sekce (šedý odstavec). */
export const Note = ({ children, testid }: { children: ComponentChildren; testid?: string }) => (
  <p class="lt-note" data-testid={testid}>
    {children}
  </p>
);

/** Řádek s ikonou: odkaz jinam nebo údaj o sdílení. */
export const IconNote = (p: { icon: IconName; testid?: string; children: ComponentChildren }) => (
  <div class="lt-link" data-testid={p.testid}>
    <Icon name={p.icon} size={15} />
    <span>{p.children}</span>
  </div>
);

export const MaterialsLink = ({ s, id }: { s: Session; id?: Id }) => (
  <LinkBtn testid="tl-materials" onClick={() => openMaterials(s, id)}>
    Materiály…
  </LinkBtn>
);

const YES_NO: readonly Option[] = [
  ['yes', 'ano'],
  ['no', 'ne'],
];

export function YesNo(
  p: FieldRef & { label: string; testid: string; on: boolean; onSet: (on: boolean) => void },
) {
  return (
    <Row label={p.label} box {...(p.k ? { k: p.k } : {})} {...(p.v ? { v: p.v } : {})}>
      <Seg
        label={p.label}
        testid={p.testid}
        options={YES_NO}
        value={p.on ? 'yes' : 'no'}
        onPick={(v) => (v === 'yes') !== p.on && p.onSet(v === 'yes')}
      />
    </Row>
  );
}
