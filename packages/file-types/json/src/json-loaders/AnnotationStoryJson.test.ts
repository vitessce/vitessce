import { describe, it, expect } from 'vitest';
import { LoaderResult } from '@vitessce/abstract';
import { JsonLoaderValidationError } from '@vitessce/error';
import AnnotationStoryJsonLoader from './AnnotationStoryJson.js';
import JsonSource from '../JsonSource.js';

const storyFixture = {
  uid: 'story-1',
  title: 'My story',
  frames: [],
};

function createLoader(data: unknown) {
  const params = {
    type: 'annotationStory',
    fileType: 'annotationStory.json',
    url: 'http://example.com/story.json',
  };
  const dataSource = new JsonSource(params);
  // Skip the fetch: the loader only reads the parsed JSON.
  // eslint-disable-next-line no-underscore-dangle
  dataSource._data = data;
  return new AnnotationStoryJsonLoader(dataSource, params);
}

describe('loaders/json-loaders/AnnotationStoryJson', () => {
  it('loads the story as data and as a coordination value', async () => {
    const loader = createLoader(storyFixture);
    const result = await loader.load();
    expect(result).toBeInstanceOf(LoaderResult);
    expect(result.data).toEqual({ annotationStory: storyFixture });
    expect(result.coordinationValues).toEqual({ annotationStory: storyFixture });
    expect(result.url).toEqual('http://example.com/story.json');
  });

  it('returns the same result when loaded more than once', async () => {
    const loader = createLoader(storyFixture);
    const firstResult = await loader.load();
    const secondResult = await loader.load();
    expect(secondResult).toBe(firstResult);
  });

  it('throws when the JSON does not match the annotationStory schema', async () => {
    const loader = createLoader({ title: 'Missing uid and frames' });
    await expect(loader.load()).rejects.toThrow(JsonLoaderValidationError);
  });
});
