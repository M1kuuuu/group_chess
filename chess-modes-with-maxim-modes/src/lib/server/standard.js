import { Server } from 'socket.io';
import { Chess } from 'chess.js';

const games = {};

const standardWebSocketServer = {
  name: 'standardWebSocketServer',
  configureServer(server) {
    if (!server.httpServer) return;
    const io = server.io || new Server(server.httpServer);
    server.io = io;

    io.on('connection', (socket) => {
      socket.on('joinStandardGame', ({ gameId }) => {
        if (!games[gameId]) {
          games[gameId] = {
            gameInstance: new Chess(),
            captured: { white: 0, black: 0 },
            players: { white: socket.id, black: null }
          };
          socket.join(gameId);
          socket.emit('standardPlayerRole', {
            role: 'white',
            board: games[gameId].gameInstance.board(),
            turn: 'white',
            captured: games[gameId].captured
          });
        } else if (!games[gameId].players.black) {
          games[gameId].players.black = socket.id;
          socket.join(gameId);
          socket.emit('standardPlayerRole', {
            role: 'black',
            board: games[gameId].gameInstance.board(),
            turn: 'white',
            captured: games[gameId].captured
          });
          io.to(gameId).emit('standardGameReady', {
            board: games[gameId].gameInstance.board(),
            turn: 'white',
            captured: games[gameId].captured
          });
        } else {
          socket.emit('standardErrorMsg', 'Комната заполнена');
        }
      });

      socket.on('makeStandardMove', ({ gameId, from, to, promotion = 'q' }) => {
        const room = games[gameId];
        if (!room) return;

        const chess = room.gameInstance;
        const role = room.players.white === socket.id ? 'white' : (room.players.black === socket.id ? 'black' : null);
        const currentTurnColor = chess.turn() === 'w' ? 'white' : 'black';

        if (!role || currentTurnColor !== role) {
          socket.emit('standardErrorMsg', 'Сейчас не ваш ход!');
          return;
        }

        try {
          const move = chess.move({ from, to, promotion });
          if (move) {
            if (move.captured) room.captured[role] += 1;

            let winner = null;
            let reason = '';

            if (chess.isCheckmate()) {
              winner = chess.turn() === 'w' ? 'Черные' : 'Белые';
              reason = 'Мат!';
            } else if (chess.isDraw()) {
              winner = 'Ничья';
              reason = chess.isStalemate() ? 'Пат' : chess.isThreefoldRepetition() ? 'Троекратное повторение' : chess.isInsufficientMaterial() ? 'Недостаточно материала' : 'Ничья';
            }

            io.to(gameId).emit('standardMoveMade', {
              board: chess.board(),
              turn: chess.turn() === 'w' ? 'white' : 'black',
              status: { gameOver: !!winner, winner, reason },
              captured: room.captured,
              inCheck: chess.isCheck()
            });
          } else {
            socket.emit('standardErrorMsg', 'Недопустимый ход');
          }
        } catch (e) {
          socket.emit('standardErrorMsg', 'Ошибка хода');
        }
      });
    });
  }
};

export default standardWebSocketServer;
