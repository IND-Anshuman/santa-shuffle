import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/global.css';
import './styles/components.css';
import './styles/screens.css';
import './styles/christmas.css';
import './styles/responsive.css';
import App from './App';

// The window's width without its scrollbar. CSS 100vw includes the scrollbar,
// which leans full-width things sideways on systems with classic scrollbars.
const syncWidth = () => document.documentElement.style.setProperty('--vw', `${document.documentElement.clientWidth}px`);
syncWidth();
window.addEventListener('resize', syncWidth);
new ResizeObserver(syncWidth).observe(document.documentElement);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
