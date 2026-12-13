import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Prevent a dev-server reload during the first lazy export.
  optimizeDeps: { include: ['pdf-lib', '@pdf-lib/fontkit', 'docx', 'pdfjs-dist', 'mammoth', '@zip.js/zip.js'] }
})
