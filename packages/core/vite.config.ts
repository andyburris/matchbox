import { resolve } from 'path';
import { defineConfig } from 'vite';
import dts from "vite-plugin-dts";

export default defineConfig({
  plugins: [
    dts({ tsconfigPath: "./tsconfig.json" }),
  ],
  build: {
    lib: {
      entry: {
        'matchbox-wc': resolve(import.meta.dirname, 'src/index.ts'),
        protocols: resolve(import.meta.dirname, 'src/protocols/index.ts'),
      },
      formats: ['es'], // Output standard modern EcmaScript Modules
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    rollupOptions: {
      // Don't bundle lit-html into the library file; let the user's project provide it
      // Use regex to match subpaths from other libraries (e.g. ssr)
      external: [/^lit-html(\/.*)?$/]
    },
    sourcemap: true,
    minify: false // Useful to keep unminified for debugger readability in monorepos
  }
});
