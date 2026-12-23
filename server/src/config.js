import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Variáveis já definidas no ambiente têm prioridade sobre o arquivo .env
try {
  process.loadEnvFile(path.join(raiz, '.env'));
} catch {
  // sem .env: usa só o ambiente
}

export const config = {
  raiz,
  uploads: path.join(raiz, 'server', 'uploads'),
  web: path.join(raiz, 'web', 'dist'),
  porta: Number(process.env.PORT || 3000),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  cookieSeguro: process.env.COOKIE_SECURE === 'true',
  adminPin: process.env.ADMIN_PIN,
};

export function exigirConfig() {
  const faltando = [];
  if (!config.databaseUrl) faltando.push('DATABASE_URL');
  if (!config.jwtSecret || config.jwtSecret.length < 16) faltando.push('JWT_SECRET (mínimo 16 caracteres)');
  if (faltando.length) {
    throw new Error(`Configure no arquivo .env: ${faltando.join(', ')}. Veja o .env.example.`);
  }
}
