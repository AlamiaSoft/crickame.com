import React from 'react';
import { createRoot } from 'react-dom/client';
import { LuminousGridLockLab } from './gridlock/LuminousGridLockLab';
import '../index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <LuminousGridLockLab
        onBack={() => {
          window.location.href = '/labs';
        }}
      />
    </React.StrictMode>,
  );
}
