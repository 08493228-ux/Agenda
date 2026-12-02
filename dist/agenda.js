// Referencias a la interfaz y configuración de la agenda.
const storageKey = 'agenda-eventos-v1';
const form = document.querySelector('#event-form');
const list = document.querySelector('#events');
const empty = document.querySelector('#empty');
const statusMessage = document.querySelector('#status');
const titleInput = form.elements.namedItem('title');
const dateFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long' });
let events = [];

// Recupera los eventos guardados al abrir la página.
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (Array.isArray(saved)) events = saved;
} catch {
  statusMessage.textContent = 'No se pudieron cargar los eventos guardados.';
}

// Ordena los eventos por fecha y hora antes de mostrarlos.
function renderEvents() {
  list.replaceChildren();
  empty.hidden = events.length > 0;
  const sortedEvents = [...events].sort((first, second) =>
    first.date.localeCompare(second.date) || first.time.localeCompare(second.time)
  );
  for (const event of sortedEvents) {
    const item = document.createElement('li');
    const title = document.createElement('h3');
    title.textContent = event.title;
    const date = document.createElement('time');
    date.dateTime = event.time ? event.date + 'T' + event.time : event.date;
    date.textContent = dateFormat.format(new Date(event.date + 'T12:00:00'));
    if (event.time) date.textContent += ' · ' + event.time;
    item.append(title, date);
    if (event.description) {
      const description = document.createElement('p');
      description.textContent = event.description;
      item.append(description);
    }
    list.append(item);
  }
}

// Comprueba el nombre y guarda cada evento al enviar el formulario.
titleInput.addEventListener('input', () => titleInput.setCustomValidity(''));
form.addEventListener('submit', (submission) => {
  submission.preventDefault();
  const fields = new FormData(form);
  const title = fields.get('title').trim();
  if (!title) {
    titleInput.setCustomValidity('Escribe el nombre del evento.');
    titleInput.reportValidity();
    return;
  }

  const event = {
    title,
    date: fields.get('date'),
    time: fields.get('time'),
    description: fields.get('description').trim()
  };
  events.push(event);
  try {
    localStorage.setItem(storageKey, JSON.stringify(events));
    statusMessage.textContent = 'Evento agregado.';
  } catch {
    statusMessage.textContent = 'Evento agregado para esta sesión. El navegador no pudo guardarlo.';
  }
  form.reset();
  renderEvents();
  titleInput.focus();
});

renderEvents();
