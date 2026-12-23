import { configs, publicConfigs, configStores, configPages } from '@vitessce/example-configs';
import { configsWithPlugins as pluginConfigs, pluginProps } from '@vitessce/example-plugins';
import type { ComponentType } from 'react';

type DemoConfig = Record<string, unknown> & { name?: string; description?: string };

export type DemoConfigListItem = { id: string; name?: string; description?: string };

const configsWithPlugins: Record<string, DemoConfig> = {
  ...configs,
  ...pluginConfigs,
};
const pluginPropsById: Record<string, Record<string, unknown>> = pluginProps;
const storesById: Record<string, Record<string, unknown>> = configStores;
const pagesById: Record<string, ComponentType> = configPages;

export function listConfigs(showAll: boolean): DemoConfigListItem[] {
  return Object.entries(configsWithPlugins).filter(
    entry => showAll || publicConfigs.includes(entry[0]),
  ).map(
    ([id, config]) => ({
      id,
      name: config.name,
      description: config.description,
    }),
  );
}

export function getConfig(id: string): DemoConfig | undefined {
  return configsWithPlugins[id];
}

export function getPlugins(id: string) {
  return pluginPropsById[id] || {};
}

export function getStores(id: string): Record<string, unknown> | undefined {
  return storesById[id];
}

export function getPage(id: string): ComponentType | undefined {
  return pagesById[id];
}
