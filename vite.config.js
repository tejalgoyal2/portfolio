import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import agentLayer from './scripts/agent-layer.mjs'
import edition from './scripts/edition.mjs'

export default defineConfig({
  plugins: [react(), tailwindcss(), agentLayer(), edition()],
  // unit tests only; the browser checks in tests/e2e run under Playwright
  test: { include: ['tests/unit/**/*.test.js'] },
  build: {
    target: 'es2020',
    minify: 'esbuild',
    // the brand marks stay separate files, fetched only when shown, instead of
    // all 136 being inlined into a script that has to be downloaded and parsed
    assetsInlineLimit: (file) => (file.includes('/src/life/brands/') ? false : undefined),
    rollupOptions: {
      output: {
        manualChunks: {
          // (react-dom's own code is in its client file: without it, it goes out again with every change to the page)
          vendor: ['react', 'react-dom', 'react-dom/client', 'scheduler'],
          gsap: ['gsap', 'gsap/ScrollTrigger', 'gsap/SplitText', '@gsap/react', 'lenis'],
        },
      },
    },
  },
})
