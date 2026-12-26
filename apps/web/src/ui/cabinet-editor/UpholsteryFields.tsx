// Čalounění vybraného dílce (STAV-calouneni 2): vzor z obrázků, strana desky, odsazení od hran, pole se spárou,
// tloušťka pěny, míry vzoru a materiál potahu a pěny. Každá volba je příkaz cabinet.updateFitting (jeden krok Zpět).
import {
  FIELD_GAP,
  INSET_EDGES,
  sidesOf,
  typeTemplate,
  UPHOLSTERY_SIDE_NAMES,
  upholsterySide,
  type Board,
  type Cabinet,
  type CabinetFitting,
  type CustomTemplate,
  type InsetEdge,
  type ItemType,
  type Model,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { More, Num, Select, Step, Sub } from '../cabinet-panel/fields.tsx';
import { PatternTiles } from '../cabinet-panel/upholstery-tiles.tsx';
import { MaterialField } from '../materials/MaterialPicker.tsx';

const cap = (x: string) => `${x.charAt(0).toUpperCase()}${x.slice(1)}`;

/** Popisky odsazení: u vodorovné desky je „nahoře“ zadní hrana. */
const edgeName = (b: Board): Readonly<Record<InsetEdge, string>> =>
  b.orientation === 'flat'
    ? { left: 'Zleva', right: 'Zprava', bottom: 'Zepředu', top: 'Zezadu' }
    : { left: 'Zleva', right: 'Zprava', bottom: 'Zdola', top: 'Shora' };

/** Materiály vzoru v panelu: potah a pěna; podklad jen se svou tloušťkou. Vlastní tvar má pod nimi své role. */
const ROLES = [
  ['fabric', 'Potah'],
  ['foam', 'Pěna'],
  ['board', 'Podklad'],
] as const;

type Update = (patch: Record<string, unknown>) => void;

/** Role šablony, která není jen z měkkého povrchu (vlastní tvar modeláře): potah i rám se jmenují podle ní. */
function ownRoles(m: Model, type: ItemType | undefined): CustomTemplate['roles'] {
  const id = type && 'custom' in type.source ? type.source.custom : undefined;
  const t = id ? m.itemTemplates[id] : undefined;
  return t?.parts.some((p) => p.shape.kind !== 'cushion') ? t.roles : [];
}

/** Role materiálu vzoru s popiskem; `noBase` = podklad má nulovou tloušťku, jeho materiál není co měnit. */
export function upholsteryRoles(m: Model, type: ItemType | undefined, noBase: boolean) {
  const has = (k: string) => !!type && k in type.materials;
  const known: readonly (readonly [string, string])[] = ROLES.filter(
    ([k]) => has(k) && !(k === 'board' && noBase),
  );
  const own = ownRoles(m, type).filter((r) => has(r.key) && !ROLES.some(([k]) => k === r.key));
  return [...known, ...own.map((r) => [r.key, r.label] as const)];
}

/** Potah a pěna: změna najde nebo založí typ s jiným materiálem, ostatní kusy zůstanou. */
export function UpholsteryMaterials(p: {
  s: Session;
  type: ItemType | undefined;
  testid: string;
  /** Podklad má nulovou tloušťku – jeho materiál není co měnit. */
  noBase?: boolean;
  on: (role: string, materialId: string) => void;
}) {
  const { s, type } = p;
  return (
    <>
      {upholsteryRoles(s.model, type, !!p.noBase).map(([k, title]) => (
        <MaterialField
          key={k}
          s={s}
          title={title}
          value={type?.materials[k] ?? ''}
          testid={`${p.testid}-mat-${k}`}
          onPick={(id) => id && p.on(k, id)}
        />
      ))}
    </>
  );
}

/** Míry vzoru jen pro tento kus (rozteč, prošití, zaoblení, podklad…); převzaté tu nejsou. */
function Measures({ m, f, tid, upd }: { m: Model; f: CabinetFitting; tid: string; upd: Update }) {
  const type = f.typeId ? m.itemTypes[f.typeId] : undefined;
  if (!type) return null;
  const tpl = typeTemplate(m, type);
  const taken = new Set(Object.values(tpl.part?.takes ?? {}));
  const own = tpl.params.filter((p) => p.unit === 'mm' && !taken.has(p.key));
  if (!own.length) return null;
  const value = (k: string) => Number(f.params?.[k] ?? type.params[k] ?? 0);
  return (
    <More label="Míry vzoru" testid={`${tid}-measures`}>
      {own.map((p) => (
        <Num
          key={p.key}
          line
          label={p.label}
          testid={`${tid}-p-${p.key}`}
          value={value(p.key)}
          on={(v) => upd({ params: { [p.key]: v } })}
        />
      ))}
    </More>
  );
}

interface PartProps {
  readonly f: CabinetFitting;
  readonly b: Board;
  readonly tid: string;
  readonly upd: Update;
}

/** Odsazení čalounění od čtyř hran plochy. */
function Insets({ f, b, tid, upd }: PartProps) {
  const names = edgeName(b);
  return (
    <>
      <Sub>Odsazení od hran</Sub>
      <div class="cp-row2">
        {INSET_EDGES.map((k) => (
          <Num
            key={k}
            label={names[k]}
            testid={`${tid}-inset-${k}`}
            value={f.inset?.[k] ?? 0}
            on={(v) => upd({ inset: { [k]: v } })}
          />
        ))}
      </div>
    </>
  );
}

/** Počet polí vedle sebe a nad sebou, spára jen když je polí víc. */
function Grid({ f, b, tid, upd }: PartProps) {
  const [cols, rows] = [f.cols ?? 1, f.rows ?? 1];
  const step = { min: 1, max: 20 };
  return (
    <>
      <Sub>Pole</Sub>
      <Step {...step} label="Vedle sebe" testid={`${tid}-cols`} value={cols} on={(v) => upd({ cols: v })} />
      <Step
        {...step}
        label={b.orientation === 'flat' ? 'Za sebou' : 'Nad sebou'}
        testid={`${tid}-rows`}
        value={rows}
        on={(v) => upd({ rows: v })}
      />
      {cols * rows > 1 && (
        <Num
          label="Spára mezi poli"
          testid={`${tid}-gap`}
          value={f.gap ?? FIELD_GAP}
          on={(gap) => upd({ gap })}
        />
      )}
    </>
  );
}

function Fields({ s, c, f, b }: { s: Session; c: Cabinet; f: CabinetFitting; b: Board }) {
  const tid = `fitting-${f.id}`;
  const upd: Update = (patch) =>
    void s.run('cabinet.updateFitting', { cabinetId: c.id, fittingId: f.id, ...patch });
  const type = f.typeId ? s.model.itemTypes[f.typeId] : undefined;
  const thick = type && typeTemplate(s.model, type).part?.takes.depth;
  const x = { f, b, tid, upd };
  return (
    <>
      <div class="cp-row2">
        <Select
          label="Strana desky"
          testid={`${tid}-side`}
          value={upholsterySide(c, b, f.side)}
          items={sidesOf(b).map((k) => [k, cap(UPHOLSTERY_SIDE_NAMES[k])] as const)}
          on={(side) => upd({ side })}
        />
        {thick && (
          <Num
            label="Tloušťka pěny"
            testid={`${tid}-thickness`}
            value={f.thickness ?? Number(type.params[thick] ?? 0)}
            on={(thickness) => upd({ thickness })}
          />
        )}
      </div>
      <Insets {...x} />
      <Grid {...x} />
      <UpholsteryMaterials
        s={s}
        type={type}
        noBase={Number(f.params?.['podklad'] ?? type?.params['podklad'] ?? 1) === 0}
        testid={tid}
        on={(role, id) => upd({ part: { typeId: f.typeId, materials: { [role]: id } } })}
      />
      <Measures m={s.model} f={f} tid={tid} upd={upd} />
    </>
  );
}

export function UpholsteryFields({ s, c, f }: { s: Session; c: Cabinet; f: CabinetFitting }) {
  const b = c.boards.find((x) => x.id === f.host);
  if (!b) return null;
  const ids = { cabinetId: c.id, fittingId: f.id };
  return (
    <div class="uph">
      <PatternTiles
        m={s.model}
        typeId={f.typeId}
        testid={`fitting-${f.id}-pattern`}
        on={(template) => s.run('cabinet.updateFitting', { ...ids, part: { template } })}
      />
      <Fields s={s} c={c} f={f} b={b} />
    </div>
  );
}
