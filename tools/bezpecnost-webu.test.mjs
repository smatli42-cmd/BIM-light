// Cizí soubor nesmí na stránce nic spustit ani nic odeslat (bezpečnost 2026-12-30): obrázky z textu jdou do stránky
// jen jednou branou, sestavená stránka má zákaz cizích skriptů a adres a seznam adres je úplný.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALLOWED_SERVICES } from '../packages/core/src/terrain/cuzk/urls.ts';
import { CONNECT, CSP } from '../apps/web/csp.ts';

const SRC = 'apps/web/src';
const sources = readdirSync(SRC, { recursive: true })
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
  .map((f) => [f, readFileSync(`${SRC}/${f}`, 'utf8')]);
const B = 'bezpečnost 2026-12-30';

describe(`${B}: web`, () => {
  it(`${B}: text jde do stránky jako HTML jen přes svgHtml`, () => {
    const bad = sources.flatMap(([f, text]) => [
      ...(text.match(/dangerouslySetInnerHTML=(?!\{svgHtml\()/g) ?? []).map(() => f),
      ...(/\.(inner|outer)HTML\s*\+?=|insertAdjacentHTML|document\.write\(|\bnew Function\(|\beval\(/.test(
        text,
      )
        ? [f]
        : []),
    ]);
    expect(bad).toEqual([]);
    expect(sources.filter(([, t]) => t.includes('dangerouslySetInnerHTML')).length).toBeGreaterThan(10);
  });

  it(`${B}: stránka nesmí spustit vložený skript ani cizí adresu`, () => {
    const rule = (name) => CSP.split('; ').find((r) => r.startsWith(`${name} `)) ?? '';
    expect(rule('script-src')).toBe("script-src 'self' 'wasm-unsafe-eval'");
    expect(rule('default-src')).toBe("default-src 'self'");
    for (const r of ['object-src', 'frame-src', 'base-uri', 'form-action'])
      expect(rule(r)).toBe(`${r} 'none'`);
    expect(rule('img-src')).not.toMatch(/https?:|\*/);
  });

  it(`${B}: povolené adresy = služby v jádře, Claude a most na tomto počítači`, () => {
    const services = new Set(ALLOWED_SERVICES.map((u) => new URL(u).origin));
    const local = ['http://127.0.0.1:*', 'ws://127.0.0.1:*'];
    expect([...CONNECT].sort()).toEqual([...services, 'https://api.anthropic.com', ...local].sort());
  });
});
