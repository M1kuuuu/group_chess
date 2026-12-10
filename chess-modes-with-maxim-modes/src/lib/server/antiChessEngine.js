// src/lib/server/antiChessEngine.js
// Движок анти-шахмат (порт логики из chesses maxim)

const PROMO = ['q', 'n', 'r', 'b', 'k'];
const NDELTA = [17, 15, 10, 6, -6, -10, -15, -17];
const KDELTA = [1, -1, 8, -8, 9, 7, -9, -7];
const BDIR = [9, 7, -9, -7];
const RDIR = [1, -1, 8, -8];

const fileOf = (s) => s & 7;
const rankOf = (s) => s >> 3;
const onBoardStep = (from, to) => to >= 0 && to < 64 && Math.abs(fileOf(from) - fileOf(to)) <= 2;

function startBoard() {
  const b = Array(64).fill(null);
  const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let f = 0; f < 8; f++) {
    b[f] = { t: back[f], c: 'w' };
    b[8 + f] = { t: 'p', c: 'w' };
    b[48 + f] = { t: 'p', c: 'b' };
    b[56 + f] = { t: back[f], c: 'b' };
  }
  return b;
}

function cloneBoard(board) {
  return board.map((p) => (p ? { t: p.t, c: p.c } : null));
}

function cloneState(state) {
  return {
    board: cloneBoard(state.board),
    turn: state.turn,
    ep: state.ep,
    half: state.half,
    full: state.full
  };
}

function isAttacked(state, sq, byColor) {
  const board = state.board;
  for (const d of NDELTA) {
    const from = sq - d;
    if (onBoardStep(from, sq)) {
      const p = board[from];
      if (p && p.c === byColor && p.t === 'n') return true;
    }
  }
  for (const d of KDELTA) {
    const from = sq - d;
    if (onBoardStep(from, sq) && Math.abs(fileOf(from) - fileOf(sq)) <= 1) {
      const p = board[from];
      if (p && p.c === byColor && p.t === 'k') return true;
    }
  }
  const dirs = [...BDIR, ...RDIR];
  for (const d of dirs) {
    let from = sq - d;
    while (from >= 0 && from < 64 && Math.abs(fileOf(from + d) - fileOf(from)) <= 1) {
      const p = board[from];
      if (p) {
        if (p.c === byColor) {
          const isDiag = BDIR.includes(d);
          if (isDiag && (p.t === 'b' || p.t === 'q')) return true;
          if (!isDiag && (p.t === 'r' || p.t === 'q')) return true;
        }
        break;
      }
      from -= d;
    }
  }
  const pawnDir = byColor === 'w' ? -8 : 8;
  for (const df of [-1, 1]) {
    const from = sq - pawnDir + df;
    if (from >= 0 && from < 64 && Math.abs(fileOf(from) - fileOf(sq - pawnDir)) === 1) {
      const p = board[from];
      if (p && p.c === byColor && p.t === 'p') return true;
    }
  }
  return false;
}

function addMove(list, from, to, piece, target, extra = {}) {
  list.push({ from, to, capture: !!target, promo: null, ...extra });
}

function generatePseudo(state) {
  const list = [];
  const { board, turn, ep } = state;
  for (let from = 0; from < 64; from++) {
    const piece = board[from];
    if (!piece || piece.c !== turn) continue;

    if (piece.t === 'n') {
      for (const d of NDELTA) {
        const to = from + d;
        if (!onBoardStep(from, to)) continue;
        const t = board[to];
        if (!t || t.c !== turn) addMove(list, from, to, piece, t);
      }
    } else if (piece.t === 'k') {
      for (const d of KDELTA) {
        const to = from + d;
        if (!onBoardStep(from, to) || Math.abs(fileOf(from) - fileOf(to)) > 1) continue;
        const t = board[to];
        if (!t || t.c !== turn) addMove(list, from, to, piece, t);
      }
    } else if (piece.t === 'b' || piece.t === 'r' || piece.t === 'q') {
      const dirs = piece.t === 'b' ? BDIR : piece.t === 'r' ? RDIR : [...BDIR, ...RDIR];
      for (const d of dirs) {
        let to = from + d;
        while (to >= 0 && to < 64 && Math.abs(fileOf(to - d) - fileOf(to)) <= 1) {
          const t = board[to];
          if (t) {
            if (t.c !== turn) addMove(list, from, to, piece, t);
            break;
          }
          addMove(list, from, to, piece, null);
          to += d;
        }
      }
    } else if (piece.t === 'p') {
      const dir = turn === 'w' ? 8 : -8;
      const startRank = turn === 'w' ? 1 : 6;
      const promoRank = turn === 'w' ? 7 : 0;
      let to = from + dir;
      if (to >= 0 && to < 64 && !board[to]) {
        if (rankOf(to) === promoRank) {
          for (const pr of PROMO) addMove(list, from, to, piece, null, { promo: pr });
        } else {
          addMove(list, from, to, piece, null);
          if (rankOf(from) === startRank) {
            const to2 = from + dir * 2;
            if (!board[to2]) addMove(list, from, to2, piece, null);
          }
        }
      }
      for (const df of [-1, 1]) {
        to = from + dir + df;
        if (to < 0 || to >= 64 || Math.abs(fileOf(from) - fileOf(to)) !== 1) continue;
        const t = board[to];
        if (t && t.c !== turn) {
          if (rankOf(to) === promoRank) {
            for (const pr of PROMO) addMove(list, from, to, piece, t, { promo: pr });
          } else {
            addMove(list, from, to, piece, t);
          }
        } else if (ep !== null && to === ep) {
          addMove(list, from, to, piece, { t: 'p', c: turn === 'w' ? 'b' : 'w' }, { epCapture: true });
        }
      }
    }
  }
  return list;
}

function legalMoves(state) {
  // Взятие НЕ обязательно (как просил пользователь)
  return generatePseudo(state);
}

function applyMove(state, move) {
  const s = cloneState(state);
  const piece = s.board[move.from];
  s.board[move.from] = null;

  if (move.epCapture) {
    const captSq = move.to + (piece.c === 'w' ? -8 : 8);
    s.board[captSq] = null;
  }

  const placed = move.promo ? { t: move.promo, c: piece.c } : { t: piece.t, c: piece.c };
  s.board[move.to] = placed;

  s.ep = null;
  if (piece.t === 'p' && Math.abs(move.to - move.from) === 16) {
    s.ep = (move.from + move.to) >> 1;
  }
  s.half = piece.t === 'p' || move.capture ? 0 : s.half + 1;
  if (s.turn === 'b') s.full += 1;
  s.turn = s.turn === 'w' ? 'b' : 'w';
  return s;
}

function countPieces(board, color) {
  return board.filter((p) => p && p.c === color).length;
}

function outcome(state) {
  if (countPieces(state.board, 'w') === 0) return { winner: 'w', reason: 'все фигуры потеряны' };
  if (countPieces(state.board, 'b') === 0) return { winner: 'b', reason: 'все фигуры потеряны' };
  if (legalMoves(state).length === 0) {
    return { winner: state.turn, reason: 'пат' };
  }
  if (state.half >= 100) return { winner: null, reason: 'правило 50 ходов' };
  return null;
}

function boardTo2D(board) {
  const res = [];
  for (let r = 7; r >= 0; r--) {
    const row = [];
    for (let f = 0; f < 8; f++) {
      const p = board[r * 8 + f];
      row.push(p ? { type: p.t, color: p.c } : null);
    }
    res.push(row);
  }
  return res;
}

function sqToIndex(sq) {
  const f = sq.charCodeAt(0) - 97;
  const r = parseInt(sq[1], 10) - 1;
  return r * 8 + f;
}

function indexToSq(idx) {
  return 'abcdefgh'[fileOf(idx)] + (rankOf(idx) + 1);
}

export function createAntiGame() {
  return {
    board: startBoard(),
    turn: 'w',
    ep: null,
    half: 0,
    full: 1
  };
}

export function makeAntiMove(state, fromSq, toSq, promotion = null) {
  const from = sqToIndex(fromSq);
  const to = sqToIndex(toSq);
  const moves = legalMoves(state).filter((m) => m.from === from && m.to === to);
  if (!moves.length) return null;

  let move = moves[0];
  if (promotion) {
    const withPromo = moves.find((m) => m.promo === promotion);
    if (withPromo) move = withPromo;
  } else if (moves.some((m) => m.promo)) {
    const q = moves.find((m) => m.promo === 'q');
    if (q) move = q;
  }

  const next = applyMove(state, move);
  const out = outcome(next);
  return {
    state: next,
    board: boardTo2D(next.board),
    turn: next.turn === 'w' ? 'white' : 'black',
    status: out
      ? {
          gameOver: true,
          winner: out.winner === 'w' ? 'Белые' : out.winner === 'b' ? 'Черные' : 'Ничья',
          reason: out.reason
        }
      : { gameOver: false },
    move
  };
}

export function getBoard2D(state) {
  return boardTo2D(state.board);
}
