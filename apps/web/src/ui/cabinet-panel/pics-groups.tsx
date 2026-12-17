// Malá skříň v hlavičce skupiny (schválená maketa var. A): pořád stejná, modrá je jen část, kterou skupina
// mění. Obrys `d-mo`, měněná plocha `d-ma`, měněná čára `d-mal`.
import type { ComponentChildren } from 'preact';
import { Pic, R } from './draw.tsx';
import type { GroupKey } from './summary.ts';

const A = 'd-ma';
const AL = 'd-mal';
const Box = () => <R x={5} y={4} w={26} h={28} c="d-mo" />;
const P = ({ d, c = AL }: { d: string; c?: string }) => <path d={d} class={c} />;
const Dot = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r={3} class={A} />;

const ICONS: Record<GroupKey, () => ComponentChildren> = {
  rozmery: () => (
    <>
      <R x={8} y={4} w={24} h={22} c={AL} />
      <P d="M8 31H32M8 29v4M32 29v4M4 4V26M2 4h4M2 26h4" />
    </>
  ),
  sokl: () => (
    <>
      <Box />
      <R x={7} y={27} w={22} h={5} c={A} />
    </>
  ),
  vnitrek: () => (
    <>
      <Box />
      <P d="M18 4V32M18 13H31M18 22H31M5 18H18" />
    </>
  ),
  cela: () => (
    <>
      <Box />
      <R x={6.5} y={5.5} w={11} h={25} c={A} />
      <R x={19} y={5.5} w={10.5} h={25} c={A} />
    </>
  ),
  vzhled: () => (
    <>
      <Box />
      <R x={6.5} y={5.5} w={23} h={25} c={A} />
      <R x={11} y={10} w={14} h={16} c={AL} />
    </>
  ),
  listy: () => (
    <>
      <R x={9} y={8} w={22} h={24} c="d-mo" />
      <R x={4} y={4} w={5} h={28} c={A} />
      <R x={9} y={4} w={22} h={4} c={A} />
    </>
  ),
  mat: () => (
    <>
      <Box />
      <P d="M5 16L17 4M5 24L25 4M5 32L31 6M13 32L31 14M21 32L31 22" />
    </>
  ),
  adv: () => (
    <>
      <P d="M6 10H30M6 18H30M6 26H30" c="d-mo" />
      <Dot x={13} y={10} />
      <Dot x={23} y={18} />
      <Dot x={11} y={26} />
    </>
  ),
};

export const GroupIcon = ({ g }: { g: GroupKey }) => (
  <Pic w={36} h={36} class="cp-mini">
    {ICONS[g]()}
  </Pic>
);
