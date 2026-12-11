// swagger-ui-dist ships no types; only the helper the docs route uses.
declare module 'swagger-ui-dist' {
  /** Absolute path of the package folder, which holds the Swagger UI files. */
  export function absolutePath(): string;
}
