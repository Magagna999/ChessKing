// Wrapper UCI per Stockfish (WASM) eseguito in un Web Worker.
export class Engine {
  constructor(full = false) {
    // Stockfish 19 (WASM, thread singolo, rete NNUE integrata). Di serie: versione "lite" (~2 MB).
    // Per la versione "full" (più forte, ~99 MB) copia stockfish-19-single.js/.wasm in engine/ e passa full=true.
    this.full = !!full;
    this.w = new Worker(chrome.runtime.getURL(full ? 'engine/stockfish-19-single.js' : 'engine/stockfish-19-lite-single.js'));
    this.listeners = new Set();
    this.w.onmessage = (e) => this.listeners.forEach((l) => l(String(e.data)));
    this.ready = this._init();
  }
  send(c) { this.w.postMessage(c); }
  _wait(pred) {
    return new Promise((res) => {
      const l = (line) => { const r = pred(line); if (r !== undefined) { this.listeners.delete(l); res(r); } };
      this.listeners.add(l);
    });
  }
  async _init() {
    this.send('uci');
    await this._wait((l) => (l === 'uciok' ? true : undefined));
    this.send(`setoption name Hash value ${this.full ? 128 : 64}`);
    this.send('setoption name MultiPV value 3');
    this.send('isready');
    await this._wait((l) => (l === 'readyok' ? true : undefined));
  }
  // Ritorna [{cp, mate, pv:[uci..], depth}] ordinate per MultiPV; punteggio dal punto di vista di chi muove.
  async analyze(fen, movetime = 500) {
    await this.ready;
    const lines = {};
    const l = (line) => {
      if (!line.startsWith('info') || !line.includes(' pv ')) return;
      const g = (re) => { const m = line.match(re); return m ? m[1] : null; };
      const idx = +(g(/multipv (\d+)/) || 1);
      const cp = g(/score cp (-?\d+)/), mate = g(/score mate (-?\d+)/);
      lines[idx] = {
        cp: mate !== null ? (mate > 0 ? 1 : -1) * (10000 - Math.abs(+mate) * 10) : +cp,
        mate: mate !== null ? +mate : null,
        depth: +g(/depth (\d+)/),
        pv: line.split(' pv ')[1].trim().split(' ').filter((t) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(t)),
      };
    };
    this.listeners.add(l);
    this.send('position fen ' + fen);
    this.send('go movetime ' + movetime);
    await this._wait((x) => (x.startsWith('bestmove') ? true : undefined));
    this.listeners.delete(l);
    return Object.keys(lines).sort((a, b) => a - b).map((k) => lines[k]);
  }
  stop() { this.send('stop'); }
  destroy() { this.w.terminate(); }
}
