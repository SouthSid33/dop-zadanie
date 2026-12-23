// Основа — пример IndexedDB notes из mdn/learning-area (см. original/).
const list = document.querySelector('ul');
const titleInput = document.querySelector('#title');
const bodyInput = document.querySelector('#body');
const form = document.querySelector('form');
const submitBtn = document.querySelector('form button');
const category = document.querySelector('#category');
const filter = document.querySelector('#filter');
const search = document.querySelector('#search');
const message = document.querySelector('#status');
const empty = document.querySelector('#empty');
let db;
let categories = new Map();
let notes = [];

const openRequest = window.indexedDB.open('tetrad_notes_ci', 2);
openRequest.addEventListener('error', () => {
  message.textContent = 'Не удалось открыть IndexedDB. Разрешите хранение данных сайта.';
});

openRequest.addEventListener('upgradeneeded', e => {
  db = e.target.result;
  const objectStore = db.createObjectStore('notes_os', {keyPath: 'id', autoIncrement: true});
  objectStore.createIndex('title', 'title', {unique: false});
  objectStore.createIndex('body', 'body', {unique: false});
  objectStore.createIndex('categoryId', 'categoryId', {unique: false});
  const groups = db.createObjectStore('categories', {keyPath: 'id'});
  groups.add({id: 1, name: 'Учёба'});
  groups.add({id: 2, name: 'Личное'});
  groups.add({id: 3, name: 'Идеи'});
  groups.add({id: 4, name: 'Данила'});
});

openRequest.addEventListener('success', () => {
  db = openRequest.result;
  db.addEventListener('error', () => {
    message.textContent = 'Ошибка базы данных. Проверьте свободное место и обновите страницу.';
  });
  const request = db.transaction('categories').objectStore('categories').getAll();
  request.onsuccess = () => {
    for (const group of request.result) {
      categories.set(group.id, group.name);
      category.add(new Option(group.name, group.id));
      filter.add(new Option(group.name, group.id));
    }
    displayData();
  };
});

form.addEventListener('submit', addData);
search.addEventListener('input', render);
filter.addEventListener('change', render);
for (const field of [titleInput, bodyInput]) {
  field.addEventListener('input', () => field.setCustomValidity(''));
}

function addData(e) {
  e.preventDefault();
  if (submitBtn.disabled) return;
  for (const field of [titleInput, bodyInput]) {
    if (!field.value.trim()) {
      field.setCustomValidity('Введите текст, а не только пробелы.');
      field.reportValidity();
      return;
    }
  }
  const categoryId = Number(category.value);
  if (!categories.has(categoryId)) return;
  const newItem = {title: titleInput.value.trim(), body: bodyInput.value.trim(),
                   categoryId, createdAt: Date.now()};
  const transaction = db.transaction(['notes_os'], 'readwrite');
  const objectStore = transaction.objectStore('notes_os');
  submitBtn.disabled = true;
  objectStore.add(newItem);
  transaction.addEventListener('complete', () => {
    form.reset();
    filter.value = '';
    search.value = '';
    displayData();
  });
  transaction.onabort = () => { submitBtn.disabled = false; };
}

// Читаем записи от последней к первой, затем применяем фильтры.
function displayData() {
  const objectStore = db.transaction('notes_os').objectStore('notes_os');
  const result = [];
  objectStore.openCursor(null, 'prev').addEventListener('success', e => {
    const cursor = e.target.result;
    if (cursor) {
      result.push(cursor.value);
      cursor.continue();
    } else {
      notes = result;
      render();
      submitBtn.disabled = false;
    }
  });
}

function render() {
  const query = search.value.trim().toLowerCase();
  const shown = notes.filter(n =>
    (!filter.value || n.categoryId === Number(filter.value)) &&
    (n.title.toLowerCase().includes(query) || n.body.toLowerCase().includes(query)));
  list.replaceChildren();
  empty.hidden = notes.length !== 0;
  message.textContent = !notes.length ? 'Пока нет заметок' :
    !shown.length ? 'Ничего не найдено. Измените запрос или категорию.' :
    'Показано ' + shown.length + ' из ' + notes.length;
  for (const note of shown) {
    const listItem = document.createElement('li');
    listItem.dataset.noteId = note.id;
    const top = document.createElement('div');
    top.className = 'top';
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.dataset.id = note.categoryId;
    tag.textContent = categories.get(note.categoryId);
    const date = document.createElement('time');
    date.textContent = new Date(note.createdAt).toLocaleDateString('ru-RU');
    const deleteBtn = document.createElement('button');
    deleteBtn.textContent = 'Удалить';
    deleteBtn.addEventListener('click', () => deleteItem(note.id));
    top.append(tag, date, deleteBtn);
    const h3 = document.createElement('h3');
    const para = document.createElement('p');
    h3.textContent = note.title;
    para.textContent = note.body;
    listItem.append(top, h3, para);
    list.appendChild(listItem);
  }
}

function deleteItem(noteId) {
  if (!window.confirm('Удалить эту заметку?')) return;
  const transaction = db.transaction(['notes_os'], 'readwrite');
  const objectStore = transaction.objectStore('notes_os');
  objectStore.delete(noteId);
  transaction.addEventListener('complete', displayData);
}
