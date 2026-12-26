import {defineConfig} from 'vite';
import {tanstackStart} from '@tanstack/react-start/plugin/vite';
import {nitro} from 'nitro/vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  server: {port: 3000},
  // nitro() builds a deployable server bundle and, on Vercel, writes the
  // .vercel/output (Build Output API) directory that serves SSR + API routes.
  plugins: [tanstackStart(), nitro(), react(), tailwind()],
});
