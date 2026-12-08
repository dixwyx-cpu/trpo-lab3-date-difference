#!/usr/bin/env bash
set -u

failures=0
check_command() {
  local name="$1"
  local command_name="$2"
  if command -v "$command_name" >/dev/null 2>&1; then
    printf 'OK   %-20s %s\n' "$name" "$(command -v "$command_name")"
  else
    printf 'FAIL %-20s команда не найдена\n' "$name"
    failures=$((failures + 1))
  fi
}

check_command "Git" git
check_command "Bash" bash
check_command "Node.js" node
check_command "npm" npm
check_command "PostgreSQL client" psql
check_command "PostgreSQL readiness" pg_isready
check_command "GitHub CLI" gh

if [[ -d "/Applications/Visual Studio Code.app" ]]; then
  echo "OK   Visual Studio Code   /Applications/Visual Studio Code.app"
elif command -v code >/dev/null 2>&1; then
  echo "OK   Visual Studio Code   $(command -v code)"
else
  echo "FAIL Visual Studio Code   приложение не найдено"
  failures=$((failures + 1))
fi

if command -v pg_isready >/dev/null 2>&1 && pg_isready >/dev/null 2>&1; then
  echo "OK   PostgreSQL server    сервер отвечает на подключения"
else
  echo "FAIL PostgreSQL server    сервер не отвечает или не установлен"
  failures=$((failures + 1))
fi

if command -v node >/dev/null 2>&1; then
  node -e "const major = Number(process.versions.node.split('.')[0]); if (major < 22) { console.error('Требуется Node.js 22 или новее.'); process.exit(1); } console.log('OK   Node.js version      ' + process.version);" || failures=$((failures + 1))
fi

if [[ "$failures" -gt 0 ]]; then
  printf '\nПроверка завершена: проблем обнаружено — %s.\n' "$failures"
  exit 1
fi

printf '\nПроверка завершена: все необходимые инструменты доступны.\n'
