/* eslint-disable import/no-extraneous-dependencies */
import { LayerExtension } from '@deck.gl/core';
import type { Layer } from '@deck.gl/core';
import module from './shader-module.js';

export default class SelectionExtension extends LayerExtension {
  static extensionName = 'SelectionExtension';

  // eslint-disable-next-line class-methods-use-this
  getShaders() {
    return {
      modules: [module],
    };
  }

  initializeState(this: Layer) {
    const attributeManager = this.getAttributeManager();
    if (attributeManager) {
      attributeManager.add({
        isSelected: {
          size: 1,
          // Instanced for ScatterplotLayer, per-vertex for PolygonLayer fills.
          stepMode: 'dynamic',
          transition: true,
          accessor: 'getCellIsSelected',
          defaultValue: 1,
        },
      });
    }
  }
}
