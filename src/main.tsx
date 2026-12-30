import React from 'react';
import { IconContext } from '@phosphor-icons/react/dist/lib/context';
import ReactDOM from 'react-dom/client';
import App from './App';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <IconContext.Provider value={{ 'aria-hidden': true }}>
      <App />
    </IconContext.Provider>
  </React.StrictMode>,
);
