// Zrcadlo s úchyty nebo polička s konzolemi na desku z kterékoli strany (menu nábytku E3): dílec i kování
// jedním příkazem a jedním krokem Zpět – totéž, co editor skříně skládal ze dvou příkazů.
import { ACCESSORY_KINDS, accessoryBox, MIRROR_T, type AccessoryKind } from '../../cabinet/accessory-box.ts';
import { fittingSide } from '../../cabinet/fitting-side.ts';
import type { LocalBox } from '../../cabinet/frame.ts';
import type { UpholsterySide } from '../../cabinet/upholstery-types.ts';
import { UPHOLSTERY_SIDES } from '../../cabinet/upholstery-types.ts';
import type { Board, Cabinet } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetAddBoard } from './boards.ts';
import { cabinetAddFitting } from './fittings.ts';
import { cabinetOf, GROUP } from './shared.ts';
import { checkSide } from './upholstery-fields.ts';

interface AccessoryIn {
  cabinetId: Id;
  kind: AccessoryKind;
  host: string;
  side?: UpholsterySide;
  width?: number;
  height?: number;
  depth?: number;
  x?: number;
  z?: number;
}

const OPPOSITE: Partial<Record<UpholsterySide, UpholsterySide>> = {
  front: 'back',
  back: 'front',
  left: 'right',
  right: 'left',
};

function boardOf(kind: AccessoryKind, k: LocalBox, sideways: boolean) {
  const at = { x: Math.round(k.x), y: Math.round(k.y), z: Math.round(k.z) };
  if (kind === 'shelf')
    return {
      ...{ role: 'shelfFixed' as const, name: 'polička', orientation: 'flat' as const, ...at },
      ...{ length: k.dx, width: k.dy, thickness: k.dz },
    };
  const orientation: Board['orientation'] = sideways ? 'side' : 'front';
  return {
    ...{ role: 'mirror' as const, name: 'zrcadlo', orientation, ...at, thickness: MIRROR_T },
    ...{ length: sideways ? k.dy : k.dx, width: k.dz },
  };
}

function hostOf(c: Cabinet, p: AccessoryIn): Board {
  const b = c.boards.find((x) => x.id === p.host) ?? fail('not-found', `Dílec ${p.host} ve skříni není`);
  if (b.orientation === 'flat')
    fail('invalid', 'zrcadlo a polička patří na svislou desku (bok, příčka, záda)');
  checkSide(b, { kind: 'hook', ...(p.side && { side: p.side }) });
  return b;
}

export const cabinetAddAccessory = defineCommand<AccessoryIn>({
  name: 'cabinet.addAccessory',
  label: 'Zrcadlo nebo polička na desku',
  description:
    'Na svislou desku host skříně cabinetId (bok, příčka, záda, obkladová deska) přidá z kterékoli strany ' +
    'kind mirror = zrcadlo se čtyřmi úchyty nebo shelf = poličku na konzolích, dílec i kování najednou. ' +
    'side = strana desky: po čele front / back, bok a příčka left / right (right = plocha, která kouká doprava); ' +
    'bez side vpředu, u boku dovnitř kusu. width, height (zrcadlo), depth (polička 250), x = levý ' +
    'okraj podél desky (na boku a příčce přední), bez x na střed, z = spodek nad spodkem skříně. Háčky a věšáková lišta na bok jsou cabinet.addFitting › side.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      kind: S.enumOf(ACCESSORY_KINDS, 'mirror = zrcadlo, shelf = polička'),
      host: { type: 'string', description: 'id svislého dílce' },
      side: S.enumOf(UPHOLSTERY_SIDES, 'strana desky (front / back, bok left / right)'),
      width: S.number('šířka podél desky (mm)', { minimum: 50, maximum: 5000 }),
      height: S.number('výška zrcadla (mm)', { minimum: 50, maximum: 5000 }),
      depth: S.number('hloubka poličky (mm), výchozí 250', { minimum: 50, maximum: 1500 }),
      x: S.number('levý okraj v soustavě skříně, na boku a příčce vzdálenost y od čela (chybí = na střed)'),
      z: S.number('spodní hrana nad spodkem skříně (mm)'),
    },
    ['cabinetId', 'kind', 'host'],
  ),
  examples: [{ cabinetId: '<id skříně>', kind: 'mirror', host: '<id boku>', side: 'right' }],
  run(model, p, ctx) {
    const c = cabinetOf(model, p.cabinetId);
    const b = hostOf(c, p);
    const face = { kind: 'hook' as const, ...(p.side && { side: p.side }) };
    const side = fittingSide(c, b, face) ?? 'front';
    const box = accessoryBox(c, b, p);
    const board = boardOf(p.kind, box, side === 'left' || side === 'right');
    const added = cabinetAddBoard.run(model, { cabinetId: c.id, ...board }, ctx);
    const boards = cabinetOf(added.model, c.id).boards;
    const id = (boards[boards.length - 1] as Board).id;
    const fitting =
      p.kind === 'mirror' ? { kind: 'mirrorClip' as const, count: 4 } : { kind: 'bracket' as const };
    const hold = p.kind === 'mirror' ? side : OPPOSITE[side];
    // Na desce po čele zůstane výchozí strana, ať kus vyjde stejně jako z editoru.
    const own = side === 'front' || !hold ? {} : { side: hold };
    const out = cabinetAddFitting.run(added.model, { cabinetId: c.id, host: id, ...fitting, ...own }, ctx);
    return { model: out.model, created: [id] };
  },
});
