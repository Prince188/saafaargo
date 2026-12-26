import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';
import ErrorBoundary from './component/ErrorBoundary';
import { initGlobalCrashHandlers } from './utils/crashReporter';
import { registerServiceWorker } from './utils/serviceWorkerRegistration';

import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./utils/AuthContext";

initGlobalCrashHandlers();

const root = ReactDOM.createRoot(document.getElementById('root'));

root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  </React.StrictMode>
);

registerServiceWorker();

reportWebVitals((metric) => {
  if (process.env.NODE_ENV === 'development') {
    console.debug('[WebVitals]', metric.name, Math.round(metric.value));
  }
});
