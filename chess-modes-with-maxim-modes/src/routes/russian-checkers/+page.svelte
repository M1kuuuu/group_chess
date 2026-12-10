<script>
  import { onMount } from 'svelte';
  import { io } from 'socket.io-client';
  import SharedBoard from '$lib/components/SharedBoard.svelte';
  import { russianCheckersConfig } from '$lib/modes/russianCheckers.js';

  let socket;
  let board = $state(Array(8).fill(null).map(() => Array(8).fill(null)));
  let myRole = $state(null);
  let currentTurn = $state('white');
  let statusMessage = $state('Подключение к комнате...');
  let selectedSquare = $state(null);
  let gameId = 'checkers-room-1';

  onMount(() => {
    socket = io();
    socket.emit('joinCheckersGame', { gameId });

    socket.on('checkersPlayerRole', (data) => {
      myRole = data.role;
      board = data.board;
      currentTurn = data.turn;
      statusMessage = data.role === 'white' 
        ? 'Вы играете за Белых. Ожидание соперника...' 
        : 'Вы играете за Черных. Ожидание соперника...';
    });

    socket.on('checkersGameReady', (data) => {
      board = data.board;
      currentTurn = data.turn;
      statusMessage = 'Игра началась! Ходят белые. (Взятие обязательно!)';
    });

    socket.on('checkersMoveMade', (data) => {
      board = data.board;
      currentTurn = data.turn;
      if (data.status?.gameOver) {
        statusMessage = `Игра окончена! Победили: ${data.status.winner} (${data.status.reason})`;
      } else {
        statusMessage = `Ход: ${currentTurn === 'white' ? 'Белые' : 'Черные'}`;
      }
    });

    socket.on('checkersErrorMsg', (msg) => alert(msg));
    return () => socket.disconnect();
  });

  function handleCellClick({ realR, realC }) {
    if (myRole !== currentTurn) {
      statusMessage = 'Сейчас не ваша очередь!';
      return;
    }
    if (!selectedSquare) {
      selectedSquare = [realR, realC];
    } else {
      socket.emit('makeCheckersMove', {
        gameId,
        from: selectedSquare,
        to: [realR, realC]
      });
      selectedSquare = null;
    }
  }
</script>

<main class="container">
  <h1>Русские шашки (Онлайн)</h1>
  <p class="rules">Классические русские шашки. Взятие обязательно.</p>
  <p class="status">{statusMessage}</p>
  <SharedBoard {board} {myRole} {selectedSquare} onCellClick={handleCellClick} />
</main>

<style>
  main { text-align: center; font-family: sans-serif; }
  .status { font-weight: bold; color: red; margin: 10px 0; }
  .rules { color: #555; font-size: 14px; }
</style>
