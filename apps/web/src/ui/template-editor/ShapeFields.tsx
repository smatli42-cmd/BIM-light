// Pole tvaru dílu pod Tvarem a Materiálem: osa válce, u vytaženého obrysu směr, natažení a kreslení obrysu
// v Editoru 2D (PS7, stavy E1 a E2 makety), u profilu po dráze profil z knihovny.
import type { PartDef, PartShape } from '@bim-light/core';
import { editPartOutline } from '../../session/part-outline.ts';
import { Icon } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { AXES } from './axes.ts';
import { CushionFields } from './CushionFields.tsx';
import { Pick, Row } from './inputs.tsx';
import type { PartProps } from './PartPanel.tsx';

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

function Extrusion(x: PartProps & { shape: Extract<PartShape, { kind: 'extrusion' }>; set: Set }) {
  const { s, t, p, shape, set } = x;
  return (
    <>
      <Row label="Obrys">
        <Button small testid="tpl-shape-draw" onClick={() => editPartOutline(s, t.id, p.id)}>
          <Icon name="pen" size={15} /> Kreslit obrys…
        </Button>
      </Row>
      <Row label="Vytáhnout">
        <Pick
          value={shape.axis}
          testid="tpl-shape-axis"
          label="Vytáhnout"
          items={AXES}
          on={(axis) => set({ ...shape, axis } as PartShape)}
        />
      </Row>
      <Row label="Při změně">
        <Pick
          value={shape.fit}
          testid="tpl-shape-fit"
          label="Při změně měr"
          items={[
            ['stretch', 'Natáhnout s dílem'],
            ['exact', 'Držet přesný tvar'],
          ]}
          on={(fit) => set({ ...shape, fit } as PartShape)}
        />
      </Row>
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
  if (p.shape.kind === 'extrusion') return <Extrusion {...x} shape={p.shape} set={set} />;
  if (p.shape.kind === 'cushion') return <CushionFields {...x} shape={p.shape} set={set} />;
  return <Profile {...x} />;
}
