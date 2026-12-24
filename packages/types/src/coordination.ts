/** A mapping from coordination type to one or more coordination scope names. */
export type CoordinationScopes = Record<string, string | string[]>;

/**
 * A mapping from a primary coordination type to a secondary coordination type
 * to a primary coordination scope name to one or more secondary scope names.
 */
export type CoordinationScopesBy = Record<
  string, Record<string, Record<string, string | string[]>>
>;

/** A mapping from coordination type to coordination scope name to coordination value. */
export type CoordinationSpace = Record<string, Record<string, unknown> | undefined>;
