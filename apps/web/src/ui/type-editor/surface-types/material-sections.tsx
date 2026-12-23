// Sekce materiálu (docs/maketa-editor-typu-ostatni.md 2.10): Kresba v řezu, Tepelně technické vlastnosti, Kde se
// používá. Všechna pole dnešní záložky Materiály; zápis material.update.
import {
  findAppearance,
  HATCH_LIBRARY,
  MATERIAL_CATEGORIES,
  materialFill,
  materialLines,
  materialUsage,
  type Material,
  type MaterialPhysicsKey,
} from '@bim-light/core';
import { openPriorities } from '../../../session/priorities-dialog.ts';
import { NumField } from '../../field-picture/NumField.tsx';
import type { Unit } from '../../field-picture/number-step.ts';
import { Btn, LinkBtn, Pick, Row, Sub, Value } from '../../field-picture/parts.tsx';
import { Icon } from '../../icons/Icon.tsx';
import { LevelSelect } from '../../priorities/LevelList.tsx';
import { materialUses } from '../../surface-picture/index.ts';
import { Note, Swatch } from '../layer-types/controls.tsx';
import { Check, TextField } from '../shell/inputs.tsx';
import type { KindCtx } from '../shell/kind.ts';
import type { TypeSection } from '../shell/types.ts';
import { physicsText, usesSum } from './material-list.ts';
import { Acts, ColorField, LookCard, openType, UseRows } from './parts.tsx';

interface P {
  readonly c: KindCtx;
  readonly mat: Material;
}
const update = ({ c, mat }: P, patch: object) =>
  void c.s.run('material.update', { materialId: mat.id, ...patch });

/** Šrafa řezu jen kreslicí; modelové patří povrchu (navrh-povrchove-srafy, Rozhodl Code 2). */
const CUT_HATCHES = HATCH_LIBRARY.filter((h) => h.units !== 'model').map(
  (h) => [h.id, `${h.order}. ${h.name}`] as const,
);

/** Barva odvozená z barvy materiálu, dokud ji někdo nepřepíše. */
function Derived(p: P & { label: string; k: 'lineColor' | 'fillColor'; from: string }) {
  const own = p.mat[p.k];
  return (
    <Row label={p.label} k="hat" v="pl" box>
      <span class={`st-derived${own ? ' own' : ''}`}>
        <ColorField
          testid={`material-${p.k}`}
          label={p.label}
          value={own ?? p.from}
          onPick={(v) => update(p, { [p.k]: v })}
        />
        {own && (
          <Btn
            testid={`material-${p.k}-auto`}
            title="Podle barvy materiálu"
            onClick={() => update(p, { [p.k]: null })}
          >
            <Icon name="undo" size={14} />
          </Btn>
        )}
      </span>
    </Row>
  );
}

/** Povrch materiálu: karta s výběrem, úprava v záložce Povrchy a vlastní kopie. */
function Look(p: P) {
  const { c, mat } = p;
  const a = mat.appearanceId ? findAppearance(c.m.display, mat.appearanceId) : undefined;
  return (
    <>
      <div class="fp-stack">
        <span>Povrch – barva a šrafa v pohledu a ve 3D</span>
        <LookCard
          s={c.s}
          value={a?.id ?? null}
          empty="Bez povrchu"
          none="bez povrchu"
          onPick={(appearanceId) => update(p, { appearanceId })}
        />
      </div>
      <Acts>
        {a ? (
          <>
            <Btn testid="material-look-edit" onClick={() => openType(c.s, a.id)}>
              Upravit povrch
            </Btn>
            <Btn
              testid="material-look-own"
              onClick={() => void c.s.run('appearance.own', { appearanceId: a.id, materialId: mat.id })}
            >
              <Icon name="copy" size={15} />
              Vlastní kopie
            </Btn>
          </>
        ) : (
          <Btn
            testid="material-appearance-create"
            onClick={() => void c.s.run('appearance.fromMaterial', { materialId: mat.id })}
          >
            Vytvořit povrch z barvy materiálu
          </Btn>
        )}
      </Acts>
    </>
  );
}

function Cut(p: P) {
  const { c, mat } = p;
  return (
    <>
      <Row label="Kategorie">
        <Pick
          testid="material-category"
          value={mat.category}
          options={MATERIAL_CATEGORIES.map((x) => [x, x] as const)}
          onPick={(category) => update(p, { category })}
        />
      </Row>
      <Row label="Šrafa" k="hat" v="pl" box>
        <span class="lt-mat">
          <Swatch s={c.s} id={mat.id} />
          <Pick
            testid="material-hatch"
            value={mat.hatchId}
            options={CUT_HATCHES}
            onPick={(hatchId) => update(p, { hatchId })}
          />
        </span>
      </Row>
      <Row label="Barva" k="hat" v="pl" box>
        <ColorField
          testid="material-color"
          label="Barva"
          value={mat.color}
          onPick={(color) => update(p, { color })}
        />
      </Row>
      <Look {...p} />
      <Sub>Čáry a 3D</Sub>
      <Row label="Pero šrafy" k="hat" v="pl">
        <Pick
          testid="material-pen"
          value={String(mat.hatchPen)}
          options={[1, 2, 3, 4, 5, 6, 7].map((n) => [String(n), `pero ${n}`] as const)}
          onPick={(v) => update(p, { hatchPen: Number(v) })}
        />
      </Row>
      <Derived {...p} label="Barva čar 2D" k="lineColor" from={materialLines(mat)} />
      <Derived {...p} label="Barva výplně 2D" k="fillColor" from={materialFill(mat)} />
      <Check
        testid="material-transparent"
        label="Průhledný ve 3D"
        on={mat.transparent3D}
        onSet={(transparent3D) => update(p, { transparent3D })}
      />
      <Sub>Spoje stěn</Sub>
      <Row label="Priorita spojování">
        <LevelSelect s={c.s} m={mat} testid="material-join-level" />
      </Row>
      <LinkBtn testid="material-priorities" onClick={() => openPriorities(c.s)}>
        Priority spojování…
      </LinkBtn>
    </>
  );
}

const PHYSICS: readonly (readonly [MaterialPhysicsKey, string, Unit])[] = [
  ['lambda', 'Tepelná vodivost λ', 'W/mK'],
  ['density', 'Objemová hmotnost', 'kg/m³'],
  ['heatCapacity', 'Měrná tepelná kapacita', 'J/kgK'],
  ['mu', 'Difuzní odpor μ', ''],
];

const Physics = (p: P) => (
  <>
    {PHYSICS.map(([k, label, unit]) => (
      <Row key={k} label={label} v="sk">
        <span class="st-phys">
          <NumField
            key={`${p.mat.id}-${k}`}
            testid={`material-${k}`}
            value={p.mat[k]}
            unit={unit}
            empty={{
              text: 'neurčeno',
              on: p.mat[k] === null,
              words: true,
              onClear: () => update(p, { [k]: null }),
            }}
            onSet={(v) => update(p, { [k]: v })}
          />
        </span>
      </Row>
    ))}
    <Row label="Poznámka">
      <TextField testid="material-note" value={p.mat.note} onSet={(note) => update(p, { note })} />
    </Row>
  </>
);

function Uses({ c, mat }: P) {
  const uses = materialUses(c.m, mat.id);
  const { elements } = materialUsage(c.m, mat.id);
  const open = (id: string, opens: boolean) => (opens ? () => openType(c.s, id) : undefined);
  return (
    <>
      <UseRows items={uses.map((u) => ({ ...u, onOpen: open(u.id, u.opens) }))} />
      <Value label="Prvky v modelu" testid="material-elements">
        {elements}
      </Value>
      <Note>
        {uses.length ? 'Smazat použitý materiál jde jen s náhradou.' : 'Materiál zatím nic nepoužívá.'}
        {mat.source ? ' Je z knihovny materiálů.' : ''}
      </Note>
    </>
  );
}

export function materialSections(c: KindCtx): TypeSection[] {
  const mat = c.m.materials[c.id];
  if (!mat) return [];
  const p = { c, mat };
  const hatch = HATCH_LIBRARY.find((h) => h.id === mat.hatchId) ?? c.m.display.hatches[mat.hatchId];
  return [
    {
      id: 'cut',
      icon: 'hatch',
      title: 'Kresba v řezu',
      sum: `${hatch ? `šrafa ${hatch.name}` : 'bez šrafy'} · ${mat.color}`,
      view: 'pl',
      keys: 'hat col',
      body: () => <Cut {...p} />,
    },
    {
      id: 'phys',
      icon: 'tpl-fx',
      title: 'Tepelně technické vlastnosti',
      sum: physicsText(mat),
      view: 'sk',
      keys: '',
      body: () => <Physics {...p} />,
    },
    {
      id: 'use',
      icon: 'contents',
      title: 'Kde se používá',
      sum: usesSum(c.m, mat.id),
      view: 'sk',
      keys: '',
      body: () => <Uses {...p} />,
    },
  ];
}
