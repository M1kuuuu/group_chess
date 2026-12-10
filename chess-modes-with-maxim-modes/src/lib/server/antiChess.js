import { Server } from 'socket.io';
import { createAntiGame, makeAntiMove, getBoard2D } from './antiChessEngine.js';

const games = {};

const antiChessWebSocketServer = {
  name: 'antiChessWebSocketServer',
  configureServer(server) {
    if (!server.httpServer) return;
    const io = server.io || new Server(server.httpServer);
    server.io = io;

    io.on('connection', (socket) => {
      socket.on('joinAntiGame', ({ gameId }) => {
        if (!games[gameId]) {
          games[gameId] = {
            state: createAntiGame(),
            captured: { white: 0, black: 0 },
            players: { white: socket.id, black: null }
          };
          socket.join(gameId);
          socket.emit('antiPlayerRole', {
            role: 'white',
            board: getBoard2D(games[gameId].state),
            turn: 'white',
            captured: games[gameId].captured
          });
        } else if (!games[gameId].players.black) {
          games[gameId].players.black = socket.id;
          socket.join(gameId);
          socket.emit('antiPlayerRole', {
            role: 'black',
            board: getBoard2D(games[gameId].state),
            turn: 'white',
            captured: games[gameId].captured
          });
          io.to(gameId).emit('antiGameReady', {
            board: getBoard2D(games[gameId].state),
            turn: 'white',
            captured: games[gameId].captured
          });
        } else {
          socket.emit('antiErrorMsg', 'Комната заполнена');
        }
      });

      socket.on('makeAntiMove', ({ gameId, from, to, promotion }) => {
        const room = games[gameId];
        if (!room) return;

        const role = room.players.white === socket.id ? 'white' : (room.players.black === socket.id ? 'black' : null);
        const currentTurnColor = room.state.turn === 'w' ? 'white' : 'black';

        if (!role || currentTurnColor !== role) {
          socket.emit('antiErrorMsg', 'Сейчас не ваш ход!');
          return;
        }

        const result = makeAntiMove(room.state, from, to, promotion);
        if (!result) {
          socket.emit('antiErrorMsg', 'Недопустимый ход');
          return;
        }

        room.state = result.state;
        if (result.move.capture) {
          room.captured[role] += 1;
        }

        io.to(gameId).emit('antiMoveMade', {
          board: result.board,
          turn: result.turn,
          status: result.status,
          captured: room.captured
        });
      });
    });
  }
};

export default antiChessWebSocketServer;
