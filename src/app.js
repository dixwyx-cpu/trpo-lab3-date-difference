import { createServer } from 'node:http';
import {
  calculateDaysDifference,
  InputValidationError
} from './date-difference.js';

const MAX_BODY_SIZE = 10 * 1024;
const DATE_DIFFERENCE_PATH = '/api/date-difference';

function sendJson(response, statusCode, data) {
  const body = JSON.stringify(data);
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  response.end(body);
}

class HttpRequestError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

async function readJsonBody(request) {
  const contentType = request.headers['content-type'] ?? '';
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    // Дочитываем входящий поток, чтобы корректно завершить HTTP-запрос.
    request.resume();
    throw new HttpRequestError(
      415,
      'Ожидается тело запроса в формате application/json.'
    );
  }

  const chunks = [];
  let totalSize = 0;

  for await (const chunk of request) {
    totalSize += chunk.length;
    if (totalSize > MAX_BODY_SIZE) {
      request.resume();
      throw new HttpRequestError(413, 'Размер тела запроса превышает 10 КБ.');
    }
    chunks.push(chunk);
  }

  const rawBody = Buffer.concat(chunks).toString('utf8');
  if (rawBody.length === 0) {
    throw new HttpRequestError(400, 'Тело JSON-запроса не должно быть пустым.');
  }

  try {
    return JSON.parse(rawBody);
  } catch {
    throw new HttpRequestError(400, 'Тело запроса содержит некорректный JSON.');
  }
}

async function handleDateDifference(request, response) {
  let body;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    if (error instanceof HttpRequestError) {
      return sendJson(response, error.statusCode, { error: error.message });
    }
    console.error('Ошибка чтения запроса:', error);
    return sendJson(response, 500, { error: 'Внутренняя ошибка сервера.' });
  }

  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return sendJson(response, 400, {
      error: 'Тело запроса должно быть JSON-объектом с полями date1 и date2.'
    });
  }

  try {
    const { date1, date2 } = body;
    const daysDifference = calculateDaysDifference(date1, date2);

    // По условию лабораторной результат выводится на экран сервера.
    console.log(`Получены даты: ${date1} и ${date2}`);
    console.log(`Количество полных дней между датами: ${daysDifference}`);

    return sendJson(response, 200, {
      date1,
      date2,
      daysDifference
    });
  } catch (error) {
    if (error instanceof InputValidationError) {
      return sendJson(response, 400, {
        error: error.message,
        field: error.field
      });
    }

    console.error('Ошибка при вычислении разности дат:', error);
    return sendJson(response, 500, { error: 'Внутренняя ошибка сервера.' });
  }
}

/** Создаёт HTTP-сервер; отдельная функция удобна для автоматического тестирования. */
export function createAppServer() {
  return createServer(async (request, response) => {
    const requestUrl = new URL(request.url ?? '/', 'http://localhost');
    const pathname = requestUrl.pathname;

    if (pathname === '/health') {
      if (request.method !== 'GET') {
        response.setHeader('Allow', 'GET');
        return sendJson(response, 405, { error: 'Для этого адреса разрешён только метод GET.' });
      }
      return sendJson(response, 200, { status: 'ok' });
    }

    if (pathname !== DATE_DIFFERENCE_PATH) {
      return sendJson(response, 404, { error: 'Запрашиваемый endpoint не найден.' });
    }

    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      return sendJson(response, 405, { error: 'Для этого endpoint разрешён только метод POST.' });
    }

    return handleDateDifference(request, response);
  });
}
