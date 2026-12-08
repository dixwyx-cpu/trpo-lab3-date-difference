#!/usr/bin/env bash
set -euo pipefail

REPO_NAME="${1:-trpo-lab3-date-difference}"

if ! command -v gh >/dev/null 2>&1; then
  echo "GitHub CLI не найден. Установите его: brew install gh" >&2
  exit 1
fi

if ! gh auth status >/dev/null 2>&1; then
  echo "Сначала авторизуйтесь в GitHub командой: gh auth login" >&2
  exit 1
fi

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git init -b main
fi

# Не требуем от студента вручную угадывать служебный GitHub noreply-адрес.
if ! git config user.name >/dev/null 2>&1; then
  git config user.name "Петкун Д. А."
fi
if ! git config user.email >/dev/null 2>&1; then
  noreply_email="$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')"
  if [[ -z "$noreply_email" ]]; then
    echo "Не удалось получить GitHub noreply email. Настройте git config user.email вручную." >&2
    exit 1
  fi
  git config user.email "$noreply_email"
fi

branch="$(git branch --show-current)"
if [[ -z "$branch" ]]; then
  git checkout -b main
  branch="main"
fi

git add .
if ! git diff --cached --quiet; then
  git commit -m "Реализация лабораторной работы № 3"
fi

if git remote get-url origin >/dev/null 2>&1; then
  echo "Обнаружен origin: $(git remote get-url origin)"
  git push -u origin "$branch"
else
  gh repo create "$REPO_NAME" --public --source=. --remote=origin --push
fi

echo
echo "Публичный репозиторий: $(gh repo view --json url -q .url)"
