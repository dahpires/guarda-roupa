import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import './estilos.css';

registerSW({ immediate: true });
// Pede ao navegador para não apagar os dados quando faltar espaço.
void navigator.storage?.persist?.().catch(() => false);

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
