// Míry, světlo a rozsah platnosti hrany podhledu (maketa, stránka hrany a stěny). Míra patří druhu hrany: platí pro
// všechny hrany toho druhu, jiná míra jen tady = kopie druhu.
import { EDGE_KINDS, edgeProfileTemplate, isCurtain, type CeilingEdgeType } from '@bim-light/core';
import { ownEdgeType, setEdge } from '../../session/ceiling-edge.ts';
import { editProfile } from '../../session/profile.ts';
import type { EdgePick } from '../../session/selection.ts';
import type { Session } from '../../session/session.ts';
import { Num, Select } from '../cabinet-panel/fields.tsx';
import { Act, Section } from '../cabinet-menu/parts.tsx';

interface P {
  readonly s: Session;
  readonly pick: EdgePick;
  readonly type: CeilingEdgeType;
  readonly title?: string;
  /** Míry platí pro všechny hrany kolem téhle úrovně. */
  readonly around?: string;
}

const COLORS = [
  ['2700', '2 700 K'],
  ['3000', '3 000 K'],
  ['4000', '4 000 K'],
  ['tunable', 'Měnitelná'],
] as const;
const SUPPLIES = [
  ['cove', 'V kaslíku'],
  ['hatch', 'V revizi'],
  ['cabinet', 'Ve skříni'],
] as const;

const update = ({ s, type }: P, p: Record<string, unknown>) =>
  void s.run('ceilingEdgeType.update', { edgeTypeId: type.id, ...p });

/** Používá druh i jiná hrana, než je tahle? Pak má smysl vlastní kopie. */
const shared = ({ s, pick, type, around }: P) => {
  const uses = Object.values(s.model.ceilings)
    .flatMap((c) => [
      ...(c.edges ?? []).filter(
        (u) => !around || c.id !== pick.ceilingId || (u.a !== around && u.b !== around),
      ),
      ...(c.wallEdges ?? []),
    ])
    .filter((u) => u.edgeTypeId === type.id);
  return uses.length > (around ? 0 : 1);
};

/** Druhy téhož tvaru v projektu; jeden = nic k výběru. */
function OwnTypes({ s, pick, type, around }: P) {
  const list = Object.values(s.model.ceilingEdgeTypes).filter((t) => t.kind === type.kind);
  if (list.length < 2) return null;
  return (
    <div class="cl-druh">
      <Select
        label="Druh"
        testid="ceiling-edge-type"
        value={type.id}
        items={list.map((t) => [t.id, t.name] as const)}
        on={(id) =>
          void (around
            ? s.run('ceiling.setEdge', { ceilingId: pick.ceilingId, a: around, edge: id })
            : setEdge(s, pick, id))
        }
      />
    </div>
  );
}

/** Volby vedle měr: kde leží LED pásek a kolik je kolejnic. */
const Options = (p: P) => {
  const { type } = p;
  return (
    <>
      {type.kind === 'led' && (
        <Select
          label="Pásek"
          testid="ceiling-edge-strip"
          value={type.strip ?? 'lip'}
          items={[
            ['lip', 'Na lemu'],
            ['face', 'U čela'],
            ['shelf', 'Na polici'],
          ]}
          on={(strip) => update(p, { strip })}
        />
      )}
      {isCurtain(type.kind) && (
        <Select
          label="Kolejnice"
          testid="ceiling-edge-rails"
          value={String(type.rails ?? 2)}
          items={[
            ['1', 'Jedna'],
            ['2', 'Dvě'],
          ]}
          on={(v) => update(p, { rails: Number(v) })}
        />
      )}
    </>
  );
};

export function Measures(p: P) {
  const { type } = p;
  const { fields } = EDGE_KINDS[type.kind];
  if (!fields.length) return null;
  return (
    <Section title={p.title ?? 'Míry'}>
      <OwnTypes {...p} />
      <div class={`cp-row${type.kind === 'led' || type.kind === 'curtainLed' ? 3 : 2}`}>
        {fields.map((f) => (
          <Num
            key={f.key}
            label={f.label}
            testid={`ceiling-edge-${f.key}`}
            value={type[f.key] ?? 0}
            unit={f.unit}
            of={type.id}
            on={(v) => update(p, { [f.key]: v })}
          />
        ))}
        <Options {...p} />
      </div>
      {shared(p) && (
        <div class="cm-tlac">
          <Act testid="ceiling-edge-own" run={() => ownEdgeType(p.s, p.pick, type, p.around)}>
            Jiné míry jen tady
          </Act>
        </div>
      )}
    </Section>
  );
}

export function Light(p: P) {
  const { light } = p.type;
  if (!light) return null;
  const set = (v: Record<string, unknown>) => update(p, { light: v });
  return (
    <Section title="LED pásek">
      <div class="cp-row3">
        <Select
          label="Barva světla"
          testid="ceiling-edge-color"
          value={light.color}
          items={COLORS}
          on={(color) => set({ color })}
        />
        <Num
          label="Příkon"
          testid="ceiling-edge-power"
          value={light.power}
          unit="W/m"
          of={p.type.id}
          on={(power) => set({ power })}
        />
        <Select
          label="Napájení"
          testid="ceiling-edge-supply"
          value={light.supply}
          items={SUPPLIES}
          on={(supply) => set({ supply })}
        />
      </div>
    </Section>
  );
}

/** Vlastní profil: dosavadní se otevře v Editoru 2D, vzorová římsa se nejdřív stane profilem projektu. */
function drawProfile({ s, type }: P, dz: number) {
  if (type.profileId && s.model.profiles[type.profileId]) return void editProfile(s, type.profileId);
  const mark = s.editor.mark();
  const contour = edgeProfileTemplate(type.width ?? 90, dz);
  const made = s.run('profile.create', { name: 'Profil hrany podhledu', contour });
  const profileId = made.ok ? made.created[0] : undefined;
  if (!profileId || !s.run('ceilingEdgeType.update', { edgeTypeId: type.id, profileId }).ok)
    return s.editor.rollback(mark);
  editProfile(s, profileId, () => s.editor.squash(mark, 'Vlastní profil hrany podhledu'));
  s.changed();
}

export const OwnProfile = (p: P & { dz: number }) =>
  p.type.kind === 'custom' ? (
    <div class="cm-tlac">
      <Act testid="ceiling-edge-draw" run={() => drawProfile(p, p.dz)}>
        Nakreslit v Editoru 2D
      </Act>
    </div>
  ) : null;
