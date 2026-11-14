/**
 * Chess pieces with stable identities.
 *
 * chess.js describes the board square by square. To animate a piece sliding
 * from one square to another, the interface needs to know that the knight on
 * f3 is the same knight that stood on g1. These helpers keep that identity
 * across moves, including captures, castling, en passant and promotion.
 */

export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Token = { id: number; square: string; color: Color; type: PieceType };
export type BoardCell = { square: string; type: PieceType; color: Color } | null;

/** The move fields chess.js reports that matter for placing pieces. */
export type MoveFacts = { from: string; to: string; flags: string; promotion?: string; color: Color };

export function tokensFromBoard(board: BoardCell[][]): Token[] {
  const tokens: Token[] = [];
  let id = 0;
  for (const row of board) for (const cell of row) if (cell) tokens.push({ id: id++, square: cell.square, color: cell.color, type: cell.type });
  return tokens;
}

export function applyMove(tokens: Token[], move: MoveFacts): Token[] {
  // A capture removes whatever stands on the destination; en passant takes the
  // pawn that sits beside the destination, on the mover's starting rank.
  const captured = move.flags.includes('e') ? `${move.to[0]}${move.from[1]}` : move.to;
  const next = tokens.filter(token => token.square !== captured || token.square === move.from);
  return next.map(token => {
    if (token.square === move.from) {
      return { ...token, square: move.to, type: (move.promotion as PieceType | undefined) ?? token.type };
    }
    const rank = move.color === 'w' ? '1' : '8';
    if (move.flags.includes('k') && token.square === `h${rank}`) return { ...token, square: `f${rank}` };
    if (move.flags.includes('q') && token.square === `a${rank}`) return { ...token, square: `d${rank}` };
    return token;
  });
}

/** Square name to board coordinates, with White at the bottom unless flipped. */
export function squareToXY(square: string, flipped: boolean): { col: number; row: number } {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  return flipped ? { col: 7 - file, row: rank } : { col: file, row: 7 - rank };
}

export function xyToSquare(col: number, row: number, flipped: boolean): string {
  const file = flipped ? 7 - col : col;
  const rank = flipped ? row : 7 - row;
  return `${String.fromCharCode(97 + file)}${rank + 1}`;
}

/** Parse a UCI move such as "e7e8q". */
export function parseUci(uci: string): { from: string; to: string; promotion?: string } | null {
  const match = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(uci);
  return match ? { from: match[1], to: match[2], promotion: match[3] } : null;
}

export const PIECE_NAMES: Record<PieceType, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
