'use strict';

const LIST_KEY = 'readingList.items';
const FILTER_KEY = 'readingList.filter';
const DRAFT_KEY = 'readingList.draft';
const FILTERS = ['all', 'unread', 'read'];

const form = document.querySelector('#add-form');
const input = document.querySelector('#title-input');
const inputError = document.querySelector('#input-error');
const warning = document.querySelector('#storage-warning');
const list = document.querySelector('#reading-list');
const count = document.querySelector('#total-count');
const emptyState = document.querySelector('#empty-state');
const emptyTitle = document.querySelector('#empty-title');
const emptyDescription = document.querySelector('#empty-description');
const filterButtons = document.querySelectorAll('[data-filter]');

let entries = [];
let filter = 'all';
const warnings = new Set();

function showWarning(message) {
  warnings.add(message);
  warning.textContent = Array.from(warnings).join(' ');
  warning.hidden = false;
}

function validEntries(value) {
  if (!Array.isArray(value)) return false;
  const ids = new Set();
  return value.every((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry) ||
        typeof entry.id !== 'string' || entry.id.trim() === '' || ids.has(entry.id) ||
        typeof entry.title !== 'string' || entry.title.trim() === '' ||
        entry.title !== entry.title.trim() || typeof entry.read !== 'boolean') return false;
    ids.add(entry.id);
    return true;
  });
}

function restore() {
  try {
    const saved = localStorage.getItem(LIST_KEY);
    if (saved !== null) {
      const parsed = JSON.parse(saved);
      if (!validEntries(parsed)) throw new Error('Invalid list');
      entries = parsed;
    }
  } catch (error) {
    entries = [];
    showWarning('Не удалось прочитать список или данные повреждены. Открыт пустой список.');
  }

  try {
    const savedFilter = localStorage.getItem(FILTER_KEY);
    if (FILTERS.includes(savedFilter)) filter = savedFilter;
  } catch (error) {
    showWarning('Не удалось восстановить фильтр. Выбран режим «Все».');
  }

  try {
    input.value = sessionStorage.getItem(DRAFT_KEY) ?? '';
  } catch (error) {
    showWarning('Не удалось восстановить черновик.');
  }
}

function saveList() {
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify(entries));
  } catch (error) {
    showWarning('Не удалось сохранить список. Изменения доступны только в памяти этой страницы.');
  }
}

function saveFilter() {
  try {
    localStorage.setItem(FILTER_KEY, filter);
  } catch (error) {
    showWarning('Не удалось сохранить фильтр. Он действует только на этой странице.');
  }
}

function createId() {
  let id;
  do {
    id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  } while (entries.some((entry) => entry.id === id));
  return id;
}

function render() {
  count.textContent = String(entries.length);
  filterButtons.forEach((button) => {
    const active = button.dataset.filter === filter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });

  const visible = entries.filter((entry) => filter === 'all' || (filter === 'read' ? entry.read : !entry.read));
  list.replaceChildren();
  visible.forEach((entry) => {
    const item = document.createElement('li');
    item.className = `entry${entry.read ? ' is-read' : ''}`;

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'toggle';
    toggle.textContent = entry.read ? '✓' : '';
    toggle.setAttribute('aria-label', `${entry.read ? 'Вернуть к прочтению' : 'Отметить прочитанным'}: ${entry.title}`);
    toggle.setAttribute('aria-pressed', String(entry.read));
    toggle.addEventListener('click', () => {
      entry.read = !entry.read;
      saveList();
      render();
    });

    const title = document.createElement('span');
    title.className = 'entry-title';
    title.textContent = entry.title;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'delete';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Удалить: ${entry.title}`);
    remove.addEventListener('click', () => {
      entries = entries.filter((itemToKeep) => itemToKeep.id !== entry.id);
      saveList();
      render();
    });
    item.append(toggle, title, remove);
    list.append(item);
  });

  emptyState.hidden = visible.length > 0;
  const emptyMessages = {
    all: ['Здесь пока пусто', 'Добавьте первую запись, чтобы ничего не забыть.'],
    unread: ['Всё прочитано', 'Здесь появятся записи, которые ждут своего часа.'],
    read: ['Пока ничего не прочитано', 'Отмечайте прочитанное, и оно появится здесь.']
  };
  [emptyTitle.textContent, emptyDescription.textContent] = emptyMessages[filter];
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const title = input.value.trim();
  if (!title) {
    inputError.textContent = 'Введите название записи.';
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    return;
  }
  inputError.textContent = '';
  input.removeAttribute('aria-invalid');
  entries.push({ id: createId(), title, read: false });
  saveList();
  input.value = '';
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch (error) {
    showWarning('Не удалось удалить сохранённый черновик.');
  }
  render();
  input.focus();
});

input.addEventListener('input', () => {
  inputError.textContent = '';
  input.removeAttribute('aria-invalid');
  try {
    sessionStorage.setItem(DRAFT_KEY, input.value);
  } catch (error) {
    showWarning('Не удалось сохранить черновик. Текст доступен только на этой странице.');
  }
});

filterButtons.forEach((button) => button.addEventListener('click', () => {
  filter = button.dataset.filter;
  saveFilter();
  render();
}));

restore();
render();
