import { FileType } from '@vitessce/constants-internal';
import {
  JsonLoaderValidationError,
} from '@vitessce/error';
import {
  AbstractTwoStepLoader,
  LoaderResult,
} from '@vitessce/abstract';

import { obsSetsSchema, rasterJsonSchema as rasterSchema } from '@vitessce/schemas';
import { cellsSchema } from '../legacy-loaders/schemas/cells.js';
import { moleculesSchema } from '../legacy-loaders/schemas/molecules.js';
import { neighborhoodsSchema } from '../legacy-loaders/schemas/neighborhoods.js';

const fileTypeToSchema = {
  [FileType.CELLS_JSON]: cellsSchema,
  [FileType.MOLECULES_JSON]: moleculesSchema,
  [FileType.NEIGHBORHOODS_JSON]: neighborhoodsSchema,
  [FileType.RASTER_JSON]: rasterSchema,
  [FileType.CELL_SETS_JSON]: obsSetsSchema,
};

export default class JsonLoader extends AbstractTwoStepLoader {
  dataSource: any;

  data: any;

  schema: import('zod').ZodRecord<import('zod').ZodString, import('zod').ZodObject<{ xy: import('zod').ZodOptional<import('zod').ZodArray<import('zod').ZodNumber>>; genes: import('zod').ZodOptional<import('zod').ZodRecord<import('zod').ZodString, import('zod').ZodNumber>>; factors: import('zod').ZodOptional<import('zod').ZodRecord<import('zod').ZodString, import('zod').ZodString>>; poly: import('zod').ZodOptional<import('zod').ZodArray<import('zod').ZodArray<import('zod').ZodNumber>>>; mappings: import('zod').ZodOptional<import('zod').ZodRecord<import('zod').ZodString, import('zod').ZodArray<import('zod').ZodNumber>>>; }, import('zod/v4/core').$strict>> | import('zod').ZodRecord<import('zod').ZodString, import('zod').ZodArray<import('zod').ZodArray<import('zod').ZodNumber>>> | import('zod').ZodRecord<import('zod').ZodString, import('zod').ZodObject<{ poly: import('zod').ZodArray<import('zod').ZodArray<import('zod').ZodNumber>>; }, import('zod/v4/core').$strict>> | import('zod').ZodObject<{ schemaVersion: import('zod').ZodLiteral<'0.0.2'>; usePhysicalSizeScaling: import('zod').ZodOptional<import('zod').ZodBoolean>; renderLayers: import('zod').ZodOptional<import('zod').ZodArray<import('zod').ZodString>>; images: import('zod').ZodArray<import('zod').ZodObject<{ name: import('zod').ZodString; url: import('zod').ZodString; type: import('zod').ZodString; metadata: import('zod').ZodOptional<import('zod').ZodObject<{ dimensions: import('zod').ZodOptional<import('zod').ZodArray<import('zod').ZodObject<{ field: import('zod').ZodString; type: import('zod').ZodEnum<{ quantitative: 'quantitative'; nominal: 'nominal'; ordinal: 'ordinal'; temporal: 'temporal'; }>; values: import('zod').ZodNullable<import('zod').ZodArray<import('zod').ZodString>>; }, import('zod/v4/core').$strip>>>; isPyramid: import('zod').ZodOptional<import('zod').ZodBoolean>; transform: import('zod').ZodOptional<import('zod').ZodUnion<readonly [import('zod').ZodObject<{ scale: import('zod').ZodNumber; translate: import('zod').ZodObject<{ y: import('zod').ZodNumber; x: import('zod').ZodNumber; }, import('zod/v4/core').$strip>; }, import('zod/v4/core').$strip>, import('zod').ZodObject<{ matrix: import('zod').ZodArray<import('zod').ZodNumber>; }, import('zod/v4/core').$strip>]>>; isBitmask: import('zod').ZodOptional<import('zod').ZodBoolean>; omeTiffOffsetsUrl: import('zod').ZodOptional<import('zod').ZodString>; }, import('zod/v4/core').$strip>>; requestInit: import('zod').ZodOptional<import('zod').ZodObject<{ method: import('zod').ZodOptional<import('zod').ZodString>; headers: import('zod').ZodOptional<import('zod').ZodRecord<import('zod').ZodString, import('zod').ZodAny>>; body: import('zod').ZodOptional<import('zod').ZodString>; mode: import('zod').ZodOptional<import('zod').ZodString>; credentials: import('zod').ZodOptional<import('zod').ZodString>; cache: import('zod').ZodOptional<import('zod').ZodString>; redirect: import('zod').ZodOptional<import('zod').ZodString>; referrer: import('zod').ZodOptional<import('zod').ZodString>; integrity: import('zod').ZodOptional<import('zod').ZodString>; }, import('zod/v4/core').$strip>>; }, import('zod/v4/core').$strip>>; }, import('zod/v4/core').$strip> | import('zod').ZodPipe<import('zod').ZodUnion<readonly [import('zod').ZodObject<{ version: import('zod').ZodLiteral<'0.1.3'>; tree: import('zod').ZodArray<import('zod').ZodType<{ name: string; color?: number[] | undefined; } & { children: Array<({ name: string; color?: number[] | undefined; } & /* elided */ any) | { name: string; set: [string, number | null][]; color?: number[] | undefined; }>; }, unknown, import('zod/v4/core').$ZodTypeInternals<{ name: string; color?: number[] | undefined; } & { children: Array<({ name: string; color?: number[] | undefined; } & /* elided */ any) | { name: string; set: [string, number | null][]; color?: number[] | undefined; }>; }, unknown>>>; }, import('zod/v4/core').$strip>, import('zod').ZodObject<{ version: import('zod').ZodLiteral<'0.1.2'>; tree: import('zod').ZodArray<import('zod').ZodType<{ name: string; color?: number[] | undefined; } & { children: Array<({ name: string; color?: number[] | undefined; } & /* elided */ any) | { name: string; set: string[]; color?: number[] | undefined; }>; }, unknown, import('zod/v4/core').$ZodTypeInternals<{ name: string; color?: number[] | undefined; } & { children: Array<({ name: string; color?: number[] | undefined; } & /* elided */ any) | { name: string; set: string[]; color?: number[] | undefined; }>; }, unknown>>>; }, import('zod/v4/core').$strip>]>, import('zod').ZodTransform<{ version: '0.1.3'; tree: ({ name: string; color?: number[] | undefined; } & { children: Array<({ name: string; color?: number[] | undefined; } & /* elided */ any) | { name: string; set: [string, number | null][]; color?: number[] | undefined; }>; })[]; }, { version: '0.1.3'; tree: ({ name: string; color?: number[] | undefined; } & { children: Array<({ name: string; color?: number[] | undefined; } & /* elided */ any) | { name: string; set: [string, number | null][]; color?: number[] | undefined; }>; })[]; } | { version: '0.1.2'; tree: ({ name: string; color?: number[] | undefined; } & { children: Array<({ name: string; color?: number[] | undefined; } & /* elided */ any) | { name: string; set: string[]; color?: number[] | undefined; }>; })[]; }>>;

  constructor(dataSource, params) {
    super(dataSource, params);

    const { fileType } = params;
    this.schema = fileTypeToSchema[fileType];
  }

  async load() {
    const { url } = this;
    if (this.data) {
      return this.data;
    }
    this.data = await this.dataSource.loadJson();
    const [valid, reason] = this.validate(this.data);
    if (valid) {
      return new LoaderResult(this.data, url);
    }
    throw new JsonLoaderValidationError(reason);
  }

  validate(data) {
    const { schema } = this;
    if (!schema) {
      return [true, null];
    }
    const result = schema.safeParse(data);
    const valid = result.success;
    let failureReason;
    if (!valid) {
      failureReason = result.error.message;
    }
    return [valid, failureReason];
  }
}
