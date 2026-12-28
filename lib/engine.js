import { fromEngine } from "./score.js";

const ENGINE_URL = new URL("../vendor/stockfish/stockfish-19-lite-single.js", import.meta.url);
const INFO_PATTERN = /^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+)( lowerbound| upperbound)? .*? pv (.+)$/;
const MAX_POOL_SIZE = 6;
const RESERVED_CORES = 2;
const POOL_HASH_MB = 32;

export class Engine {
  #worker = new Worker(ENGINE_URL);
  #onLine = () => {};
  #idle = Promise.resolve();
  #requestId = 0;
  #reportCrash;
  #crashed = new Promise((_, reject) => {
    this.#reportCrash = reject;
  });

  constructor({ hashMb = POOL_HASH_MB } = {}) {
    this.#crashed.catch(() => {});
    this.#worker.onmessage = ({ data }) => this.#onLine(String(data));
    this.#worker.onerror = (event) => this.#reportCrash(new Error(`Stockfish: ${event.message}`));
    this.#idle = this.#handshake(hashMb);
    this.#idle.catch(() => {});
  }

  #send(command) {
    this.#worker.postMessage(command);
  }

  #waitFor(prefix, onLine = () => {}) {
    const reached = new Promise((resolve) => {
      this.#onLine = (line) => {
        if (line.startsWith(prefix)) resolve(line);
        else onLine(line);
      };
    });
    return Promise.race([reached, this.#crashed]);
  }

  async #handshake(hashMb) {
    const identified = this.#waitFor("uciok");
    this.#send("uci");
    await identified;
    this.#send(`setoption name Hash value ${hashMb}`);
    const ready = this.#waitFor("readyok");
    this.#send("isready");
    await ready;
  }

  search({ startFen, moves = [], turn, limit, multiPv, onUpdate }) {
    const requestId = ++this.#requestId;
    const previous = this.#idle;
    this.#send("stop");

    const run = async () => {
      await previous;
      if (requestId !== this.#requestId) return null;

      const result = { depth: 0, lines: [] };
      const finished = this.#waitFor("bestmove", (line) => {
        const match = line.match(INFO_PATTERN);
        if (!match || match[5]) return;
        const [, depth, rank, type, value, , pv] = match;
        result.depth = Number(depth);
        result.lines[Number(rank) - 1] = {
          score: fromEngine(type, Number(value), turn),
          pv: pv.split(" "),
        };
        if (requestId === this.#requestId) onUpdate?.(result);
      });
      this.#send(`setoption name MultiPV value ${multiPv}`);
      this.#send(`position ${startFen ? `fen ${startFen}` : "startpos"}${moves.length ? ` moves ${moves.join(" ")}` : ""}`);
      this.#send(`go ${limit}`);
      await finished;
      return result;
    };

    const search = run();
    this.#idle = search.catch(() => {});
    return search;
  }

  cancel() {
    this.#requestId += 1;
    this.#send("stop");
  }

  dispose() {
    this.#worker.terminate();
  }
}

export async function runOnPool(jobs, { onResult, signal }) {
  const cores = navigator.hardwareConcurrency ?? RESERVED_CORES + 1;
  const size = Math.min(MAX_POOL_SIZE, jobs.length, Math.max(1, cores - RESERVED_CORES));
  const engines = Array.from({ length: size }, () => new Engine());
  const dispose = () => engines.forEach((engine) => engine.dispose());
  const aborted = new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });

  let next = 0;
  const work = async (engine) => {
    while (next < jobs.length) {
      const { index, request } = jobs[next++];
      onResult(index, await engine.search(request));
    }
  };

  try {
    signal.throwIfAborted();
    await Promise.race([Promise.all(engines.map(work)), aborted]);
  } finally {
    dispose();
  }
}
