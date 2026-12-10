<script>
  let { 
    board,             // Двумерный массив доски 8х8
    myRole = 'white',  // 'white' или 'black'
    selectedSquare = null, // Выбранная клетка (в формате 'd4' или [r, c] в зависимости от вашей логики)
    centerSquares = [],    // Центральные поля (для Царя горы)
    onCellClick        // Функция-обработчик клика (возвращает реальные координаты или шахматную нотацию)
  } = $props();

  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];

  // Реактивный разворот доски для визуализации
  let displayBoard = $derived(() => {
    if (myRole === 'black') {
      return board.slice().reverse().map(row => row.slice().reverse());
    }
    return board;
  });

  function handleClick(r, c) {
    // Перевод визуальных координат экрана в реальные серверные индексы
    const realR = myRole === 'black' ? 7 - r : r;
    const realC = myRole === 'black' ? 7 - c : c;

    // Вычисляем шахматную нотацию (например, 'e4') для удобства
    const sqName = `${files[realC]}${ranks[realR]}`;

    // Передаем наверх и индексы, и нотацию
    onCellClick({ realR, realC, sqName, visualR: r, visualC: c });
  }
</script>

<div class="board">
  {#each displayBoard() as row, r}
    {#each row as cell, c}
      {@const realR = myRole === 'black' ? 7 - r : r}
      {@const realC = myRole === 'black' ? 7 - c : c}
      {@const sqName = `${files[realC]}${ranks[realR]}`}
      
      <!-- Проверка выделения (поддерживает и строки/колонки, и нотацию) -->
      {@const isSelected = 
        selectedSquare === sqName || 
        (Array.isArray(selectedSquare) && selectedSquare[0] === realR && selectedSquare[1] === realC)
      }
      
      {@const isCenter = centerSquares.includes(sqName)}

      <button
        class="square cell {(r + c) % 2 === 0 ? 'light' : 'dark'} 
              {isSelected ? 'selected' : ''} 
              {isCenter ? 'center-square' : ''}"
        onclick={() => handleClick(r, c)}
      >
        {#if cell}
          {@const color = typeof cell === 'object' 
            ? (cell.color === 'w' ? 'w' : 'b') 
            : (cell === 'Q' || cell === 'K' ? 'w' : 'b')}
          
          <span class="piece {color}">
            {#if typeof cell === 'object'}
              <!-- Объект из chess.js (везде сплошные символы) -->
              {#if cell.type === 'p'}♟{/if}
              {#if cell.type === 'r'}♜{/if}
              {#if cell.type === 'n'}♞{/if}
              {#if cell.type === 'b'}♝{/if}
              {#if cell.type === 'q'}♛{/if}
              {#if cell.type === 'k'}♚{/if}
            {:else}
              <!-- Простые строки ('Q', 'p', 'K') -->
              {#if cell === 'Q'}♛{/if}
              {#if cell === 'p'}♟{/if}
              {#if cell === 'K'}♚{/if}
            {/if}
          </span>
        {/if}
      </button>
    {/each}
  {/each}
</div>

<style>
  .board {
    display: grid;
    grid-template-columns: repeat(8, 50px);
    grid-template-rows: repeat(8, 50px);
    width: 400px;
    margin: 20px auto;
    border: 2px solid #333;
  }
  .cell {
    width: 50px;
    height: 50px;
    font-size: 28px;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .light { background-color: #f0d9b5; }
  .dark { background-color: #b58863; }
  .selected { background-color: #7b61ff !important; color: white; }
  .center-square { box-shadow: inset 0 0 0 3px rgba(255, 0, 0, 0.4); }
  
  .piece {
    font-size: 34px;
    line-height: 1;
    user-select: none;
  }

  /* Белые фигуры: полная белая заливка + черная обводка */
  .piece.w {
    color: #f1f1f1;
    /* Создает четкий черный контур вокруг белой фигуры */
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
  }

  /* Черные фигуры: плотная темная заливка */
  .piece.b {
    color: #222222;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  }
</style>