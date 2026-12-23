import type { CoordinationScopes, CoordinationScopesBy } from '@vitessce/types';

// The coordination space stores its values as `unknown`, since each coordination type
// has its own value type. The meta-coordination types store coordinationScopes
// and coordinationScopesBy objects: these functions read them with types.

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** The value if it is an object, or an empty object. */
export function asObject(value: unknown): Record<string, unknown> {
  return isPlainObject(value) ? value : {};
}

function isScopeNames(value: unknown): value is string | string[] {
  return typeof value === 'string'
    || (Array.isArray(value) && value.every(v => typeof v === 'string'));
}

/** One or more coordination scope names, as an array. */
export function toScopeArray(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  return Array.isArray(value) ? value.filter(v => typeof v === 'string') : [];
}

/** The coordinationScopes object stored as a metaCoordinationScopes value. */
export function asCoordinationScopes(value: unknown): CoordinationScopes {
  return Object.fromEntries(
    Object.entries(asObject(value)).filter((entry): entry is [string, string | string[]] => (
      isScopeNames(entry[1])
    )),
  );
}

/** The coordinationScopesBy object stored as a metaCoordinationScopesBy value. */
export function asCoordinationScopesBy(value: unknown): CoordinationScopesBy {
  return Object.fromEntries(
    Object.entries(asObject(value)).map(([primaryType, primaryObj]) => ([
      primaryType,
      Object.fromEntries(
        Object.entries(asObject(primaryObj)).map(([secondaryType, secondaryObj]) => ([
          secondaryType,
          asCoordinationScopes(secondaryObj),
        ])),
      ),
    ])),
  );
}

/**
 * The coordination space key for a scope. A view without a scope for a coordination type
 * reads and writes the "undefined" key, since property access converts the scope to a string.
 */
export function scopeKey(scope: string | string[] | undefined): string {
  return String(scope);
}
