import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    // TensorFlow.js is large; split it out so the app shell paints first.
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: (id) => (id.includes("@tensorflow") ? "tfjs" : undefined),
      },
    },
  },
});
