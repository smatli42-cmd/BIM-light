// K čemu předmět slouží (STAV-tvary-3d D 1): samostatný kus, nebo díl nábytku – úchytka na čelo, podnož stolu,
// podpěra police, čalounění desky – a které rozměry díl převezme od nábytku. Zápis itemTemplate.setInfo › mounts a takes.
import {
  isTakeable,
  partMountOf,
  PART_MOUNTS,
  PART_MOUNT_NAMES,
  TAKES_OF,
  takesOf,
  type CustomTemplate,
  type PartMount,
  type TakeSide,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Pick, Row, Segments } from './inputs.tsx';

const cap = (x: string) => `${x.charAt(0).toUpperCase()}${x.slice(1)}`;

/** Popisek převzatého rozměru podle toho, od čeho ho díl bere. */
const TAKE_LABELS: Readonly<Record<PartMount, Partial<Record<TakeSide, string>>>> = {
  front: {},
  tableBase: { width: 'Šířka stolu', depth: 'Hloubka stolu', height: 'Výška pod desku' },
  shelfSupport: { depth: 'Hloubka police' },
  upholstery: { width: 'Šířka plochy desky', height: 'Výška plochy desky', depth: 'Tloušťka pěny' },
  leg: { height: 'Výška pod desku nebo dno' },
};
const HINTS: Readonly<Record<PartMount, string>> = {
  front: 'Vybereš ji ve skříni: skupina Úchytky.',
  tableBase: 'Vybereš ji ve stole: Podnož. Vršek předmětu dosedne pod desku.',
  shelfSupport:
    'Vybereš ji u konzole pod policí: Tvar konzole. Vršek dosedne pod polici, zadní strana na stěnu.',
  upholstery: 'Vybereš ho u dílce: Přidat › Čalounění. Zadní strana předmětu dosedne na desku.',
  leg: 'Noha stolu, skříně nebo lavice. Kresli levou přední, ostatní jsou její zrcadla.',
};

type Set = (patch: Record<string, unknown>) => void;

/** Které míry šablony převezmou rozměr nábytku; u podnože i kolik jich pod stůl patří. */
function TakeFields({ t, mount, set }: { t: CustomTemplate; mount: PartMount; set: Set }) {
  const takes = takesOf(t);
  const measures = t.params.filter(isTakeable).map((p) => [p.key, `→ ${p.label}`] as const);
  const take = (side: TakeSide, v: string) => {
    const { [side]: _old, ...rest } = takes;
    set({ takes: v ? { ...rest, [side]: v } : rest });
  };
  return (
    <>
      {TAKES_OF[mount].length > 0 && <span class="tpl-fl">Přizpůsobí se podle nábytku</span>}
      {TAKES_OF[mount].map((side) => (
        <Row key={side} label={TAKE_LABELS[mount][side] ?? side}>
          <Pick
            value={takes[side] ?? ''}
            testid={`tpl-take-${side}`}
            label={TAKE_LABELS[mount][side] ?? side}
            items={[['', 'pevná'], ...measures]}
            on={(v) => take(side, v)}
          />
        </Row>
      ))}
      {mount === 'tableBase' && (
        <Row label="Pod stůl patří">
          <Segments
            value={String(takes.count ?? 1)}
            testid="tpl-take-count"
            label="Počet pod jedním stolem"
            items={[
              ['1', 'Jedna'],
              ['2', 'Dvě'],
            ]}
            on={(v) => set({ takes: { ...takes, count: Number(v) } })}
          />
        </Row>
      )}
    </>
  );
}

export function PurposeFields({ s, t }: { s: Session; t: CustomTemplate }) {
  const mount = partMountOf(t);
  const set: Set = (patch) => {
    s.run('itemTemplate.setInfo', { id: t.id, ...patch });
    s.changed();
  };
  return (
    <>
      <Row label="Slouží jako">
        <Pick
          value={mount ?? 'free'}
          testid="tpl-purpose"
          label="Slouží jako"
          items={[
            ['free', 'Samostatný předmět'],
            ...PART_MOUNTS.map((k) => [k, cap(PART_MOUNT_NAMES[k])] as const),
          ]}
          on={(v) => set({ mounts: [v] })}
        />
      </Row>
      {mount && <p class="tpl-msg">{HINTS[mount]}</p>}
      {mount && <TakeFields t={t} mount={mount} set={set} />}
    </>
  );
}
