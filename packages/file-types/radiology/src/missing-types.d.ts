// Tests import codec .wasm files as data URLs.
declare module '*wasm?inline' {
  const dataUrl: string;
  export default dataUrl;
}
