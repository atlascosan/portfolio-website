/**
 * A small promise-based wrapper around Stockfish running in a Web Worker.
 *
 * The engine speaks UCI, a line-based text protocol. Commands are queued so
 * that only one conversation with the engine happens at a time, and each one
 * resolves when the engine prints the line that ends it.
 */

export const ENGINE_URL = '/engines/stockfish/stockfish-19-lite-single.js';

export type Candidate = { move: string; score: number; mate: boolean };
export type SearchResult = { best: string; candidates: Candidate[] };

export class Engine {
  private readonly worker: Worker;
  private queue: Promise<unknown> = Promise.resolve();
  private listener: ((line: string) => void) | null = null;
  private failure: ((error: Error) => void) | null = null;
  readonly ready: Promise<void>;

  constructor(url = ENGINE_URL) {
    this.worker = new Worker(url);
    this.worker.onmessage = event => this.listener?.(String(event.data));
    this.worker.onerror = () => this.failure?.(new Error('The chess engine failed to load.'));
    this.ready = this.run('uci', line => line === 'uciok').then(() => this.sync());
  }

  /** Send a command and collect output until `done` sees the closing line. */
  private run(command: string, done: (line: string) => boolean, timeoutMs = 30_000): Promise<string[]> {
    const task = this.queue.then(() => new Promise<string[]>((resolve, reject) => {
      const lines: string[] = [];
      const timer = window.setTimeout(() => finish(new Error(`Engine timed out on "${command}"`)), timeoutMs);
      const finish = (error?: Error) => {
        window.clearTimeout(timer);
        this.listener = null;
        this.failure = null;
        if (error) reject(error);
        else resolve(lines);
      };
      this.listener = line => {
        lines.push(line);
        if (done(line)) finish();
      };
      this.failure = error => finish(error);
      this.worker.postMessage(command);
    }));
    // Keep the queue alive even if this command fails.
    this.queue = task.catch(() => undefined);
    return task;
  }

  private post(command: string) {
    void this.queue.then(() => this.worker.postMessage(command));
  }

  private sync(): Promise<void> {
    return this.run('isready', line => line === 'readyok').then(() => undefined);
  }

  async configure(options: Record<string, string | number | boolean>): Promise<void> {
    for (const [name, value] of Object.entries(options)) this.post(`setoption name ${name} value ${value}`);
    await this.sync();
  }

  async newGame(): Promise<void> {
    this.post('ucinewgame');
    await this.sync();
  }

  /** Search a position. `go` is the UCI search limit, e.g. "movetime 500" or "depth 6". */
  async search(fen: string, go: string): Promise<SearchResult> {
    this.post(`position fen ${fen}`);
    const lines = await this.run(`go ${go}`, line => line.startsWith('bestmove'));
    const latest = new Map<number, Candidate>();
    for (const line of lines) {
      const info = /\bmultipv (\d+)\b.*\bscore (cp|mate) (-?\d+)\b.*\bpv (\S+)/.exec(line)
        ?? /\bscore (cp|mate) (-?\d+)\b.*\bpv (\S+)/.exec(line);
      if (!info) continue;
      const [rank, kind, value, move] = info.length === 5 ? [Number(info[1]), info[2], info[3], info[4]] : [1, info[1], info[2], info[3]];
      latest.set(rank, { move, score: Number(value), mate: kind === 'mate' });
    }
    const best = /^bestmove (\S+)/.exec(lines[lines.length - 1])?.[1] ?? '';
    const candidates = [...latest.entries()].sort((a, b) => a[0] - b[0]).map(([, candidate]) => candidate);
    return { best, candidates };
  }

  dispose() {
    this.listener = null;
    this.failure = null;
    this.worker.terminate();
  }
}

/**
 * Choose the move a casual player would make: usually a decent one, sometimes
 * a lesser idea, occasionally something random. `legal` is the list of all
 * legal moves in UCI form, used for the random choice.
 */
export function chooseCasualMove(result: SearchResult, legal: string[], options: { bestChance: number; randomChance: number }, random = Math.random): string {
  if (legal.length && random() < options.randomChance) return legal[Math.floor(random() * legal.length) % legal.length];
  const pool = result.candidates.map(candidate => candidate.move).filter(move => legal.includes(move));
  if (!pool.length) return result.best;
  if (pool.length === 1 || random() < options.bestChance) return pool[0];
  return pool[1 + Math.floor(random() * (pool.length - 1)) % (pool.length - 1)];
}
