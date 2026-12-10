<script>
  // Главное меню выбора режимов
</script>

<main class="menu">
  <h1>Выбор режима игры</h1>
  
  <div class="modes-grid">
    <a href="/standard">
      Обычные шахматы
    </a>
    
    <a href="/three-check">
      Три шаха
    </a>
    
    <a href="/anti-chess">
      Анти-шахматы
    </a>
    
    <a href="/king-of-the-hill">
      Царь горы
    </a>
    
    <a href="/queens-vs-pawns">
      Королевы против пешек
    </a>

    <a href="/russian-checkers">
      Русские шашки
    </a>
  </div>
</main>

<style>
  .menu {
    text-align: center;
    font-family: system-ui, sans-serif;
    padding: 40px 20px;
    max-width: 800px;
    margin: 0 auto;
  }
  h1 {
    margin-bottom: 32px;
  }
  .modes-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 16px;
  }
  .modes-grid a {
    display: block;
    padding: 20px;
    background: #f0d9b5;
    border: 2px solid #b58863;
    border-radius: 12px;
    text-decoration: none;
    color: #333;
    font-weight: 600;
    font-size: 1.1rem;
    transition: transform 0.15s, box-shadow 0.15s;
  }
  .modes-grid a:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(0,0,0,0.12);
    background: #e8d0a0;
  }
</style>
