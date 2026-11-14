/**
 * The three versions of Atlas you can play, and what each one says.
 *
 * Strength is approximate. Stockfish's own Elo limiter starts at about 1320,
 * so the 12-year-old is made weaker by hand: he searches shallowly and often
 * plays his second, third or fourth idea instead of his best one.
 */

export type PersonaId = 'atlas12' | 'atlas15' | 'atlas22';

export type Play =
  /** Shallow search with several candidates; pick a worse one on purpose some of the time. */
  | { kind: 'casual'; depth: number; candidates: number; bestChance: number; randomChance: number }
  /** Stockfish's built-in strength limiter. */
  | { kind: 'limited'; elo: number; movetime: number };

export type Reaction = 'start' | 'check' | 'inCheck' | 'capture' | 'win' | 'loss' | 'draw';

export type Persona = {
  id: PersonaId;
  name: string;
  age: number;
  elo: number;
  blurb: string;
  play: Play;
  /** Least time spent "thinking", so replies never feel instant. */
  thinkMs: [number, number];
  lines: Record<Reaction, string[]>;
};

export const PERSONAS: Persona[] = [
  {
    id: 'atlas12',
    name: 'Atlas, age 12',
    age: 12,
    elo: 1000,
    blurb: 'Just learned the four-move checkmate and tries it every single game.',
    play: { kind: 'casual', depth: 5, candidates: 5, bestChance: 0.42, randomChance: 0.1 },
    thinkMs: [500, 1300],
    lines: {
      start: ['ok ok im ready. my dad says i play like a grandmaster', 'lets gooo!! i know a secret trick', 'u better be ready'],
      check: ['CHECK!!!', 'check haha', 'ur king is in BIG trouble'],
      inCheck: ['wait what', 'uh oh', 'no no no no'],
      capture: ['yoink', 'thanks for the free piece', 'mine now'],
      win: ['I WON!! gg!!', 'gg ez... sorry. gg!!', 'told u i was good'],
      loss: ['rematch?? that one didnt count', 'i wasnt even trying', 'ok ur good. rematch'],
      draw: ['a draw?? is that even allowed', 'nobody wins?? boring'],
    },
  },
  {
    id: 'atlas15',
    name: 'Atlas, age 15',
    age: 15,
    elo: 1500,
    blurb: 'Plays every day after school. Knows two openings, one of them well.',
    play: { kind: 'limited', elo: 1500, movetime: 450 },
    thinkMs: [700, 1600],
    lines: {
      start: ['gl hf :)', 'ok lets see what u got', 'one game then homework. maybe two'],
      check: ['check lol', 'check :D', 'run king run xD'],
      inCheck: ['hmm', 'ok didnt see that', 'nice one'],
      capture: ['nice try xD', 'ty', 'free real estate'],
      win: ['gg wp :D', 'gg! u almost had me', 'ggs, rematch?'],
      loss: ['ok ok ur actually good', 'gg wp. rematch?', 'i blundered so hard lol. gg'],
      draw: ['draw?? ok fair', 'gg, even game'],
    },
  },
  {
    id: 'atlas22',
    name: 'Atlas, age 22',
    age: 22,
    elo: 2000,
    blurb: 'Studies endgames between backend deploys. Will not fall for the four-move checkmate.',
    play: { kind: 'limited', elo: 2000, movetime: 800 },
    thinkMs: [900, 2000],
    lines: {
      start: ['Good luck, have fun.', 'Your move whenever you are ready.', 'Let us see how this goes.'],
      check: ['Check.', 'Check — careful now.'],
      inCheck: ['Interesting.', 'Fair enough.', 'Good move.'],
      capture: ['Thank you.', 'I will take that.'],
      win: ['Good game. Rematch with the other colour?', 'Well played anyway — that was close for a while.'],
      loss: ['Well played. You earned that one.', 'Nicely done. I did not see that coming.'],
      draw: ['A draw. Fair result.', 'Balanced to the end. Good game.'],
    },
  },
];

export function personaById(id: PersonaId): Persona {
  return PERSONAS.find(persona => persona.id === id) ?? PERSONAS[1];
}

export function pickLine(persona: Persona, reaction: Reaction, random = Math.random): string {
  const lines = persona.lines[reaction];
  return lines[Math.floor(random() * lines.length) % lines.length];
}
