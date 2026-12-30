import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages serves this project from a repository subpath.
  // Keep the normal root path for local development and previews.
  base: process.env.GITHUB_ACTIONS ? '/Pomodoro-Pixel-Life/' : '/',
  server: { host: '0.0.0.0' },
  preview: { host: '0.0.0.0' },
  build: {
    target: 'es2022',
    rollupOptions: { input: { main: 'index.html', cas: 'cas.html' } }
  }
});
