// Uložení předmětu v info boxu (navrh-jednotny-predmet J1; STAV-nabytek-atyp / panel 2–5): na čem kus leží, u kusu na
// ploše vzdálenosti od hran a otočení, u panelu mezi skříněmi výška, varování a tlačítko Uvolnit. Vše jde stejným
// příkazem item.update { mount }, jaký má AI.
import {
  betweenOf,
  clashesOfPanel,
  faceEdges,
  faceOf,
  mountHostName,
  type BetweenMount,
  type FaceMount,
  type Item,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Num } from '../stair/StairFields.tsx';

const SIDE_TEXT: Readonly<Record<FaceMount['side'], string>> = {
  top: 'na ploše',
  bottom: 'pod plochou',
  left: 'na levé straně',
  right: 'na pravé straně',
  front: 'zepředu',
  back: 'zezadu',
};

const round = (v: number) => Math.round(v * 10) / 10;

function FaceFields({ s, it, face }: { s: Session; it: Item; face: FaceMount }) {
  const edges = faceEdges(s.model, it, face);
  const { kind, host, side } = face;
  const set = (p: object) => s.run('item.update', { itemId: it.id, mount: { kind, host, side, ...p } });
  if (!edges) return null;
  const at = { left: edges.left, bottom: edges.bottom };
  return (
    <>
      <Num
        label="Od levé hrany"
        testid="item-mount-left"
        value={round(at.left)}
        on={(left) => set({ edges: { ...at, left }, angle: face.angle })}
      />
      <Num
        label="Od spodní hrany"
        testid="item-mount-bottom"
        value={round(at.bottom)}
        on={(bottom) => set({ edges: { ...at, bottom }, angle: face.angle })}
      />
      <Num
        label="Otočení v ploše (°)"
        testid="item-mount-angle"
        value={round(face.angle)}
        on={(angle) => set({ u: face.u, v: face.v, angle })}
      />
    </>
  );
}

function BetweenFields({ s, it, mount }: { s: Session; it: Item; mount: BetweenMount }) {
  const { kind, cabinets, pose } = mount;
  return (
    <Num
      label={pose === 'seat' ? 'Výška sedu' : 'Spodní hrana nad podlahou'}
      testid="item-mount-level"
      value={round(mount.level)}
      on={(level) => s.run('item.update', { itemId: it.id, mount: { kind, cabinets, pose, level } })}
    />
  );
}

function betweenText(s: Session, mount: BetweenMount): string {
  const names = mount.cabinets.map((id) => (id && s.model.cabinets[id]?.mark) || 'smazaná');
  return `${mount.pose === 'seat' ? 'sedák' : 'opěrák'} mezi skříněmi ${names.join(' a ')}`;
}

export function MountSection({ s, it }: { s: Session; it: Item }) {
  const [face, between] = [faceOf(it), betweenOf(it)];
  if (!face && !between) return null;
  return (
    <Section
      title="Uložení"
      info="Kus jde s hostitelem (posun, otočení, změna výšky). Výšku dává plocha; po uvolnění stojí volně."
    >
      <div class="muted" data-testid="item-mount">
        {face
          ? `${SIDE_TEXT[face.side]}: ${mountHostName(s.model, face.host)}`
          : between && betweenText(s, between)}
      </div>
      {face && <FaceFields s={s} it={it} face={face} />}
      {between && <BetweenFields s={s} it={it} mount={between} />}
      {clashesOfPanel(s.model, it.id).map((c) => (
        <p key={c.message} class="ib-warn" data-testid="item-panel-clash">
          {c.message}
        </p>
      ))}
      <button
        data-testid="item-mount-free"
        title="Předmět zůstane stát na místě, ale přestane jít s hostitelem"
        onClick={() => s.run('item.update', { itemId: it.id, mount: { kind: 'free' } })}
      >
        Uvolnit
      </button>
    </Section>
  );
}
