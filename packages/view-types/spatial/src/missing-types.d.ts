declare module 'short-number' {
  /** Abbreviate a number, such as 1234 to '1.2K'. Numbers below 1000 are returned as is. */
  export default function shortNumber(num: number): string | number;
}
