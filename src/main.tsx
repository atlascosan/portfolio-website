import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@fontsource/libre-franklin/latin-500.css';
import '@fontsource/libre-franklin/latin-ext-500.css';
import '@fontsource/libre-franklin/latin-ext-500-italic.css';
import '@fontsource/libre-franklin/latin-ext-700-italic.css';
import '@fontsource/libre-franklin/latin-500-italic.css';
import '@fontsource/libre-franklin/latin-700-italic.css';
import './styles/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
);
