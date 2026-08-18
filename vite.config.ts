import { defineConfig } from "vite";

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 2300,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("@dimforge/rapier")) return "physics";
          if (id.includes("node_modules/three")) return "three";
          return undefined;
        }
      }
    }
  }
});
