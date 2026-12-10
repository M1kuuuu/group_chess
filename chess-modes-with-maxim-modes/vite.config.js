import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import queensVsPawnsWebSocketServer from './src/lib/server/queensVsPawns.js';
import kingOfTheHillWebSocketServer from './src/lib/server/kingOfTheHill.js';
import russianCheckersWebSocketServer from './src/lib/server/russianCheckers.js';
import standardWebSocketServer from './src/lib/server/standard.js';
import threeCheckWebSocketServer from './src/lib/server/threeCheck.js';
import antiChessWebSocketServer from './src/lib/server/antiChess.js';

export default defineConfig({
  plugins: [
    sveltekit(),
    queensVsPawnsWebSocketServer,
    kingOfTheHillWebSocketServer,
    russianCheckersWebSocketServer,
    standardWebSocketServer,
    threeCheckWebSocketServer,
    antiChessWebSocketServer
  ],
  resolve: {
    alias: {
      $lib: '/src/lib'
    }
  }
});
