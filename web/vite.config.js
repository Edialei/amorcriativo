import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em desenvolvimento, as chamadas /api e as fotos vão para o servidor Node
const servidor = `http://localhost:${process.env.PORT || 3000}`;

export default defineConfig({
  plugins: [react()],
  // Em unidade de rede mapeada (N:), o realpath troca a letra pelo caminho UNC e quebra a resolução dos arquivos
  resolve: { preserveSymlinks: true },
  server: {
    host: true,
    port: 5173,
    proxy: { '/api': servidor, '/uploads': servidor },
  },
});
