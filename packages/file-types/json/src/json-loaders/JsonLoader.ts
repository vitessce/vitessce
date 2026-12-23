import { JsonLoaderValidationError } from '@vitessce/error';
import { AbstractTwoStepLoader, LoaderResult } from '@vitessce/abstract';
import type { z } from '@vitessce/schemas';
import type JsonSource from '../JsonSource.js';

/**
 * A loader of a JSON file that must match a schema.
 * Subclasses set the schema, and convert the JSON in load().
 */
export default abstract class JsonLoader<
  Schema extends z.ZodType,
> extends AbstractTwoStepLoader<JsonSource> {
  /** The schema that the JSON file must match. */
  abstract schema: Schema;

  /** The JSON file contents, after validation. */
  data: z.input<Schema> | undefined;

  /**
   * Fetch the JSON file once, and validate it.
   * @returns The JSON as it is in the file: the schema only checks it.
   * @throws JsonLoaderValidationError when the JSON does not match the schema.
   */
  async getSourceData(): Promise<LoaderResult<z.input<Schema>>> {
    if (this.data === undefined) {
      const json = await this.dataSource.loadJson();
      this.validate(json);
      this.data = json;
    }
    return new LoaderResult(this.data, this.url);
  }

  /**
   * Check JSON against the schema.
   * @param json The JSON.
   * @throws JsonLoaderValidationError when the JSON does not match the schema.
   */
  validate(json: unknown): asserts json is z.input<Schema> {
    const result = this.schema.safeParse(json);
    if (!result.success) {
      throw new JsonLoaderValidationError(result.error.message);
    }
  }
}
