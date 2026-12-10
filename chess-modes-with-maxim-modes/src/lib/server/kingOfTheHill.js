// src/lib/server/kingOfTheHill.js
import { Server } from 'socket.io';
import { Chess } from 'chess.js';

const centerSquares = ['d4', 'd5', 'e4', 'e5'];
const hillGames = {};

const kingOfTheHillWebSocketServer = {
  name: 'kingOfTheHillWebSocketServer',
  configureServer(server) {
    if (!server.httpServer) return;
    // Все игровые режимы используют один Socket.IO-сервер.
    const io = server.io || new Server(server.httpServer);
    server.io = io;

    io.on('connection', (socket) => {
      socket.on('joinHillGame', ({ gameId }) => {
        if (!hillGames[gameId]) {
          hillGames[gameId] = {
            gameInstance: new Chess(),
            captured: { white: 0, black: 0 },
            players: { white: socket.id, black: null }
          };
          socket.join(gameId);
          socket.emit('hillPlayerRole', { 
            role: 'white', 
            board: hillGames[gameId].gameInstance.board(),
            turn: 'white',
            captured: hillGames[gameId].captured
          });
        } else if (!hillGames[gameId].players.black) {
          hillGames[gameId].players.black = socket.id;
          socket.join(gameId);
          socket.emit('hillPlayerRole', { 
            role: 'black', 
            board: hillGames[gameId].gameInstance.board(),
            turn: 'white',
            captured: hillGames[gameId].captured
          });
          io.to(gameId).emit('hillGameReady', {
            board: hillGames[gameId].gameInstance.board(),
            turn: 'white',
            captured: hillGames[gameId].captured
          });
        } else {
          socket.emit('hillErrorMsg', 'Комната заполнена');
        }
      });

      socket.on('makeHillMove', ({ gameId, from, to }) => {
        const room = hillGames[gameId];
        if (!room) return;

        const chess = room.gameInstance;
        const role = room.players.white === socket.id ? 'white' : (room.players.black === socket.id ? 'black' : null);
        const currentTurnColor = chess.turn() === 'w' ? 'white' : 'black';

        if (!role || currentTurnColor !== role) {
          socket.emit('hillErrorMsg', 'Сейчас не ваш ход!');
          return;
        }

        try {
          const move = chess.move({ from, to, promotion: 'q' });
          if (move) {
            if (move.captured) room.captured[role] += 1;
            const boardState = chess.board();
            const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
            const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];

            let winner = null;
            let reason = '';

            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const p = boardState[r][c];
                if (p && p.type === 'k') {
                  const sqName = `${files[c]}${ranks[r]}`;
                  if (centerSquares.includes(sqName)) {
                    winner = p.color === 'w' ? 'Белые' : 'Черные';
                    reason = 'Король захватил центр!';
                  }
                }
              }
            }

            if (!winner) {
              if (chess.isCheckmate()) {
                winner = chess.turn() === 'w' ? 'Черные' : 'Белые';
                reason = 'Мат!';
              } else if (chess.isDraw()) {
                winner = 'Ничья';
                reason = 'Ничья';
              }
            }

            io.to(gameId).emit('hillMoveMade', {
              board: chess.board(),
              turn: chess.turn() === 'w' ? 'white' : 'black',
              status: { gameOver: !!winner, winner, reason },
              captured: room.captured
            });
          } else {
            socket.emit('hillErrorMsg', 'Недопустимый ход');
          }
        } catch (e) {
          socket.emit('hillErrorMsg', 'Ошибка хода');
        }
      });
    });
  }
};

export default kingOfTheHillWebSocketServer;