// Uložené odpovědi služeb pro testy: skutečné služby se v testech nikdy nevolají.
import type { DownloadRequest, Platform } from '../../../persistence/platform.ts';
import { fromBase64 } from '../../base64.ts';
import text from './odpovedi.json?raw';

type Packed = readonly (string | number)[];
const saved = JSON.parse(text) as {
  vysky: Packed;
  mimoCr: Packed;
  snimek: Packed;
  hledani: unknown;
  parcely: unknown;
  parcelyStavebni: unknown;
  mistaStavebni: unknown;
  body: [number, number, number][];
};

function unpack(parts: Packed): Uint8Array {
  const bytes = parts.map((p) => (typeof p === 'number' ? new Uint8Array(p) : (fromBase64(p) as Uint8Array)));
  const out = new Uint8Array(bytes.reduce((n, b) => n + b.length, 0));
  let at = 0;
  for (const b of bytes) {
    out.set(b, at);
    at += b.length;
  }
  return out;
}

/** Text jako UTF-8. */
export const asBytes = (v: unknown): Uint8Array =>
  Uint8Array.from(
    [...encodeURIComponent(JSON.stringify(v)).matchAll(/%(..)|(.)/g)].map((m) =>
      m[1] ? parseInt(m[1], 16) : (m[2] as string).charCodeAt(0),
    ),
  );

export const REPLIES = {
  /** 21 × 21 bodů po 2 m kolem CENTER. */
  heights: unpack(saved.vysky),
  outside: unpack(saved.mimoCr),
  photo: unpack(saved.snimek),
  places: asBytes(saved.hledani),
  parcels: asBytes(saved.parcely),
  /** Libhošť: stavební a pozemkové parcely vedle sebe. */
  buildingParcels: asBytes(saved.parcelyStavebni),
  /** Libhošť: místa čísel týchž parcel. */
  buildingPoints: asBytes(saved.mistaStavebni),
  /** Výšky, které služba vrátila pro jednotlivé body. */
  points: saved.body,
};
export const CENTER = [-741662, -1044012] as const;

/** Síť, která odpovídá podle adresy a pamatuje si dotazy; `fail` = kolikrát po sobě selže. */
export function fakeNet(fail = 0, name = 'TimeoutError') {
  const asked: DownloadRequest[] = [];
  const net: Required<Pick<Platform, 'download'>> = {
    download(req) {
      asked.push(req);
      if (asked.length <= fail) return Promise.reject(Object.assign(new Error('x'), { name }));
      const hit = [
        ['findAddressCandidates', REPLIES.places],
        ['MapServer/5/query', REPLIES.parcels],
        ['MapServer/0/query', REPLIES.buildingPoints],
        ['dmr5g', REPLIES.heights],
        ['ORTOFOTO', REPLIES.photo],
      ].find(([k]) => req.url.includes(k as string));
      return Promise.resolve(hit?.[1] as Uint8Array);
    },
  };
  return { net, asked };
}
