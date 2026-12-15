import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  build: {
    emptyOutDir: false,
    lib: { entry: 'index.tsx', formats: ['es'], fileName: () => 'editor.js' },
    rollupOptions: {
      external: ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', 'lucide-react'],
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
