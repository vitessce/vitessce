/* eslint-disable camelcase */
import { z } from 'zod';
import { gte as semverGte } from 'semver';
import { OldCoordinationType } from '@vitessce/constants';
import { SCHEMA_HANDLERS, latestConfigSchema, AnyVersionConfig } from './previous-config-meta.js';

export function configSchemaToVersion<T extends z.ZodTypeAny>(zodSchema: T): string {
  return ((zodSchema as unknown) as z.ZodObject<{ version: z.ZodLiteral<string> }>)
    .shape.version.value;
}

export const VERSIONED_CONFIG_SCHEMAS: Record<string, z.ZodTypeAny> = {
  ...Object.fromEntries(SCHEMA_HANDLERS.map(([zodSchema]) => {
    // eslint-disable-next-line no-underscore-dangle
    const version = configSchemaToVersion(zodSchema);
    return [version, zodSchema];
  })),
  [latestConfigSchema.shape.version.value]: latestConfigSchema,
};

/**
 * Check for deprecated coordination types.
 * @param {object} config The parsed config.
 * @param ctx The Zod refinement context.
 */
function refineCoordinationTypes(config: AnyVersionConfig, ctx: z.RefinementCtx) {
  if ('version' in config) {
    const version = config?.version;
    const deprecatedCoordinationTypes = Object.entries(OldCoordinationType)
      .filter(([prevConstant, v]) => semverGte(version, v[2]))
      .map(([prevConstant]) => prevConstant);
    deprecatedCoordinationTypes.forEach((prevConstant) => {
      const newTypeName = (OldCoordinationType as Record<string, string[]>)[prevConstant][3];
      const prevName = (OldCoordinationType as Record<string, string[]>)[prevConstant][0];
      if (
        'coordinationSpace' in config
        && typeof config.coordinationSpace === 'object'
        && config.coordinationSpace !== null
        && prevName in config.coordinationSpace
      ) {
        ctx.addIssue({
          code: 'custom',
          message: `The coordination type ${prevName} was changed to ${newTypeName} in view config schema version ${version}`,
          path: ['coordinationSpace', prevName],
        });
      }
      // TODO: check config.layout[].coordinationScopes also?
    });
  }
}

// Run upgrade, then parse against the latest schema built against the registered plugins.
export function upgradeAndParse(
  config: unknown,
  onConfigUpgrade: (
    (prevConfig: AnyVersionConfig, nextConfig: AnyVersionConfig) => void
  ) | null = null,
): z.infer<typeof latestConfigSchema> {
  const isObject = typeof config === 'object' && config !== null;
  const version = isObject && 'version' in config ? config.version : undefined;
  // If this is the latest schema version, then no upgrading required.
  if (version === latestConfigSchema.shape.version.value) {
    return latestConfigSchema.parse(config);
  }
  // Otherwise, do an upgrade (potentially multiple).
  // eslint-disable-next-line no-underscore-dangle
  const versions: string[] = SCHEMA_HANDLERS.map(([zodSchema]) => configSchemaToVersion(zodSchema));
  if (typeof version === 'string' && versions.includes(version)) {
    const versionIndex = versions.indexOf(version);
    let upgradable = SCHEMA_HANDLERS[versionIndex][0];
    SCHEMA_HANDLERS.slice(versionIndex, SCHEMA_HANDLERS.length).forEach((versionInfo) => {
      upgradable = upgradable
        .superRefine((prevConfig, ctx) => refineCoordinationTypes(
          prevConfig as AnyVersionConfig, ctx,
        ))
        .transform((parsedConfig) => {
          // The schema of each handler parses a config of its own version.
          const prevConfig = parsedConfig as AnyVersionConfig;
          const nextConfig = versionInfo[1](prevConfig);
          if (typeof onConfigUpgrade === 'function') {
            onConfigUpgrade(prevConfig, nextConfig);
          }
          return nextConfig;
        });
    });
    upgradable = upgradable.pipe(latestConfigSchema);
    return upgradable.parse(config) as z.infer<typeof latestConfigSchema>;
  }
  if (isObject && !('version' in config)) {
    throw new Error('Missing version');
  }
  throw new Error('Config version was not recognized');
}
