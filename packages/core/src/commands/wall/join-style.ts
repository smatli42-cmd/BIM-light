// Příkaz volby napojení konce stěny (hlášení uživatele 2026-11-29): Automaticky, Pokos, Na tupo, Průběžně,
// Bez napojení. Uloží se do vztahu napojení (základ 24); geometrii spočítá junction/ (corner-style.ts).
import type { PathEnd } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { END_JOIN_STYLES, endJoinInfo, withStyle, type EndJoinStyle } from '../../junction/join-style.ts';
import { putRelations } from '../../model/update.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { END_SCHEMA } from './shared.ts';

export const wallSetJoinStyle = defineCommand<{ wallId: Id; end: PathEnd; style: EndJoinStyle }>({
  name: 'wall.setJoinStyle',
  label: 'Napojení konce stěny',
  description:
    'Nastaví napojení konce stěny: auto = automaticky podle priorit spojování, miter = pokos nosných vrstev, ' +
    'butt = na tupo (druhá stěna je průběžná), through = průběžně (tato stěna jde nosnou vrstvou na vnější ' +
    'líc nosné vrstvy druhé), none = bez napojení. Pokos / na tupo / průběžně jen v rohu L dvou stěn; ' +
    'ostatní vrstvy (zateplení, omítka) se vždy řídí prioritami spojování. Volby konce vrací wall.joinStyles.',
  group: 'Stěna',
  params: S.object(
    { wallId: S.id, end: END_SCHEMA, style: S.enumOf([...END_JOIN_STYLES], 'styl napojení') },
    ['wallId', 'end', 'style'],
  ),
  run(model, p) {
    wallOf(model, p.wallId);
    const info = endJoinInfo(model, p.wallId, p.end);
    if (info.connections.length === 0) fail('invalid', 'Konec stěny není napojený');
    if (!info.allowed.includes(p.style))
      fail('invalid', 'Pokos, na tupo a průběžně jen v rohu dvou stěn (L)');
    const rels = info.corner
      ? [withStyle(info.corner, p.wallId, p.style)]
      : info.connections.map((c) => withStyle(c, p.wallId, p.style));
    return { model: putRelations(model, rels) };
  },
});
