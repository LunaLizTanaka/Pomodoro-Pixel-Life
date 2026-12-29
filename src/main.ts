import './ui/styles.css';
import { GameApp } from './game/game-app';
import { initializeCcLibrary } from './game/cc-library';

const loading = document.getElementById('scene-loading');
try {
  initializeCcLibrary();
  const game = new GameApp();
  await game.initialize();
  loading?.classList.add('is-hidden');
  window.addEventListener('pagehide', () => game.destroy(), { once: true });
} catch (error) {
  if (loading) loading.textContent = error instanceof Error ? 'Não foi possível iniciar: ' + error.message : 'Não foi possível iniciar o jogo.';
  console.error(error);
}