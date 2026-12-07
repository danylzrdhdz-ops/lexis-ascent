import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {PasswordGate} from './components/PasswordGate.tsx';
import {installPasswordFetch} from './lib/appPassword.ts';
import './index.css';

installPasswordFetch();

createRoot(document.getElementById('root')!).render(
  <PasswordGate>
    <App />
  </PasswordGate>
);
