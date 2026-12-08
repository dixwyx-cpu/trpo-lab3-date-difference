#!/usr/bin/env bash
set -euo pipefail

# Установка инструментов лабораторной работы на macOS.
# Homebrew устанавливается отдельно по официальной инструкции, если его нет.

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "Этот сценарий предназначен только для macOS." >&2
  exit 1
fi

if ! command -v brew >/dev/null 2>&1; then
  cat >&2 <<'MESSAGE'
Homebrew не найден.
Сначала установите его по официальной инструкции:
https://brew.sh/
Затем откройте новое окно Terminal и повторно запустите:
  bash scripts/setup-macos.sh
MESSAGE
  exit 1
fi

echo "[1/4] Установка Git, Bash, Node.js, PostgreSQL и GitHub CLI..."
brew update
brew install git bash node postgresql gh

echo "[2/4] Установка Visual Studio Code..."
brew install --cask visual-studio-code

echo "[3/4] Запуск PostgreSQL..."
brew services start postgresql

ready=0
for attempt in {1..30}; do
  if pg_isready >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done

if [[ "$ready" -ne 1 ]]; then
  echo "PostgreSQL установлен, но сервер не перешёл в состояние ready." >&2
  echo "Проверьте состояние командой: brew services list" >&2
  exit 1
fi

echo "[4/4] Создание учебной базы и проверка инструментов..."
if ! psql postgres -tAc "SELECT 1 FROM pg_database WHERE datname='trpo_lab3'" | grep -qx '1'; then
  createdb trpo_lab3
fi

printf '\nВерсии установленных инструментов:\n'
git --version
bash --version | head -n 1
node --version
npm --version
psql --version
pg_isready

printf '\nПроверка учебной базы данных:\n'
psql -d trpo_lab3 -c 'SELECT current_database() AS database_name, current_user AS database_user;'

if [[ -d "/Applications/Visual Studio Code.app" ]]; then
  echo "Visual Studio Code: приложение найдено в /Applications."
else
  echo "Visual Studio Code: проверьте наличие приложения в /Applications." >&2
fi

cat <<'MESSAGE'

Установка завершена.
Откройте каталог проекта в Visual Studio Code и выполните:
  npm test
  npm start

Примечание: Git Bash — оболочка из Git for Windows. На macOS установлены Git
и GNU Bash отдельно; запуск Bash выполняется командой `bash` в Terminal.
MESSAGE
