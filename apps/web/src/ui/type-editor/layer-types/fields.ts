// Číselná pole typu stěny, desky a střechy: hodnota, klíč míry v náhledu a příkaz, který ji zapíše. Jedna tabulka
// slouží poli vpravo, kótě přepsané v náhledu i zkušebnímu běhu rozepsané hodnoty.
import { bandName, bandRecess, DEFAULT_UPTURN, type Model, type RoofType } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { Drafts } from '../../field-picture/FieldScope.tsx';
import { bandKey, keyOf } from '../../layer-picture/index.ts';
import { bestMatch } from '../shell/keys.ts';
import type { DimField } from '../shell/types.ts';
import { compositionOf, layerTarget, type TypeRef } from './ctx.ts';

export interface NumDef {
  /** Jméno pole (testid). */
  readonly id: string;
  readonly label: string;
  /** Klíče míry (první rozhoduje o větě pod náhledem) a pohled, kde je vidět. */
  readonly k: string;
  readonly v: string;
  readonly value: number;
  readonly command: string;
  readonly params: (v: number) => object;
}

export const thicknessId = (index: number): string => `tl-l${index}`;
export const extendId = (end: 'top' | 'bottom', index: number): string => `tl-ext-${end}-l${index}`;

/** Vrstva se spádem: její tloušťka je nejmenší tloušťka u vpusti. */
export const slopedIndex = (layers: readonly { variable?: 'slope' | 'level' }[]): number => {
  const slope = layers.findIndex((l) => l.variable === 'slope');
  return slope >= 0 ? slope : layers.findIndex((l) => l.variable === 'level');
};

function layerDefs(m: Model, r: TypeRef): NumDef[] {
  const layers = compositionOf(m, r)?.layers ?? [];
  const command = `${r.kind}.updateLayer`;
  const at = (layerIndex: number, key: string) => (v: number) => ({
    ...layerTarget(r),
    layerIndex,
    [key]: v,
  });
  const key = (i: number) => keyOf(i, layers.length);
  const out = layers.map((l, i): NumDef => ({
    id: thicknessId(i),
    label: 'Tloušťka',
    k: key(i),
    v: 'sc',
    value: l.thickness,
    command,
    params: at(i, 'thickness'),
  }));
  if (r.kind !== 'wallType') return out;
  // Prodloužení mají kótu všechny vrstvy najednou, pole jen vybraná – klíč proto nese i číslo vrstvy.
  const ends = layers.flatMap((l, i) =>
    (['top', 'bottom'] as const).map((end): NumDef => {
      const top = end === 'top';
      const field = top ? 'extendTop' : 'extendBottom';
      return {
        id: extendId(end, i),
        label: top ? 'Prodloužit nahoře' : 'Prodloužit dole',
        k: `${key(i)}ext${top ? 't' : 'b'} ${key(i)}`,
        v: 'vy',
        value: l[field],
        command,
        params: at(i, field),
      };
    }),
  );
  return [...out, ...ends];
}

export const bandHeightId = (i: number): string => `tl-band-${i + 1}`;
export const RECESS_ID = 'tl-recess';

/** Výšky pásů pod hlavním a ustoupení vybraného pásu (u hlavního toho pod ním). */
function bandDefs(m: Model, r: TypeRef): NumDef[] {
  const t = m.wallTypes[r.id];
  const main = t?.bands.at(-1);
  if (!t || !main || t.bands.length < 2) return [];
  const command = 'wallType.setBand';
  const at = (bandIndex: number, key: string) => (v: number) => ({ typeId: r.id, bandIndex, [key]: v });
  const heights = t.bands.slice(0, -1).map((b, i): NumDef => ({
    id: bandHeightId(i),
    label: `Výška: ${bandName(t, i).toLowerCase()}`,
    k: bandKey(i),
    v: 'vy',
    value: b.height ?? 0,
    command,
    params: at(i, 'height'),
  }));
  const i = Math.min(r.band, t.bands.length - 2);
  const recess: NumDef = {
    id: RECESS_ID,
    label: `Ustoupení ${i === 0 ? 'soklu' : `pásu ${i + 1}`}`,
    k: 'bstep',
    v: 'vy',
    value: Math.round(bandRecess(main, t.bands[i] ?? main) * 10) / 10,
    command,
    params: at(i, 'recess'),
  };
  return [...heights, recess];
}

function slabDefs(m: Model, r: TypeRef): NumDef[] {
  const t = m.slabTypes[r.id];
  if (t?.slabFunction !== 'roof') return [];
  const layers = compositionOf(m, r)?.layers ?? [];
  const i = slopedIndex(layers);
  const l = layers[i];
  const upturn: NumDef = {
    id: 'tl-upturn',
    label: 'Vytažení hydroizolace',
    k: `up ${keyOf(layers.length - 1, layers.length)}`,
    v: 'ed',
    value: t.upturn ?? DEFAULT_UPTURN,
    command: 'slabType.update',
    params: (upturn) => ({ typeId: r.id, upturn }),
  };
  if (!l) return [upturn];
  const min: NumDef = {
    id: 'tl-min',
    label: 'Nejmenší tloušťka',
    k: `slp ${keyOf(i, layers.length)}`,
    v: 'ed',
    value: l.thickness,
    command: 'slabType.updateLayer',
    params: (thickness) => ({ typeId: r.id, layerIndex: i, thickness }),
  };
  return [min, upturn];
}

export const DEFAULT_RAFTER = 80;

function roofDefs(t: RoofType): NumDef[] {
  const o = t.overhang;
  const over = 'roofType.setOverhang';
  const edge = 'roofType.setEdgeProfiles';
  const def = (
    [id, label, k, v]: readonly [string, string, string, string],
    value: number,
    command: string,
    params: (v: number) => object,
  ): NumDef => ({ id, label, k, v, value, command, params: (x) => ({ typeId: t.id, ...params(x) }) });
  const out = [
    def(['tl-offset', 'Hranice od líce zdi', 'off', 'ea'], o?.offset ?? 0, over, (offset) => ({ offset })),
    def(
      ['tl-rafter', 'Krajní krokev u štítu', 'rw', 'st'],
      o?.rafterWidth ?? DEFAULT_RAFTER,
      over,
      (rafterWidth) => ({ rafterWidth }),
    ),
  ];
  const T = 'Tloušťka';
  if (o?.eave)
    out.push(
      def(['tl-soffit', T, 'sof', 'ea'], o.eave.thickness, over, (thickness) => ({ eave: { thickness } })),
    );
  if (o?.eave?.placement === 'hollow')
    out.push(
      def(['tl-soffit-height', 'Výška čela', 'sofh', 'ea'], o.eave.height ?? 300, over, (height) => ({
        eave: { height },
      })),
    );
  if (o?.gable)
    out.push(
      def(['tl-soffit-gable', T, 'sofg', 'st'], o.gable.thickness, over, (thickness) => ({
        gable: { thickness },
      })),
    );
  const f = t.edgeProfiles?.fascia;
  if (f)
    out.push(
      def(['tl-fascia', T, 'fas', 'ea'], f.thickness, edge, (thickness) => ({ fascia: { thickness } })),
      def(['tl-fascia-height', 'Výška', 'fash', 'ea'], f.height, edge, (height) => ({ fascia: { height } })),
    );
  return out;
}

/** Číselná pole typu v pořadí, ve kterém si je berou kóty náhledu. */
export function numDefs(m: Model, r: TypeRef): NumDef[] {
  const roof = m.roofTypes[r.id];
  return [...layerDefs(m, r), ...bandDefs(m, r), ...slabDefs(m, r), ...(roof ? roofDefs(roof) : [])];
}

/** Model s rozepsanou hodnotou: zkušební běh stejného příkazu; nepovolená hodnota se neukáže. */
export function draftedModel(s: Session, defs: readonly NumDef[], drafts: Drafts): Model {
  for (const d of defs) {
    const v = drafts[d.id];
    const m = v === undefined ? undefined : s.editor.preview(d.command, d.params(v));
    if (m) return m;
  }
  return s.model;
}

/** Pole kóty s klíči `d` (null = kóta se jen čte). */
export function dimFieldOf(s: Session, defs: readonly NumDef[], d: string): DimField | null {
  const f =
    defs[
      bestMatch(
        d,
        defs.map((x) => x.k),
      )
    ];
  if (!f) return null;
  return {
    id: f.id,
    label: f.label,
    unit: 'mm',
    value: f.value,
    onSet: (v) => void s.run(f.command, f.params(v)),
  };
}
