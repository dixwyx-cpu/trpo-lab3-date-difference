import { createInterface } from 'node:readline';
import { stdin, stdout } from 'node:process';

const API_URL = process.env.API_URL ?? 'http://localhost:3000/api/date-difference';
const readline = createInterface({
  input: stdin,
  output: stdout,
  terminal: Boolean(stdin.isTTY)
});

try {
  console.log('Расчёт количества дней между двумя датами');
  console.log('Формат ввода: ДД.ММ.ГГГГ\n');

  const enteredLines = [];
  stdout.write('Введите первую дату: ');

  for await (const line of readline) {
    enteredLines.push(line);
    if (enteredLines.length === 1) {
      stdout.write('Введите вторую дату: ');
    }
    if (enteredLines.length === 2) {
      break;
    }
  }
  readline.close();

  if (enteredLines.length < 2) {
    throw new Error('Необходимо ввести две даты.');
  }

  const [date1, date2] = enteredLines;
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date1, date2 })
  });

  const result = await response.json();
  if (!response.ok) {
    console.error(`\nОшибка (${response.status}): ${result.error}`);
    if (result.field) {
      console.error(`Проверьте поле: ${result.field}`);
    }
    process.exitCode = 1;
  } else {
    console.log(`\nПервая дата: ${result.date1}`);
    console.log(`Вторая дата: ${result.date2}`);
    console.log(`Количество полных дней: ${result.daysDifference}`);
  }
} catch (error) {
  console.error('\nНе удалось выполнить запрос. Проверьте ввод и доступность сервера.');
  console.error(`Подробности: ${error.message}`);
  process.exitCode = 1;
} finally {
  readline.close();
}
