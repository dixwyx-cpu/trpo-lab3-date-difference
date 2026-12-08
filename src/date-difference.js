/**
 * Ошибка входных данных. Такие ошибки возвращаются клиенту с HTTP 400.
 */
export class InputValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.name = 'InputValidationError';
    this.field = field;
  }
}

/**
 * Проверяет строку даты формата ДД.ММ.ГГГГ и преобразует её в номер дня
 * относительно Unix epoch. Используется UTC, поэтому результат не зависит
 * от часового пояса компьютера, на котором запущен сервер.
 *
 * @param {unknown} value значение из JSON-запроса
 * @param {string} field имя поля запроса
 * @returns {{ value: string, dayNumber: number }}
 */
export function parseDate(value, field) {
  if (typeof value !== 'string') {
    throw new InputValidationError(
      `Поле "${field}" должно быть строкой в формате ДД.ММ.ГГГГ.`,
      field
    );
  }

  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value);
  if (!match) {
    throw new InputValidationError(
      `Поле "${field}" должно соответствовать формату ДД.ММ.ГГГГ.`,
      field
    );
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) {
    throw new InputValidationError(
      `Поле "${field}" содержит недопустимую дату.`,
      field
    );
  }

  // setUTCFullYear корректно обрабатывает годы 0001-0099;
  // конструктор Date.UTC для них имеет специальное поведение.
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  // Date автоматически исправляет, например, 31.02 на март.
  // Сравнение компонентов позволяет отклонить такие несуществующие даты.
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new InputValidationError(
      `Поле "${field}" содержит несуществующую календарную дату.`,
      field
    );
  }

  return {
    value,
    dayNumber: Math.floor(date.getTime() / 86_400_000)
  };
}

/**
 * Вычисляет полное количество календарных дней между двумя датами.
 * Порядок дат не влияет на результат: возвращается неотрицательное число.
 */
export function calculateDaysDifference(date1, date2) {
  const first = parseDate(date1, 'date1');
  const second = parseDate(date2, 'date2');

  return Math.abs(second.dayNumber - first.dayNumber);
}
