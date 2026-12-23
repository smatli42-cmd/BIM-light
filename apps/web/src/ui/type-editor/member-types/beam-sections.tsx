// Sekce typu trámu (docs/maketa-editor-typu-ostatni.md 2.4): Průřez, Materiál, Výchozí zakončení, Výchozí prvek krovu,
// Vlastnosti a výpis. Zakončení a prvek krovu platí jen pro nově kreslené trámy.
import {
  BEAM_END_CUTS,
  BEAM_IFC_CLASSES,
  BEAM_ROLES,
  beamDescription,
  beamIfc,
  strengthChoices,
  strengthClass,
  type BeamProfile,
  type BeamProfileKind,
  type BeamType,
} from '@bim-light/core';
import { adoptTypeRole } from '../../../session/beam-role.ts';
import { cutTile } from '../../beam-panel/dia-cuts.ts';
import { memberThumb } from '../../beam-panel/picture.ts';
import { SHORT_NAMES } from '../../beam-panel/texts.ts';
import { areaText, shapeTile } from '../../beam-picture/index.ts';
import { LinkBtn, Pick, Row, Value } from '../../field-picture/parts.tsx';
import { IconNote, MaterialRow, MaterialsLink, Note } from '../layer-types/controls.tsx';
import { TextField, Tiles } from '../shell/inputs.tsx';
import type { TypeSection } from '../shell/types.ts';
import { angleId, beamSums, cutName, massText, SHAPES } from './beam-fields.ts';
import { Num } from '../shell/num.tsx';
import type { MemberCtx } from './ctx.ts';

/** Výchozí tloušťky při změně tvaru (podle velikosti průřezu, zaokrouhleno). */
function startProfile(kind: BeamProfileKind, b: number, h: number): BeamProfile {
  const t = Math.max(3, Math.round(Math.min(b, h) / 20));
  if (kind === 'rhs' || kind === 'l') return { kind, t };
  if (kind === 'ipe' || kind === 'u') return { kind, tw: Math.max(4, Math.round(h / 30)), tf: t + 2 };
  return { kind: 'rect' };
}

function Section({ c, t }: { c: MemberCtx; t: BeamType }) {
  return (
    <>
      <Tiles
        label="Tvar"
        testid="beam-type-profile"
        k="shape"
        v="pr"
        cols={5}
        items={SHAPES.map(([k, name]) => [k, name, shapeTile(k)] as const)}
        value={t.profile.kind}
        onPick={(k) => c.update({ profile: startProfile(k as BeamProfileKind, t.width, t.height) })}
      />
      {c.defs
        .filter((d) => d.v === 'pr')
        .map((d) => (
          <Num key={d.id} c={c} id={d.id} />
        ))}
      <Value label="Plocha průřezu" testid="beam-type-area">
        {areaText(t)}
      </Value>
    </>
  );
}

function Material({ c, t }: { c: MemberCtx; t: BeamType }) {
  const classes = strengthChoices(c.m, t.materialId);
  const own = strengthClass(c.m.materials[t.materialId]);
  const mass = massText(c.m, t);
  const set = (materialId: string) => void c.update({ materialId });
  return (
    <>
      <MaterialRow
        s={c.s}
        testid="beam-type-material"
        value={t.materialId}
        label="materiál trámu"
        onPick={set}
      />
      <Row label="Třída" box>
        <Pick
          testid="beam-type-strength"
          value={own ? t.materialId : ''}
          options={[
            ...(own ? [] : [['', 'neuvedena'] as const]),
            ...classes.map((x) => [x.id, x.strength] as const),
          ]}
          onPick={(id) => id && set(id)}
        />
      </Row>
      <Value label="Hmotnost" testid="beam-type-mass">
        {mass ?? '–'}
      </Value>
      {mass ? (
        <Note>Hmotnost se počítá z průřezu a objemové hmotnosti materiálu.</Note>
      ) : (
        <IconNote icon="tpl-warn" testid="beam-type-no-density">
          Materiál nemá objemovou hmotnost, hmotnost trámu proto nejde spočítat.{' '}
          <MaterialsLink s={c.s} id={t.materialId} />
        </IconNote>
      )}
    </>
  );
}

/** Názvy na dlaždicích na dva řádky jako v maketě („oříznout / k prvku“). */
const twoLines = (name: string) => name.replace(/ (k ose|k prvku|střechy|do rohu)$/, '\n$1');
const CUT_LABELS = BEAM_END_CUTS.map(
  (kind) => [kind, twoLines(cutName({ kind })), cutTile(kind, 58, 38)] as const,
);

function Ends({ c, t }: { c: MemberCtx; t: BeamType }) {
  const one = (label: string, end: 'startCut' | 'endCut', k: string) => (
    <>
      <Tiles
        label={label}
        testid={`beam-type-${end}`}
        k={k}
        v="zb"
        cols={4}
        items={CUT_LABELS}
        value={t[end]?.kind ?? 'square'}
        onPick={(kind) => c.update({ [end]: kind === 'square' ? null : { kind } })}
      />
      <Num c={c} id={angleId(end)} />
    </>
  );
  return (
    <div class="mt-cuts">
      {one('Začátek', 'startCut', 'ca')}
      {one('Konec', 'endCut', 'cb')}
      <Note>Platí pro nově kreslené trámy. U nakresleného se mění v info panelu.</Note>
    </div>
  );
}

const ROLE_TILES = () => BEAM_ROLES.map((r) => [r, SHORT_NAMES[r], memberThumb(r, 76, 48)] as const);

function Role({ c, t }: { c: MemberCtx; t: BeamType }) {
  return (
    <div class="lt-kind mt-roles">
      <Tiles
        label="Výchozí prvek krovu"
        testid="beam-type-role"
        k="role"
        v="kr"
        cols={4}
        items={ROLE_TILES()}
        value={t.role ?? ''}
        onPick={(role) => {
          const ok = c.update({ role });
          if (ok) adoptTypeRole(c.s, c.id);
          return ok;
        }}
      />
      <Note>
        Podle prvku se nový trám kreslí a řadí do výpisu řeziva.{' '}
        {t.role ? (
          <LinkBtn testid="beam-type-role-none" onClick={() => void c.update({ role: null })}>
            Nechat na nástroji Trám
          </LinkBtn>
        ) : (
          'Teď ho určuje nástroj Trám.'
        )}
      </Note>
    </div>
  );
}

function Props({ c, t }: { c: MemberCtx; t: BeamType }) {
  const byRole = t.role ? ` (${beamIfc(t.role, undefined).ifcClass}Type)` : '';
  return (
    <>
      <Row label="Popis do výpisu">
        <TextField
          key={t.id}
          testid="beam-type-description"
          value={beamDescription(t)}
          onSet={(description) => void c.update({ description })}
        />
      </Row>
      <Row label="Třída IFC" box>
        <Pick
          testid="beam-type-ifc"
          value={t.ifcClass ?? ''}
          options={[
            ['', `podle prvku krovu${byRole}`],
            ...BEAM_IFC_CLASSES.map((x) => [x, `${x}Type`] as const),
          ]}
          onPick={(v) => void c.update({ ifcClass: v || null })}
        />
      </Row>
      <IconNote icon="hatch">
        Šrafy a barvy se berou z materiálu. <MaterialsLink s={c.s} id={t.materialId} />
      </IconNote>
    </>
  );
}

export function beamSections(c: MemberCtx): TypeSection[] {
  const t = c.m.beamTypes[c.id];
  if (!t) return [];
  const sum = beamSums(c.m, t);
  const p = { c, t };
  return [
    {
      ...{ id: 'sec', icon: 'tiles-large', title: 'Průřez', sum: sum.section, view: 'pr' },
      ...{ keys: 'shape b h tw tf', body: () => <Section {...p} /> },
    },
    {
      ...{ id: 'mat', icon: 'cube', title: 'Materiál', sum: sum.material, view: 'd3' },
      ...{ keys: '', body: () => <Material {...p} /> },
    },
    {
      ...{ id: 'ends', icon: 'extend', title: 'Výchozí zakončení', sum: sum.ends, view: 'zb' },
      ...{ keys: 'ca cb', body: () => <Ends {...p} /> },
    },
    {
      ...{ id: 'role', icon: 'beam-piece', title: 'Výchozí prvek krovu', sum: sum.role, view: 'kr' },
      ...{ keys: 'role', body: () => <Role {...p} /> },
    },
    {
      ...{ id: 'props', icon: 'contents', title: 'Vlastnosti a výpis', sum: sum.props, view: 'd3' },
      ...{ keys: '', body: () => <Props {...p} /> },
    },
  ];
}
