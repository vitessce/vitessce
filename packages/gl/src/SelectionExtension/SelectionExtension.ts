/* eslint-disable import/no-extraneous-dependencies */
import { LayerExtension } from '@deck.gl/core';
import module from './shader-module.js';

export default class SelectionExtension extends LayerExtension {
  // eslint-disable-next-line class-methods-use-this
  getShaders() {
    return {
      modules: [module],
    };
  }

  initializeState() {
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

  getAttributeManager() {
    throw new Error('Method not implemented.');
  }
}

SelectionExtension.extensionName = 'SelectionExtension';
