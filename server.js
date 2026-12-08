import { createAppServer } from './src/app.js';

const PORT = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('Переменная PORT должна быть целым числом от 1 до 65535.');
}

const server = createAppServer();
server.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
  console.log('Проверка состояния: GET /health');
  console.log('Рабочий endpoint: POST /api/date-difference');
});

function stopServer(signal) {
  console.log(`\nПолучен сигнал ${signal}. Завершение работы сервера...`);
  server.close((error) => {
    if (error) {
      console.error('Ошибка при остановке сервера:', error);
      process.exitCode = 1;
    }
  });
}

process.on('SIGINT', () => stopServer('SIGINT'));
process.on('SIGTERM', () => stopServer('SIGTERM'));
