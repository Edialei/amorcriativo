import { config, exigirConfig } from './config.js';

try {
  exigirConfig();
} catch (erro) {
  console.error(erro.message);
  process.exit(1);
}

const { criarApp } = await import('./app.js');
const { migrar } = await import('./migrate.js');

// Garante que o banco está atualizado antes de aceitar pedidos
await migrar({ silencioso: true });

criarApp().listen(config.porta, '0.0.0.0', () => {
  console.log(`Amor Criativo PE rodando em http://localhost:${config.porta}`);
});
