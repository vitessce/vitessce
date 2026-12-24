import React from 'react';
import { createRoot } from 'react-dom/client';
import { VitessceDemo } from './vitessce-demo.js';

// React v18 adds the createRoot API.
const container = document.getElementById('root');
if (!container) {
  throw new Error('The #root element is missing.');
}
const root = createRoot(container);
root.render(<VitessceDemo />);
