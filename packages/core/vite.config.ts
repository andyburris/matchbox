import { resolve } from 'path';
import { defineConfig } from 'vite';
import dts from "vite-plugin-dts";

export default defineConfig({
  plugins: [
    dts({ tsconfigPath: "./tsconfig.json" }),
  ],
  build: {
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      formats: ['es'], // Output standard modern EcmaScript Modules
      fileName: () => 'matchbox-wc.js',
    },
    rollupOptions: {
      // Don't bundle lit-html or protocols into the library file; let the user's project provide them
      // Use regex to match subpaths from other libraries (e.g. ssr)
      external: [/^lit-html(\/.*)?$/, /^@matchbox-wc\/protocols$/]
    },
    sourcemap: true,
    minify: false // Useful to keep unminified for debugger readability in monorepos
  }
});
