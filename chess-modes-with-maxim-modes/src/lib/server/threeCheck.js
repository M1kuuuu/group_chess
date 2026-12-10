import { Server } from 'socket.io';
import { Chess } from 'chess.js';

const games = {};

const threeCheckWebSocketServer = {
  name: 'threeCheckWebSocketServer',
  configureServer(server) {
    if (!server.httpServer) return;
    const io = server.io || new Server(server.httpServer);
    server.io = io;

    io.on('connection', (socket) => {
      socket.on('joinThreeCheckGame', ({ gameId }) => {
        if (!games[gameId]) {
          games[gameId] = {
            gameInstance: new Chess(),
            captured: { white: 0, black: 0 },
            checks: { white: 0, black: 0 },
            players: { white: socket.id, black: null }
          };
          socket.join(gameId);
          socket.emit('threeCheckPlayerRole', {
            role: 'white',
            board: games[gameId].gameInstance.board(),
            turn: 'white',
            captured: games[gameId].captured,
            checks: games[gameId].checks
          });
        } else if (!games[gameId].players.black) {
          games[gameId].players.black = socket.id;
          socket.join(gameId);
          socket.emit('threeCheckPlayerRole', {
            role: 'black',
            board: games[gameId].gameInstance.board(),
            turn: 'white',
            captured: games[gameId].captured,
            checks: games[gameId].checks
          });
          io.to(gameId).emit('threeCheckGameReady', {
            board: games[gameId].gameInstance.board(),
            turn: 'white',
            captured: games[gameId].captured,
            checks: games[gameId].checks
          });
        } else {
          socket.emit('threeCheckErrorMsg', 'Комната заполнена');
        }
      });

      socket.on('makeThreeCheckMove', ({ gameId, from, to, promotion = 'q' }) => {
        const room = games[gameId];
        if (!room) return;

        const chess = room.gameInstance;
        const role = room.players.white === socket.id ? 'white' : (room.players.black === socket.id ? 'black' : null);
        const currentTurnColor = chess.turn() === 'w' ? 'white' : 'black';

        if (!role || currentTurnColor !== role) {
          socket.emit('threeCheckErrorMsg', 'Сейчас не ваш ход!');
          return;
        }

        try {
          const move = chess.move({ from, to, promotion });
          if (move) {
            if (move.captured) room.captured[role] += 1;

            if (chess.isCheck()) {
              const opponent = role === 'white' ? 'black' : 'white';
              room.checks[opponent] += 1;
            }

            let winner = null;
            let reason = '';

            if (room.checks.white >= 3) {
              winner = 'Черные';
              reason = 'Три шаха!';
            } else if (room.checks.black >= 3) {
              winner = 'Белые';
              reason = 'Три шаха!';
            } else if (chess.isCheckmate()) {
              winner = chess.turn() === 'w' ? 'Черные' : 'Белые';
              reason = 'Мат!';
            } else if (chess.isDraw()) {
              winner = 'Ничья';
              reason = chess.isStalemate() ? 'Пат' : 'Ничья';
            }

            io.to(gameId).emit('threeCheckMoveMade', {
              board: chess.board(),
              turn: chess.turn() === 'w' ? 'white' : 'black',
              status: { gameOver: !!winner, winner, reason },
              captured: room.captured,
              checks: room.checks,
              inCheck: chess.isCheck()
            });
          } else {
            socket.emit('threeCheckErrorMsg', 'Недопустимый ход');
          }
        } catch (e) {
          socket.emit('threeCheckErrorMsg', 'Ошибка хода');
        }
      });
    });
  }
};

export default threeCheckWebSocketServer;
