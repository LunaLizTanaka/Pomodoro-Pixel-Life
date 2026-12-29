import './ui/styles.css';
import { GameApp } from './game/game-app';
import { initializeCcLibrary } from './game/cc-library';

const loading = document.getElementById('scene-loading');

function showStartupError(error: unknown): void {
  console.error('Falha ao iniciar o Pomodoro Pixel Life:', error);
  if (!loading) return;
  loading.classList.remove('is-hidden');
  loading.classList.add('scene-loading-error');
  loading.setAttribute('role', 'alert');
  loading.replaceChildren();

  const message = document.createElement('p');
  message.textContent = error instanceof Error
    ? 'Não foi possível iniciar a cena 3D: ' + error.message
    : 'Não foi possível iniciar a cena 3D. Verifique se o navegador oferece WebGL2.';
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'button button-primary';
  retry.textContent = 'Tentar novamente';
  retry.addEventListener('click', () => window.location.reload());
  loading.append(message, retry);
}

try {
  // Create the local 3D room before loading optional content. The placeholder
  // world must remain playable even when remote asset hosts are unavailable.
  const game = new GameApp();
  window.addEventListener('pagehide', () => game.destroy(), { once: true });

  try {
    initializeCcLibrary();
  } catch (error) {
    console.warn('A biblioteca de conteúdo personalizado não pôde ser iniciada:', error);
  }

  // The first rendered frame is enough to reveal the procedural room. IndexedDB,
  // avatars and optional furniture are initialized without blocking that frame.
  requestAnimationFrame(() => requestAnimationFrame(() => loading?.classList.add('is-hidden')));
  void game.initialize();
} catch (error) {
  showStartupError(error);
}
