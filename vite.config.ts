import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'maplibre-vendor',
              test: /node_modules[\\/]maplibre-gl/,
              priority: 30,
            },
            {
              name: 'three-vendor',
              test: /node_modules[\\/]three/,
              priority: 25,
            },
            {
              name: 'motion-vendor',
              test: /node_modules[\\/]framer-motion/,
              priority: 20,
            },
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|scheduler)/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
})
