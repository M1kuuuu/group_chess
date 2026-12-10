import { Server } from 'socket.io';

const checkersGames = {};

function createInitialBoard() {
  const board = Array(8).fill(null).map(() => Array(8).fill(null));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) {
          board[r][c] = { color: 'b', type: 'p', isKing: false };
        } else if (r > 4) {
          board[r][c] = { color: 'w', type: 'p', isKing: false };
        }
      }
    }
  }
  return board;
}

function cloneBoard(board) {
  return board.map(row => row.map(cell => (cell ? { ...cell } : null)));
}

const DIRS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1]
];

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

// Получить все возможные взятия для конкретной фигуры на [r, c]
function getCapturesForPiece(board, r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const enemyColor = piece.color === 'w' ? 'b' : 'w';
  const captures = [];

  for (const [dr, dc] of DIRS) {
    if (!piece.isKing) {
      const midR = r + dr;
      const midC = c + dc;
      const landR = r + dr * 2;
      const landC = c + dc * 2;

      if (
        inBounds(landR, landC) &&
        board[midR][midC]?.color === enemyColor &&
        board[landR][landC] === null
      ) {
        captures.push({
          from: [r, c],
          to: [landR, landC],
          captured: [midR, midC]
        });
      }
    } else {
      // Дамка: ищем первую фигуру по диагонали
      let step = 1;
      let enemyPos = null;
      while (inBounds(r + dr * step, c + dc * step)) {
        const currR = r + dr * step;
        const currC = c + dc * step;
        const cell = board[currR][currC];

        if (!enemyPos) {
          if (cell === null) {
            step++;
            continue;
          }
          if (cell.color === piece.color) break; // Своя фигура перекрывает луч
          enemyPos = [currR, currC]; // Нашли шашку врага
        } else {
          // Клетки после побитой фигуры
          if (cell === null) {
            captures.push({
              from: [r, c],
              to: [currR, currC],
              captured: enemyPos
            });
          } else {
            break; // Дальше путь закрыт
          }
        }
        step++;
      }
    }
  }

  return captures;
}

// Получить тихие (не бьющие) ходы для конкретной фигуры
function getQuietMovesForPiece(board, r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const moves = [];

  if (!piece.isKing) {
    const forwardDirs = piece.color === 'w' ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
    for (const [dr, dc] of forwardDirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc] === null) {
        moves.push({ from: [r, c], to: [nr, nc], captured: null });
      }
    }
  } else {
    for (const [dr, dc] of DIRS) {
      let step = 1;
      while (inBounds(r + dr * step, c + dc * step)) {
        const nr = r + dr * step;
        const nc = c + dc * step;
        if (board[nr][nc] === null) {
          moves.push({ from: [r, c], to: [nr, nc], captured: null });
        } else {
          break;
        }
        step++;
      }
    }
  }

  return moves;
}

// Все легальные ходы стороны (с учётом обязательного взятия и цепочки)
function getLegalMoves(board, colorCode, forcedPos = null) {
  if (forcedPos) {
    return getCapturesForPiece(board, forcedPos[0], forcedPos[1]);
  }

  const allCaptures = [];
  const allQuiet = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color === colorCode) {
        allCaptures.push(...getCapturesForPiece(board, r, c));
        allQuiet.push(...getQuietMovesForPiece(board, r, c));
      }
    }
  }

  return allCaptures.length > 0 ? allCaptures : allQuiet;
}

function checkGameOver(board, nextTurnColorCode) {
  const nextMoves = getLegalMoves(board, nextTurnColorCode, null);
  if (nextMoves.length === 0) {
    const winner = nextTurnColorCode === 'w' ? 'Черные' : 'Белые';
    return {
      gameOver: true,
      winner,
      reason: 'У соперника не осталось фигур или доступных ходов!'
    };
  }
  return { gameOver: false, winner: null, reason: '' };
}

const russianCheckersWebSocketServer = {
  name: 'russianCheckersWebSocketServer',
  configureServer(server) {
    if (!server.httpServer) return;
    // Если io уже прикреплён к httpServer другим режимом, можно переиспользовать его,
    // но оставляем аналогично kingOfTheHill.js:
    const io = server.io || new Server(server.httpServer);
    server.io = io;

    io.on('connection', (socket) => {
      socket.on('joinCheckersGame', ({ gameId }) => {
        if (!checkersGames[gameId]) {
          checkersGames[gameId] = {
            board: createInitialBoard(),
            turn: 'white',
            forcedPos: null, // [r, c] если идёт серия взятий одной шашкой
            captured: { white: 0, black: 0 },
            players: { white: socket.id, black: null }
          };
          socket.join(gameId);
          socket.emit('checkersPlayerRole', {
            role: 'white',
            board: checkersGames[gameId].board,
            turn: 'white',
            forcedPos: null,
            captured: checkersGames[gameId].captured
          });
        } else if (!checkersGames[gameId].players.black) {
          checkersGames[gameId].players.black = socket.id;
          socket.join(gameId);
          socket.emit('checkersPlayerRole', {
            role: 'black',
            board: checkersGames[gameId].board,
            turn: checkersGames[gameId].turn,
            forcedPos: checkersGames[gameId].forcedPos,
            captured: checkersGames[gameId].captured
          });
          io.to(gameId).emit('checkersGameReady', {
            board: checkersGames[gameId].board,
            turn: checkersGames[gameId].turn,
            forcedPos: checkersGames[gameId].forcedPos,
            captured: checkersGames[gameId].captured
          });
        } else {
          socket.emit('checkersErrorMsg', 'Комната заполнена');
        }
      });

      socket.on('makeCheckersMove', ({ gameId, from, to }) => {
        const room = checkersGames[gameId];
        if (!room) return;

        const role =
          room.players.white === socket.id
            ? 'white'
            : room.players.black === socket.id
            ? 'black'
            : null;

        if (!role || room.turn !== role) {
          socket.emit('checkersErrorMsg', 'Сейчас не ваш ход!');
          return;
        }

        const colorCode = role === 'white' ? 'w' : 'b';
        const legalMoves = getLegalMoves(room.board, colorCode, room.forcedPos);

        const matchedMove = legalMoves.find(
          (m) =>
            m.from[0] === from[0] &&
            m.from[1] === from[1] &&
            m.to[0] === to[0] &&
            m.to[1] === to[1]
        );

        if (!matchedMove) {
          const hasCaptures = legalMoves.some((m) => m.captured !== null);
          socket.emit(
            'checkersErrorMsg',
            room.forcedPos
              ? 'Вы обязаны продолжить взятие этой же шашкой!'
              : hasCaptures
              ? 'Взятие обязательно!'
              : 'Недопустимый ход'
          );
          return;
        }

        const nextBoard = cloneBoard(room.board);
        const movingPiece = nextBoard[from[0]][from[1]];
        nextBoard[from[0]][from[1]] = null;

        // Удаляем сбитую шашку
        if (matchedMove.captured) {
          room.captured[role] += 1;
          const [capR, capC] = matchedMove.captured;
          nextBoard[capR][capC] = null;
        }

        // Проверка превращения в дамку (в русских шашках превращение происходит сразу,
        // даже если шашка прошла через дамочное поле во время боя)
        if (!movingPiece.isKing) {
          if (
            (movingPiece.color === 'w' && to[0] === 0) ||
            (movingPiece.color === 'b' && to[0] === 7)
          ) {
            movingPiece.isKing = true;
            movingPiece.type = 'q'; // SharedBoard отобразит корону ♛
          }
        }

        nextBoard[to[0]][to[1]] = movingPiece;
        room.board = nextBoard;

        // Если было взятие — проверяем, может ли эта же фигура бить дальше
        let nextTurn = room.turn;
        let nextForcedPos = null;

        if (matchedMove.captured) {
          const furtherCaptures = getCapturesForPiece(room.board, to[0], to[1]);
          if (furtherCaptures.length > 0) {
            nextForcedPos = [to[0], to[1]];
          } else {
            nextTurn = room.turn === 'white' ? 'black' : 'white';
          }
        } else {
          nextTurn = room.turn === 'white' ? 'black' : 'white';
        }

        room.turn = nextTurn;
        room.forcedPos = nextForcedPos;

        const nextColorCode = nextTurn === 'white' ? 'w' : 'b';
        const status = nextForcedPos
          ? { gameOver: false, winner: null, reason: '' }
          : checkGameOver(room.board, nextColorCode);

        io.to(gameId).emit('checkersMoveMade', {
          board: room.board,
          turn: room.turn,
          forcedPos: room.forcedPos,
          captured: room.captured,
          status
        });
      });

      socket.on('resetCheckersGame', ({ gameId }) => {
        const room = checkersGames[gameId];
        if (!room) return;
        room.board = createInitialBoard();
        room.turn = 'white';
        room.forcedPos = null;
        room.captured = { white: 0, black: 0 };

        io.to(gameId).emit('checkersMoveMade', {
          board: room.board,
          turn: 'white',
          forcedPos: null,
          captured: room.captured,
          status: { gameOver: false, winner: null, reason: '' }
        });
      });
    });
  }
};

export default russianCheckersWebSocketServer;