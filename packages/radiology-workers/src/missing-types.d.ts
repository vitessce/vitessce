// The Emscripten codec modules and jpeg-lossless-decoder-js ship without types.

type CodecDecoder = {
  getEncodedBuffer(length: number): Uint8Array;
  decode(): void;
  getDecodedBuffer(): Uint8Array;
  getInterleaveMode?(): number;
  delete(): void;
};

type CodecModuleFactory = (
  options: { wasmBinary: ArrayBuffer },
) => Promise<Record<string, new () => CodecDecoder>>;

declare module '@cornerstonejs/codec-charls/decodewasmjs' {
  const factory: CodecModuleFactory;
  export default factory;
}

declare module '@cornerstonejs/codec-libjpeg-turbo-8bit/decodewasmjs' {
  const factory: CodecModuleFactory;
  export default factory;
}

declare module '@cornerstonejs/codec-openjpeg/decodewasmjs' {
  const factory: CodecModuleFactory;
  export default factory;
}

declare module '@cornerstonejs/codec-openjph/wasmjs' {
  const factory: CodecModuleFactory;
  export default factory;
}

declare module 'jpeg-lossless-decoder-js' {
  export class Decoder {
    decode(
      buffer: ArrayBufferLike, offset: number, length: number, numBytes: number,
    ): Uint8Array<ArrayBuffer> | Uint16Array<ArrayBuffer>;
  }
}
