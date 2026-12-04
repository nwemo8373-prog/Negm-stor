import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

try {
  registerSW({
    immediate: true,
    onRegisterError(err) {
      console.warn('Service Worker registration skipped:', err);
    },
  });
} catch (err) {
  console.warn('Service Worker unavailable:', err);
}

createRoot(document.getElementById('root')!).render(<App />);
