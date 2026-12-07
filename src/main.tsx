import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ApiKeyGate} from './components/ApiKeyGate.tsx';
import {installBrowserApi} from './ai/browserApi.ts';
import './index.css';

installBrowserApi();

createRoot(document.getElementById('root')!).render(
  <ApiKeyGate>
    <App />
  </ApiKeyGate>
);
