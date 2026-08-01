import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { LanguageProvider } from './context/LanguageContext.tsx';
import { AlertProvider } from './context/AlertContext.tsx';
import { initSentry } from './services/sentry.ts';

initSentry();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <AlertProvider>
        <App />
      </AlertProvider>
    </LanguageProvider>
  </StrictMode>,
);
