import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

function showBootFallback(err: unknown) {
  const rootEl = document.getElementById('root');
  if (!rootEl || rootEl.childElementCount > 0) return;
  const msg = err instanceof Error ? err.message : String(err);
  rootEl.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'min-h-screen bg-slate-50 flex items-center justify-center p-6';
  const card = document.createElement('div');
  card.className = 'max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-3 shadow-sm';
  const title = document.createElement('h2');
  title.className = 'text-base font-semibold text-red-700';
  title.textContent = 'Erreur de démarrage / Startup Error';
  const body = document.createElement('p');
  body.className = 'text-sm text-slate-600 break-words';
  body.textContent = msg;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg';
  btn.textContent = 'Recharger / Reload';
  btn.onclick = () => window.location.reload();
  card.append(title, body, btn);
  wrap.appendChild(card);
  rootEl.appendChild(wrap);
}

window.addEventListener('error', (event) => {
  showBootFallback(event.error || event.message);
});

try {
  const rootEl = document.getElementById('root');
  if (!rootEl) throw new Error('Missing #root element');
  createRoot(rootEl).render(<App />);
} catch (err) {
  showBootFallback(err);
}
