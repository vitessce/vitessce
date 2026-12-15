import { LoaderResult } from '@vitessce/abstract';
import { annotationStoryObj } from '@vitessce/schemas';
import type { z } from '@vitessce/schemas';
import JsonLoader from './JsonLoader.js';

type AnnotationStoryJsonData = { annotationStory: z.input<typeof annotationStoryObj> };

export default class AnnotationStoryJsonLoader extends JsonLoader<typeof annotationStoryObj> {
  schema = annotationStoryObj;

  cachedResult: LoaderResult<AnnotationStoryJsonData> | undefined;

  async load(): Promise<LoaderResult<AnnotationStoryJsonData>> {
    // Return the same result object on each call.
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const { data: annotationStory, url } = await this.getSourceData();
    // The story is provided as an initial coordination value.
    // It is only set when the coordination space value is null,
    // via initCoordinationSpace in the data hook.
    const coordinationValues = {
      annotationStory,
    };
    this.cachedResult = new LoaderResult({ annotationStory }, url, coordinationValues);
    return this.cachedResult;
  }
}
