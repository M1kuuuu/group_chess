// src/lib/server/queensVsPawns.js
import { Server } from 'socket.io';

function createInitialBoard() {
  const board = Array(8).fill(null).map(() => Array(8).fill(null));
  board[7][3] = 'Q';
  board[7][4] = 'Q';
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 8; c++) board[r][c] = 'p';
  }
  return board;
}

function isValidMove(board, from, to, turn) {
  const [fr, fc] = from;
  const [tr, tc] = to;
  if (fr < 0 || fr > 7 || fc < 0 || fc > 7 || tr < 0 || tr > 7 || tc < 0 || tc > 7) return false;

  const piece = board[fr][fc];
  if (!piece) return false;
  if (turn === 'white' && piece !== 'Q') return false;
  if (turn === 'black' && piece !== 'p') return false;

  const target = board[tr][tc];
  if (turn === 'white' && target === 'Q') return false;
  if (turn === 'black' && target === 'p') return false;

  if (piece === 'Q') {
    const dr = Math.abs(tr - fr);
    const dc = Math.abs(tc - fc);
    if (dr !== dc && fr !== tr && fc !== tc) return false;

    const stepR = tr === fr ? 0 : (tr > fr ? 1 : -1);
    const stepC = tc === fc ? 0 : (tc > fc ? 1 : -1);
    
    let curR = fr + stepR;
    let curC = fc + stepC;
    
    while (curR !== tr || curC !== tc) {
      if (board[curR][curC] !== null) return false;
      curR += stepR;
      curC += stepC;
    }
    return true;
  }

  if (piece === 'p') {
    const dr = tr - fr;
    const dc = tc - fc;
    if (dc === 0 && dr === 1 && target === null) return true;
    if (Math.abs(dc) === 1 && dr === 1 && target === 'Q') return true;
    return false;
  }
  return false;
}

function checkGameStatus(board) {
  let queenExists = false;
  let pawnExists = false;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === 'Q') queenExists = true;
      if (board[r][c] === 'p') pawnExists = true;
    }
  }
  if (!queenExists) return { gameOver: true, winner: 'black', reason: 'Королева съедена!' };
  for (let c = 0; c < 8; c++) {
    if (board[7][c] === 'p') return { gameOver: true, winner: 'black', reason: 'Пешка дошла до края!' };
  }
  if (!pawnExists) return { gameOver: true, winner: 'white', reason: 'Все пешки уничтожены!' };
  return { gameOver: false };
}

const games = {};

const queensVsPawnsWebSocketServer = {
  name: 'queensVsPawnsWebSocketServer',
  configureServer(server) {
    if (!server.httpServer) return;
    // Все игровые режимы используют один Socket.IO-сервер.
    const io = server.io || new Server(server.httpServer);
    server.io = io;

    io.on('connection', (socket) => {
      socket.on('joinGame', ({ gameId }) => {
        if (!games[gameId]) {
          games[gameId] = {
            board: createInitialBoard(),
            turn: 'white',
            players: { white: socket.id, black: null },
            captured: { white: 0, black: 0 }
          };
          socket.join(gameId);
          socket.emit('playerRole', { role: 'white', state: games[gameId] });
        } else if (!games[gameId].players.black) {
          games[gameId].players.black = socket.id;
          socket.join(gameId);
          socket.emit('playerRole', { role: 'black', state: games[gameId] });
          io.to(gameId).emit('gameReady', games[gameId]);
        } else {
          socket.emit('errorMsg', 'Комната заполнена');
        }
      });

      socket.on('makeMove', ({ gameId, from, to }) => {
        const game = games[gameId];
        if (!game) return;

        const role = game.players.white === socket.id ? 'white' : (game.players.black === socket.id ? 'black' : null);

        if (!role || game.turn !== role) {
          socket.emit('errorMsg', 'Сейчас не ваш ход!');
          return;
        }

        if (isValidMove(game.board, from, to, game.turn)) {
          if (game.board[to[0]][to[1]] !== null) game.captured[role] += 1;
          game.board[to[0]][to[1]] = game.board[from[0]][from[1]];
          game.board[from[0]][from[1]] = null;
          game.turn = game.turn === 'white' ? 'black' : 'white';

          const status = checkGameStatus(game.board);

          io.to(gameId).emit('moveMade', {
            board: game.board,
            turn: game.turn,
            status,
            captured: game.captured
          });
        } else {
          socket.emit('errorMsg', 'Недопустимый ход');
        }
      });
    });
  }
};

export default queensVsPawnsWebSocketServer;