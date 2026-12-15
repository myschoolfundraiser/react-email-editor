import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: {
        editor: 'index.tsx',
        emailBrowser: 'emailBrowser.ts',
        emailServer: 'emailServer.ts',
      },
      formats: ['es'],
      fileName: (_, name) => name + '.js',
    },
    rollupOptions: {
      external: [
        'sanitize-html',
        'react',
        'react/jsx-runtime',
        'react-dom',
        'react-dom/client',
        'lucide-react',
      ],
    },
  },
  css: {
    postcss: {
      plugins: [
        {
          postcssPlugin: 'scope-editor',
          Rule(rule) {
            if (!rule.source.input.file?.endsWith('/campaign/styles.css')) return;
            rule.selectors = rule.selectors.map((s) =>
              s.startsWith('.msf-editor') ? s : '.msf-editor ' + s,
            );
          },
        },
      ],
    },
  },
});
