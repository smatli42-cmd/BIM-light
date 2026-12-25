// Falešná síť a prázdný projekt pro testy oken situace; skutečné služby se nevolají.
import type { DownloadRequest, View } from '@bim-light/core';
import { windowSite } from '../../session/section-windows.ts';
import { Session } from '../../session/session.ts';
import { answer } from '../terrain/fake-cuzk.ts';
import type { BackdropAdder } from './add.ts';
import { newSite } from './open.ts';

/** Služba neodpověděla do limitu. */
export const dead = () => Promise.reject(Object.assign(new Error('x'), { name: 'TimeoutError' }));

export function network(over: (url: string) => Promise<Uint8Array> | undefined = () => undefined) {
  const asked: DownloadRequest[] = [];
  return {
    asked,
    net: {
      download: (r: DownloadRequest) => {
        asked.push(r);
        return over(r.url) ?? Promise.resolve(answer(r.url));
      },
    },
  };
}

/** Prázdný projekt s polohou a otevřenou situací. */
export function empty() {
  const s = new Session();
  s.run('project.setGeoreference', {
    ...s.model.project.georef,
    sjtskY: 741_485,
    sjtskX: 1_044_032,
    elevationBpv: 244.05,
  });
  newSite(s);
  return { s, view: () => windowSite(s, s.active) as View };
}

/** Okno Přidat jen s podklady etapy S1: bez polohopisu a sítí technické mapy, které C.3 zaškrtne také. */
export function withoutNetworks(a: BackdropAdder): BackdropAdder {
  a.setWant('survey', false);
  a.setWant('networks', false);
  return a;
}
