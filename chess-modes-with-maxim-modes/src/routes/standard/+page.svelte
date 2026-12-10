<script>
  import { onMount } from 'svelte';
  import { io } from 'socket.io-client';
  import SharedBoard from '$lib/components/SharedBoard.svelte';
  import { standardConfig } from '$lib/modes/standard.js';

  let socket;
  let board = $state(Array(8).fill(null).map(() => Array(8).fill(null)));
  let myRole = $state(null);
  let currentTurn = $state('white');
  let captured = $state({ white: 0, black: 0 });
  let statusMessage = $state('Подключение к комнате...');
  let selectedSquare = $state(null);
  let inCheck = $state(false);
  let gameId = 'standard-room-1';

  onMount(() => {
    socket = io();
    socket.emit('joinStandardGame', { gameId });

    socket.on('standardPlayerRole', ({ role, board: serverBoard, turn, captured: serverCaptured }) => {
      myRole = role;
      board = serverBoard;
      currentTurn = turn;
      captured = serverCaptured ?? { white: 0, black: 0 };
      statusMessage = role === 'white' 
        ? 'Вы играете за Белых. Ожидание соперника...' 
        : 'Вы играете за Черных. Ожидание соперника...';
    });

    socket.on('standardGameReady', ({ board: serverBoard, turn, captured: serverCaptured }) => {
      board = serverBoard;
      currentTurn = turn;
      captured = serverCaptured ?? captured;
      statusMessage = 'Игра началась! Ходят белые.';
    });

    socket.on('standardMoveMade', (data) => {
      board = data.board;
      currentTurn = data.turn;
      captured = data.captured ?? captured;
      inCheck = data.inCheck ?? false;
      
      if (data.status.gameOver) {
        statusMessage = `Игра окончена! ${data.status.winner === 'Ничья' ? 'Ничья' : 'Победили: ' + data.status.winner} (${data.status.reason})`;
      } else {
        statusMessage = `Ход: ${currentTurn === 'white' ? 'Белые' : 'Черные'}${inCheck ? ' — Шах!' : ''}`;
      }
    });

    socket.on('standardErrorMsg', (msg) => alert(msg));
    return () => socket.disconnect();
  });

  function handleCellClick({ sqName }) {
    if (myRole !== currentTurn) {
      statusMessage = 'Сейчас не ваша очередь!';
      return;
    }
    if (!selectedSquare) {
      const fileIndex = sqName.charCodeAt(0) - 97;
      const rankIndex = 8 - parseInt(sqName[1]);
      const piece = board[rankIndex]?.[fileIndex];
      const expectedColorCode = myRole === 'white' ? 'w' : 'b';
      if (piece && piece.color === expectedColorCode) {
        selectedSquare = sqName;
      }
    } else {
      socket.emit('makeStandardMove', { gameId, from: selectedSquare, to: sqName });
      selectedSquare = null;
    }
  }
</script>

<main class="container">
  <h1>Шахматы: {standardConfig.name} (Онлайн)</h1>
  <p class="rules">{standardConfig.description}</p>
  <p class="status">{statusMessage}</p>
  <div class="captures"><span>Белые съели: <b>{captured.white}</b></span><span>Чёрные съели: <b>{captured.black}</b></span></div>
  <SharedBoard {board} {myRole} {selectedSquare} onCellClick={handleCellClick} />
</main>

<style>
  main { text-align: center; font-family: sans-serif; }
  .status { font-weight: bold; color: red; margin: 10px 0; }
  .captures { display: flex; justify-content: center; gap: 24px; margin: 12px 0; }
  .rules { color: #555; font-size: 14px; }
</style>
