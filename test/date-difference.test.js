import assert from 'node:assert/strict';

// Последовательный тестовый запускатель: не создаёт дочерние процессы и
// исключает нестабильность протокола node:test при выводе логов HTTP-сервера.
const testCases = [];
function test(name, run) {
  testCases.push({ name, run });
}
import { once } from 'node:events';
import { createAppServer } from '../src/app.js';
import {
  calculateDaysDifference,
  InputValidationError,
  parseDate
} from '../src/date-difference.js';

// Проверки календарной логики.
test('обычный интервал внутри одного месяца', () => {
  assert.equal(calculateDaysDifference('01.01.2024', '10.01.2024'), 9);
});

test('переход через високосный день', () => {
  assert.equal(calculateDaysDifference('28.02.2024', '01.03.2024'), 2);
});

test('одинаковые даты дают ноль', () => {
  assert.equal(calculateDaysDifference('12.12.2025', '12.12.2025'), 0);
});

test('обратный порядок дат даёт неотрицательный результат', () => {
  assert.equal(calculateDaysDifference('10.01.2024', '01.01.2024'), 9);
});

test('1900 год не является високосным', () => {
  assert.equal(calculateDaysDifference('28.02.1900', '01.03.1900'), 1);
});

test('2000 год является високосным', () => {
  assert.equal(calculateDaysDifference('28.02.2000', '01.03.2000'), 2);
});

test('корректно обрабатываются ранние четырёхзначные годы', () => {
  assert.equal(calculateDaysDifference('01.01.0001', '02.01.0001'), 1);
});

test('неверный формат отклоняется', () => {
  assert.throws(() => parseDate('2024-01-01', 'date1'), InputValidationError);
});

test('несуществующая календарная дата отклоняется', () => {
  assert.throws(() => parseDate('31.02.2024', 'date1'), InputValidationError);
});

test('29 февраля в невисокосном году отклоняется', () => {
  assert.throws(() => parseDate('29.02.2023', 'date1'), InputValidationError);
});

test('нулевой год отклоняется', () => {
  assert.throws(() => parseDate('01.01.0000', 'date1'), InputValidationError);
});

async function withServer(run) {
  const server = createAppServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

// Интеграционные проверки фактического HTTP endpoint.
test('HTTP endpoint возвращает вычисленную разность', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/date-difference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date1: '01.01.2024', date2: '10.01.2024' })
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      date1: '01.01.2024',
      date2: '10.01.2024',
      daysDifference: 9
    });
  });
});

test('HTTP endpoint отклоняет отсутствующую дату', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/date-difference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date1: '01.01.2024' })
    });

    assert.equal(response.status, 400);
    assert.equal((await response.json()).field, 'date2');
  });
});

test('HTTP endpoint отклоняет запрос не в JSON', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/date-difference`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: '01.01.2024;10.01.2024'
    });
    assert.equal(response.status, 415);
  });
});

test('HTTP endpoint отклоняет несуществующую дату', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/date-difference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date1: '31.02.2024', date2: '01.03.2024' })
    });
    assert.equal(response.status, 400);
  });
});

test('health endpoint доступен', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok' });
  });
});

test('неизвестный адрес возвращает 404', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/unknown`);
    assert.equal(response.status, 404);
  });
});


test('HTTP endpoint отклоняет некорректный JSON', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/date-difference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{date1:01.01.2024}'
    });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /некорректный JSON/i);
  });
});

test('HTTP endpoint отклоняет слишком большое тело запроса', async () => {
  await withServer(async (baseUrl) => {
    const largeValue = 'x'.repeat(11 * 1024);
    const response = await fetch(`${baseUrl}/api/date-difference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date1: largeValue, date2: '01.01.2024' })
    });
    assert.equal(response.status, 413);
  });
});

test('HTTP endpoint отклоняет массив вместо JSON-объекта', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/date-difference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(['01.01.2024', '10.01.2024'])
    });
    assert.equal(response.status, 400);
  });
});

test('HTTP endpoint отклоняет пустое тело запроса', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/date-difference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: ''
    });
    assert.equal(response.status, 400);
  });
});

test('HTTP endpoint сообщает о недопустимом методе', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/date-difference`, { method: 'GET' });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'POST');
  });
});

test('границы поддерживаемого диапазона лет обрабатываются корректно', () => {
  assert.equal(calculateDaysDifference('01.01.9999', '31.12.9999'), 364);
  assert.equal(calculateDaysDifference('01.01.0001', '31.12.9999'), 3652058);
});

test('пробелы вокруг даты не допускаются', () => {
  assert.throws(() => parseDate(' 01.01.2024', 'date1'), InputValidationError);
  assert.throws(() => parseDate('10.01.2024 ', 'date2'), InputValidationError);
});

test('HTTP endpoint принимает application/json с charset', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/date-difference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ date1: '01.01.2024', date2: '10.01.2024' })
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).daysDifference, 9);
  });
});

test('HTTP endpoint отклоняет null вместо строки даты', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/date-difference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date1: null, date2: '10.01.2024' })
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).field, 'date1');
  });
});


let passed = 0;
let failed = 0;
for (const { name, run } of testCases) {
  try {
    await run();
    passed += 1;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`✗ ${name}`);
    console.error(error?.stack ?? error);
  }
}

console.log(`\nИтог: ${passed} из ${testCases.length} проверок успешно; ошибок: ${failed}.`);
if (failed > 0) process.exitCode = 1;
