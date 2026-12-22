// Pole tvaru dílu pod Tvarem a Materiálem: osa válce, u vytaženého obrysu směr, natažení a kreslení obrysu
// v Editoru 2D (PS7, stavy E1 a E2 makety), u profilu po dráze profil z knihovny.
import type { PartDef, PartShape } from '@bim-light/core';
import { Pick, Row, Segments } from './inputs.tsx';
import type { PartProps } from './PartPanel.tsx';

const AXES = [
  ['z', 'Nahoru'],
  ['y', 'Dopředu'],
  ['x', 'Do strany'],
] as const;

function Cylinder({ shape, set }: { shape: Extract<PartShape, { kind: 'cylinder' }>; set: Set }) {
  return (
    <Row label="Osa válce">
      <Pick
        value={shape.axis}
        testid="tpl-shape-axis"
        label="Osa válce"
        items={AXES}
        on={(axis) => set({ ...shape, axis } as PartShape)}
      />
    </Row>
  );
}

type Set = (shape: PartShape) => void;

function Extrusion({ shape, set }: { shape: Extract<PartShape, { kind: 'extrusion' }>; set: Set }) {
  return (
    <>
      <Row label="Vytáhnout">
        <Pick
          value={shape.axis}
          testid="tpl-shape-axis"
          label="Vytáhnout"
          items={AXES}
          on={(axis) => set({ ...shape, axis } as PartShape)}
        />
      </Row>
      <Segments
        value={shape.fit}
        testid="tpl-shape-fit"
        label="Při změně měr"
        items={[
          ['stretch', 'Natáhnout s dílem'],
          ['exact', 'Držet tvar'],
        ]}
        on={(fit) => set({ ...shape, fit } as PartShape)}
      />
    </>
  );
}

function Profile({ s, p }: PartProps & { p: PartDef }) {
  return p.shape.kind === 'pathProfile' ? (
    <p class="tpl-msg">{`Profil ${s.model.profiles[p.shape.profileId]?.name ?? '?'}. Dráhu zatím mění AI.`}</p>
  ) : null;
}

export function ShapeFields(x: PartProps) {
  const { s, t, p } = x;
  const set: Set = (shape) => s.run('itemTemplate.setPart', { id: t.id, partId: p.id, shape });
  if (p.shape.kind === 'cylinder') return <Cylinder shape={p.shape} set={set} />;
  if (p.shape.kind === 'extrusion') return <Extrusion shape={p.shape} set={set} />;
  return <Profile {...x} />;
}
