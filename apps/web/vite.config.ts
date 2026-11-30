import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": "http://localhost:3000", "/socket.io": { target: "http://localhost:3000", ws: true }, "/downloads": "http://localhost:3000" } },
  build: {
    outDir: "../../dist/web", emptyOutDir: true,
    rollupOptions:{output:{manualChunks(id){
      if(id.includes("node_modules/zod/")||id.includes("node_modules/tldts"))return "validation";
      if(id.includes("node_modules/react/")||id.includes("node_modules/react-dom/")||id.includes("node_modules/scheduler/"))return "react";
    }}}
  }
});
