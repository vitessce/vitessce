import React from 'react';
import { createRoot } from 'react-dom/client';
import { VitessceApp } from './vitessce-app.js';

// React v18 adds the createRoot API.
const container = document.getElementById('root');
const root = createRoot(container);
root.render(<VitessceApp />);
