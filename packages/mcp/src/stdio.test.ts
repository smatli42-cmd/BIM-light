// Skutečné spojení klienta MCP se serverem přes stdio (jako Claude Code): spuštění spouštěče, seznam nástrojů
// a jedno volání. Bez sítě.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { connect, createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { WebSocket } from 'ws';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const P = 'navrh-schodiste-2 / K0 (most k AI)';
const BIN = fileURLToPath(new URL('../bin/bim-light-mcp.mjs', import.meta.url));

/** Poslouchá někdo na portu 127.0.0.1? */
const listening = (port: number) =>
  new Promise<boolean>((resolve) => {
    const s = connect(port, '127.0.0.1');
    s.once('connect', () => resolve(!!s.destroy()));
    s.once('error', () => resolve(false));
  });

/** Volný port od systému: pevné číslo mohl držet jiný proces (třeba druhý běh testů) a test spadl (MV1209-7). */
const freePort = () =>
  new Promise<number>((resolve) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address() as AddressInfo;
      s.close(() => resolve(port));
    });
  });

describe(`${P}: server přes stdio`, () => {
  it('STAV-ai / kontrola mostu 2026-12-23: konec Claude Code ukončí most i s připojenou stránkou, port se uvolní', async () => {
    const port = await freePort();
    const env = { ...process.env, BIM_LIGHT_LIVE_PORTS: String(port), CLAUDE_PROJECT_DIR: '/data/pult' };
    const p = spawn(process.execPath, [BIN], { stdio: ['pipe', 'pipe', 'ignore'], env });
    const exit = new Promise<number | null>((resolve) => p.once('exit', resolve));
    const reply = (id: number, method: string, params: object) =>
      new Promise<string>((resolve) => {
        const on = (d: Buffer) => {
          if (!d.toString().includes(`"id":${id}`)) return;
          p.stdout.off('data', on);
          resolve(d.toString());
        };
        p.stdout.on('data', on);
        p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
      });
    try {
      const clientInfo = { name: 'test', version: '0' };
      await reply(1, 'initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo });
      const list = await reply(2, 'tools/call', { name: 'app_list', arguments: {} });
      expect(list).toMatch(/folder\\":\\"pult/);
      const ws = new WebSocket(`ws://127.0.0.1:${port}`, { origin: 'http://localhost:5173' });
      const closed = new Promise<number>((resolve) => ws.once('close', resolve));
      const hello = { type: 'hello', protocol: 1, appVersion: 't', schemaVersion: 1, projectName: 'Dům' };
      ws.once('open', () => ws.send(JSON.stringify({ ...hello, url: 'x', busy: false })));
      await new Promise((resolve) => ws.once('message', resolve));
      p.stdin.end();
      expect(await exit).toBe(0);
      expect(await closed).toBe(1001);
      expect(await listening(port)).toBe(false);
    } finally {
      p.kill();
    }
  }, 120_000);

  it('STAV-ai / kontrola mostu 2026-12-23: konec Claude Code neutne rozdělaná volání – odpověď ještě přijde', async () => {
    const port = await freePort();
    const env = { ...process.env, BIM_LIGHT_LIVE_PORTS: String(port) };
    const p = spawn(process.execPath, [BIN], { stdio: ['pipe', 'pipe', 'ignore'], env });
    let out = '';
    p.stdout.on('data', (d: Buffer) => (out += d.toString()));
    const exit = new Promise<number | null>((resolve) => p.once('exit', resolve));
    const line = (id: number, method: string, params: object) =>
      `${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`;
    const clientInfo = { name: 'test', version: '0' };
    const init = line(1, 'initialize', {
      protocolVersion: '2025-11-25',
      capabilities: {},
      clientInfo,
    });
    const calls = ['app_list', 'template_list'].map((name, i) =>
      line(i + 2, 'tools/call', { name, arguments: {} }),
    );
    try {
      p.stdin.end(init + calls.join(''));
      expect(await exit).toBe(0);
      expect(out).toMatch(/"id":2/);
      expect(out).toMatch(/"id":3/);
    } finally {
      p.kill();
    }
  }, 120_000);

  it('STAV-ai / připojení samo: BIM_LIGHT_LIVE_STAY=1 otevře port hned po startu a s koncem mostu ho pustí', async () => {
    const port = await freePort();
    const env = { ...process.env, BIM_LIGHT_LIVE_PORTS: String(port), BIM_LIGHT_LIVE_STAY: '1' };
    const p = spawn(process.execPath, [BIN], { stdio: ['pipe', 'pipe', 'ignore'], env });
    const exit = new Promise<number | null>((resolve) => p.once('exit', resolve));
    try {
      await expect.poll(() => listening(port), { timeout: 45_000 }).toBe(true);
      p.stdin.end();
      expect(await exit).toBe(0);
      expect(await listening(port)).toBe(false);
    } finally {
      p.kill();
    }
  }, 60_000);

  it(`${P}: klient MCP se připojí, vidí nástroje a pokyny, založí projekt z ukázky`, async () => {
    const port = await freePort();
    const dir = mkdtempSync(join(tmpdir(), 'bim-stdio-'));
    const client = new Client({ name: 'test', version: '0.0.0' });
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [BIN],
        stderr: 'ignore',
        // Most naživo na testovacím portu (neobsadí porty mostu uživatele).
        env: { ...(process.env as Record<string, string>), BIM_LIGHT_LIVE_PORTS: String(port) },
      }),
    );
    try {
      expect(client.getInstructions()).toMatch(/command_find/);
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name)).toContain('stair_create');
      const path = join(dir, 'hala.bim').replace(/\\/g, '/');
      const r = await client.callTool({
        name: 'project_open',
        arguments: { path, create: true, sample: 'schodiste-ai-hala' },
      });
      expect(r.isError).toBeFalsy();
      const text = (r.content as { type: string; text: string }[])[0]?.text ?? '';
      expect(JSON.parse(text)).toMatchObject({
        created: true,
        summary: { name: 'Schodiště K0 – prázdná hala pro zkoušku s AI (Claude Code přes MCP)' },
      });
      // navrh-most-nazivo / port na požádání: práce se souborem port mostu naživo neotevře, app_list ano.
      expect(await listening(port)).toBe(false);
      const list = await client.callTool({ name: 'app_list', arguments: {} });
      expect((list.content as { text: string }[])[0]?.text).toMatch(new RegExp(`"port":${port}`));
      expect(await listening(port)).toBe(true);
    } finally {
      await client.close();
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
