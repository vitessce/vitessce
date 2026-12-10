import React from 'react';

import { configs } from '@vitessce/example-configs';
import DemoList from './_DemoList.js';
import { UPCOMING_EXAMPLE_CONFIGS } from './_upcoming-example-configs.js';

// Real configs take precedence over placeholder metadata for upcoming demos.
const configsWithUpcoming = { ...UPCOMING_EXAMPLE_CONFIGS, ...configs };

export default function Demos() {
  return (
    <DemoList configs={configsWithUpcoming} />
  );
}
