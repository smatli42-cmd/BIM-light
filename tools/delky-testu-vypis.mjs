// Nejdelší soubory testů jako poznámka běhu CI: podklad pro tools/delky-testu.json (docs/postup-ci-prepinace.md 4).
import { odKorene } from './rozdeleni-testu.mjs';

const KOLIK = 40;

export default class VypisDelek {
  onInit(vitest) {
    this.root = vitest.config.root;
    this.shard = vitest.config.shard;
  }

  onTestRunEnd(modules) {
    const rows = modules
      .map((m) => ({ file: odKorene(m.moduleId, this.root), s: m.diagnostic().duration / 1000 }))
      .sort((a, b) => b.s - a.s);
    const sum = rows.reduce((n, r) => n + r.s, 0);
    const list = rows.slice(0, KOLIK).map((r) => `${Math.round(r.s)} ${r.file}`);
    const head = `část ${this.shard?.index ?? 1}: ${rows.length} souborů, součet ${Math.round(sum)} s`;
    console.log(`::notice title=Délky testů::${[head, ...list].join('%0A')}`);
  }
}
