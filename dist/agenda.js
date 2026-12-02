// Referencias a la interfaz y configuración de la agenda.
const storageKey = 'agenda-eventos-v1';
const form = document.querySelector('#event-form');
const list = document.querySelector('#events');
const empty = document.querySelector('#empty');
const statusMessage = document.querySelector('#status');
const titleInput = form.elements.namedItem('title');
const dateFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long' });
const eventByItem = new WeakMap();
let events = [];
let drag = null;

// Recupera los eventos guardados al abrir la página.
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (Array.isArray(saved)) {
    // Los registros anteriores se mostraban en orden cronológico.
    events = saved.sort((first, second) =>
      (first.date ?? '9999').localeCompare(second.date ?? '9999') ||
      (first.time ?? '').localeCompare(second.time ?? '')
    );
  } else if (Array.isArray(saved?.events)) {
    events = saved.events;
  }
} catch {
  statusMessage.textContent = 'No se pudieron cargar los eventos guardados.';
}

function saveEvents(success, failure) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ events }));
    statusMessage.textContent = success;
  } catch {
    statusMessage.textContent = failure;
  }
}

// Guarda el orden visible usando la identidad de cada evento.
function saveOrder() {
  events = Array.from(list.children, (item) => eventByItem.get(item));
  saveEvents('Orden actualizado.', 'Orden actualizado para esta sesión. El navegador no pudo guardarlo.');
}

list.addEventListener('pointermove', (pointer) => {
  if (drag?.pointerId !== pointer.pointerId) return;
  // Usa la dirección del movimiento para evitar saltos entre filas.
  const movingDown = pointer.clientY > drag.lastY;
  if (pointer.clientY === drag.lastY) return;
  drag.lastY = pointer.clientY;
  let neighbor = movingDown ? drag.item.nextElementSibling : drag.item.previousElementSibling;
  while (neighbor) {
    const bounds = neighbor.getBoundingClientRect();
    const midpoint = bounds.top + bounds.height / 2;
    if (movingDown ? pointer.clientY < midpoint : pointer.clientY > midpoint) break;
    list.insertBefore(drag.item, movingDown ? neighbor.nextElementSibling : neighbor);
    neighbor = movingDown ? drag.item.nextElementSibling : drag.item.previousElementSibling;
  }
});

// La captura se libera al soltar el puntero o al interrumpir el gesto.
list.addEventListener('lostpointercapture', (pointer) => {
  if (drag?.pointerId !== pointer.pointerId) return;
  drag.item.classList.remove('is-dragging');
  if (drag.item.nextElementSibling !== drag.originalNext) saveOrder();
  drag = null;
});

function createReorderHandle(item) {
  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'icon-button reorder-handle';
  handle.textContent = '⠿';
  handle.title = 'Arrastra o usa las flechas ↑ y ↓';
  handle.setAttribute('aria-label', 'Reordenar evento. Usa las flechas arriba y abajo.');
  handle.addEventListener('pointerdown', (pointer) => {
    if (drag || pointer.button !== 0) return;
    drag = { item, pointerId: pointer.pointerId, lastY: pointer.clientY, originalNext: item.nextElementSibling };
    list.setPointerCapture(pointer.pointerId);
    item.classList.add('is-dragging');
  });
  handle.addEventListener('keydown', (key) => {
    if (drag || (key.key !== 'ArrowUp' && key.key !== 'ArrowDown')) return;
    key.preventDefault();
    const movingDown = key.key === 'ArrowDown';
    const neighbor = movingDown ? item.nextElementSibling : item.previousElementSibling;
    if (!neighbor) return;
    list.insertBefore(item, movingDown ? neighbor.nextElementSibling : neighbor);
    handle.focus();
    saveOrder();
  });
  return handle;
}

// Sustituye el nombre por un editor en la misma fila.
function showEventTitle(row, event) {
  const title = document.createElement('h3');
  title.textContent = event.title;
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'icon-button';
  edit.textContent = '✏️';
  edit.setAttribute('aria-label', 'Editar «' + event.title + '»');
  edit.addEventListener('click', () => {
    const editor = document.createElement('form');
    editor.className = 'event-title-row';
    const input = document.createElement('input');
    input.value = event.title;
    input.required = true;
    input.maxLength = titleInput.maxLength;
    input.setAttribute('aria-label', 'Nombre del evento');
    const save = document.createElement('button');
    save.type = 'submit';
    save.className = 'icon-button';
    save.textContent = '💾';
    save.setAttribute('aria-label', 'Guardar cambios');

    input.addEventListener('input', () => input.setCustomValidity(''));
    editor.addEventListener('submit', (submission) => {
      submission.preventDefault();
      const updatedTitle = input.value.trim();
      if (!updatedTitle) {
        input.setCustomValidity('Escribe el nombre del evento.');
        input.reportValidity();
        return;
      }
      event.title = updatedTitle;
      saveEvents('Evento actualizado.', 'Cambio aplicado para esta sesión. El navegador no pudo guardarlo.');
      showEventTitle(row, event).focus();
    });
    editor.append(input, save);
    row.replaceChildren(editor);
    input.focus();
    input.select();
  });
  row.replaceChildren(title, edit);
  return edit;
}

function appendEvent(event) {
  const item = document.createElement('li');
  eventByItem.set(item, event);
  const row = document.createElement('div');
  row.className = 'event-title-row';
  const titleRow = document.createElement('div');
  titleRow.className = 'event-title-row event-title';
  showEventTitle(titleRow, event);

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'icon-button delete-button';
  remove.textContent = '🗑️';
  remove.setAttribute('aria-label', 'Eliminar evento');
  remove.addEventListener('click', () => {
    // Elimina por referencia para distinguir eventos con el mismo nombre.
    events = events.filter((savedEvent) => savedEvent !== event);
    const neighbor = item.nextElementSibling ?? item.previousElementSibling;
    item.remove();
    empty.hidden = events.length > 0;
    saveEvents('Evento eliminado.', 'Evento eliminado para esta sesión. El navegador no pudo guardar el cambio.');
    (neighbor?.querySelector('.delete-button') ?? titleInput).focus();
  });
  row.append(createReorderHandle(item), titleRow, remove);
  item.append(row);

  // Los eventos guardados con el formulario anterior conservan sus detalles.
  if (event.date) {
    const date = document.createElement('time');
    date.dateTime = event.time ? event.date + 'T' + event.time : event.date;
    date.textContent = dateFormat.format(new Date(event.date + 'T12:00:00'));
    if (event.time) date.textContent += ' · ' + event.time;
    item.append(date);
  }
  if (event.description) {
    const description = document.createElement('p');
    description.textContent = event.description;
    item.append(description);
  }
  list.append(item);
  empty.hidden = true;
}

// Comprueba el nombre y guarda cada evento al enviar el formulario.
titleInput.addEventListener('input', () => titleInput.setCustomValidity(''));
form.addEventListener('submit', (submission) => {
  submission.preventDefault();
  const title = titleInput.value.trim();
  if (!title) {
    titleInput.setCustomValidity('Escribe el nombre del evento.');
    titleInput.reportValidity();
    return;
  }

  const event = { title };
  events.push(event);
  saveEvents('Evento agregado.', 'Evento agregado para esta sesión. El navegador no pudo guardarlo.');
  form.reset();
  appendEvent(event);
  titleInput.focus();
});

events.forEach(appendEvent);
