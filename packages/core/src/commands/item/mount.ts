// Uložení kusu z příkazu (navrh-jednotny-predmet, etapa J1; STAV-nabytek-atyp / panel): item.place a item.update
// s parametrem `mount` – volně, v přihrádce skříně (S2), na ploše desky, dílce nebo stěny (mount-face.ts), nebo mezi
// dvěma skříněmi. Kus mimo plochu je chyba příkazu (Rozhodl Code 6).
import type { ItemMountKind } from '../../item-template/custom-types.ts';
import { itemLabel } from '../../item/between-follow.ts';
import { betweenState } from '../../item/between.ts';
import { freeItem } from '../../item/frame.ts';
import { betweenOf, isUpright, type BetweenMount } from '../../item/mount-types.ts';
import { hangsUnder } from '../../item/place-default.ts';
import { typeTemplate } from '../../item/template-for.ts';
import type { Item } from '../../item/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { arranged } from '../appliance/arrange.ts';
import { putInHost, resolveHost } from '../appliance/host.ts';
import { cabinetOf } from '../cabinet/shared.ts';
import { fail, type CommandContext } from '../types.ts';
import { onFace } from './mount-face.ts';
import type { BetweenParam, FreePose, MountParam } from './mount-schema.ts';
import { itemTypeOf, putItem } from './shared.ts';

/** Druh uložení z parametru (navrh-jednotny-predmet 5.1: free / faceTop / faceBottom / faceSide / slot). */
function mountKind(m: Model, it: Item, p: Exclude<MountParam, BetweenParam>): ItemMountKind {
  if (p.kind !== 'face') return p.kind;
  const h = p.host;
  const board = h && 'board' in h ? m.cabinets?.[h.board[0]]?.boards.find((b) => b.id === h.board[1]) : null;
  const upright = (h && ('wall' in h || 'behind' in h)) || (board && board.orientation !== 'flat');
  const side = p.side ?? (hangsUnder(m, it) ? 'bottom' : 'top');
  if (side === 'side' || isUpright(side) || (!p.side && upright)) return 'faceSide';
  return side === 'bottom' ? 'faceBottom' : 'faceTop';
}

/** Kus položený rukou na vybranou plochu (menu nábytku, Díly z AI): plochu určil člověk, šablona ji neomezuje. */
export const byHand = (p?: MountParam): boolean => p?.kind === 'face' && !!p.host;

/** Vlastní šablona povoluje jen svá uložení (J6, Rozhodl Code J6 2); vestavěné šablony a panely beze změny. */
function allowedMount(m: Model, it: Item, p: MountParam): void {
  const t = typeTemplate(m, itemTypeOf(m, it.typeId));
  if (p.kind === 'between') {
    if (t.panel) return;
    fail(
      'invalid-params',
      'mount: mezi skříně jde jen čalouněný panel – šablona cushionPanel, nebo vlastní šablona s uložením upholstery (itemTemplate.setInfo › mounts)',
    );
  }
  // Kus, který už na ploše leží, se po ní posouvá a otáčí dál (plochu mu dal člověk).
  const stays =
    p.kind === 'face' && !p.host && it.mount?.kind === 'face' && (!p.side || p.side === it.mount.side);
  if (!t.mounts || t.panel || byHand(p) || stays) return;
  const kind = mountKind(m, it, p);
  if (!t.mounts.includes(kind))
    fail(
      'invalid-params',
      `mount: šablona předmětu dovoluje jen uložení ${t.mounts.join(', ')} (zadáno ${kind}) – další přidá itemTemplate.setInfo › mounts`,
    );
}

/** Výchozí výška sedu a spodní hrany opěráku (mm nad podlahou). */
const LEVEL = { seat: 450, back: 500 } as const;

/** Ostatní panely v mezeře mezi týmiž dvěma skříněmi. */
const inGap = (m: Model, it: Item, [a, b]: readonly [Id, Id]): Item[] =>
  Object.values(m.items).filter((x) => {
    const ids = betweenOf(x)?.cabinets;
    return x.id !== it.id && x.status !== 'demolished' && !!ids?.includes(a) && ids.includes(b);
  });

/** Panel mezi dvěma skříněmi; co příkaz nezadal, zůstane z dosavadního uložení. */
function onBetween(m: Model, item: Item, p: BetweenParam, notes: string[]): Model {
  const old = betweenOf(item);
  const [a, b] = p.cabinets ?? old?.cabinets ?? [];
  if (!a || !b)
    return fail('invalid-params', 'mount.cabinets: panel mezi skříněmi potřebuje dvě skříně [id, id]');
  const cabinets = [a, b] as const;
  for (const id of cabinets) cabinetOf(m, id);
  const pose = p.pose ?? old?.pose ?? 'seat';
  const kept = old?.pose === pose ? old : undefined;
  const others = inGap(m, item, cabinets);
  const seat = others.find((x) => betweenOf(x)?.pose === 'seat');
  // Opěrák se postaví na výšku sedu, když v mezeře sedák je.
  const base = pose === 'back' && seat ? (betweenOf(seat)?.level ?? LEVEL.back) : LEVEL[pose];
  const mount: BetweenMount = {
    ...{ kind: 'between', cabinets, pose },
    level: p.level ?? kept?.level ?? base,
    offset: p.offset ?? kept?.offset ?? 0,
    fit: p.fit ?? old?.fit ?? 'width',
  };
  const s = betweenState(m, item, mount);
  if (s.problem || !s.place) return fail('invalid', `Panel mezi skříně nejde: ${s.problem ?? 'nemá polohu'}`);
  const { laid: _laid, ...it } = item;
  // V jedné mezeře je nejvýš jeden sedák a jeden opěrák: nový nahradí dosavadní.
  const gone = others.filter((x) => betweenOf(x)?.pose === pose);
  if (gone.length)
    notes.push(
      `Nahradil ${pose === 'seat' ? 'sedák' : 'opěrák'}, který v mezeře byl: ${gone.map((x) => itemLabel(m, x)).join(', ')}`,
    );
  const drop = new Set(gone.map((x) => x.id));
  const items = Object.fromEntries(Object.entries(m.items).filter(([id]) => !drop.has(id)));
  return putItem({ ...m, items }, { ...it, ...s.place, mount });
}

/** Volný kus: zůstane, jak ležel; panel jde postavit (stand), položit (lie) nebo obrátit lícem dolů (hang). */
function onFloor(m: Model, it: Item, pose?: FreePose): Item {
  const { laid, ...free } = freeItem(m, it);
  if (!pose) return laid ? { ...free, laid } : free;
  if (!typeTemplate(m, itemTypeOf(m, it.typeId)).panel)
    fail('invalid-params', 'mount.pose: položit nebo postavit volně jde jen čalouněný panel');
  return pose === 'stand' ? free : { ...free, laid: { kind: pose } };
}

/** Bod pro výběr přihrádky (chybí = skříň bez volné přihrádky je chyba) a kus, který se nepočítá. */
export interface MountOpts {
  readonly at?: Vec2 | undefined;
  readonly except?: Id;
  /** Bod kusu nebo výšku spodku zadal příkaz (jinak panel a kus na svislé ploše jde na její střed). */
  readonly here?: boolean;
  readonly height?: boolean;
  /** Kus už v modelu stojí (item.update). */
  readonly stands?: boolean;
}

/** Kus s novým uložením (item.place / item.update); upozornění (skříň bez volné přihrádky) do `notes`. */
export function withMount(
  m: Model,
  it: Item,
  p: MountParam,
  ctx: CommandContext,
  notes: string[],
  o: MountOpts = {},
): Model {
  allowedMount(m, it, p);
  if (p.kind === 'face')
    return onFace(m, it, p, { notes, here: !!o.here, height: !!o.height, stands: !!o.stands });
  if (p.kind === 'between') return onBetween(m, it, p, notes);
  if (p.kind === 'free') return putItem(m, onFloor(m, it, p.pose));
  const { mount: _old, laid: _laid, ...free } = it;
  const type = itemTypeOf(m, it.typeId);
  // Trouba si skříňku přestaví, myčka z ní udělá místo v lince (navrh-linka-spotrebice 3).
  const adapt = p.rebuild ?? !p.path;
  const ready = adapt ? arranged(m, type, p, notes, o.except) : null;
  const at = ready?.model ?? m;
  const h = resolveHost(at, type, ready ? { ...p, path: ready.path } : p, o.at, notes, o.except);
  return h ? putInHost(at, free, h, ctx, adapt) : putItem(at, free);
}
