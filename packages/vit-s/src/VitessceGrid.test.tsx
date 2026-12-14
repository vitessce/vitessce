import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';

import { PluginViewType } from '@vitessce/plugins';
import type { PluginCoordinationType, PluginFileType } from '@vitessce/plugins';
import VitessceGrid from './VitessceGrid.js';
import {
  ViewConfigProvider, createViewConfigStore,
  AuxiliaryProvider, createAuxiliaryStore,
} from './state/hooks.js';
import type { ViewConfig } from './view-config-types.js';

describe('VitessceGrid.js', () => {
  describe('<VitessceGrid />', () => {
    it('renders', async () => {
      const config: ViewConfig = {
        version: '1.0.0',
        description: 'fake description',
        datasets: [],
        name: 'fake name',
        layout: [
          {
            component: 'FakeComponent',
            props: { description: 'fake prop description' },
            uid: 'A',
            x: 0,
            y: 0,
          },
        ],
      };

      function createViewConfigStoreClosure() {
        return createViewConfigStore({}, config);
      }

      function FakeComponent() {
        return <p>FakeComponent!</p>;
      }
      const viewTypes = [new PluginViewType('FakeComponent', FakeComponent, [])];
      const fileTypes: PluginFileType[] = [];
      const coordinationTypes: PluginCoordinationType[] = [];
      render(
        <ViewConfigProvider createStore={createViewConfigStoreClosure}>
          <AuxiliaryProvider createStore={createAuxiliaryStore}>
            <VitessceGrid
              configKey="A"
              config={config}
              theme="light"
              queryClient={new QueryClient()}
              viewTypes={viewTypes}
              fileTypes={fileTypes}
              coordinationTypes={coordinationTypes}
            />
          </AuxiliaryProvider>
        </ViewConfigProvider>,
      );
      expect(await screen.findByText('FakeComponent!'));
    });
  });
});
