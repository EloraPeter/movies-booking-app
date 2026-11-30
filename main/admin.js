const STORAGE_KEY = 'cinema-platform-prototype-v1';
const makeId = () => globalThis.crypto?.randomUUID?.() || `venue-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const slugify = value => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const seed = () => ({ cinemas: [{
  id: 'silverline', name: 'Silverline Cinema', slug: 'silverline', currency: 'NGN', accent: '#e6bb78',
  movies: [
    ['Avatar', 2000, 162], ['Dune: Part Two', 1800, 166], ['Moana 2', 1600, 100],
    ['Inside Out 2', 1500, 96], ['Gifted', 1200, 101], ['Black Panther', 1550, 134], ['Now You See Me', 1300, 115]
  ].map(([title, price, duration]) => ({ id: makeId(), title, price, duration })),
  rooms: [
    { id: makeId(), name: 'Main Screen', rows: 10, columns: 10, premiumRows: 2, standardPrice: 1500, premiumPrice: 1800 },
    { id: makeId(), name: 'Screen 2', rows: 8, columns: 10, premiumRows: 2, standardPrice: 1300, premiumPrice: 1600 }
  ], screenings: []
}] });

let platform;
try { platform = JSON.parse(localStorage.getItem(STORAGE_KEY)) || seed(); }
catch { platform = seed(); }
if (!Array.isArray(platform.cinemas) || platform.cinemas.length === 0) platform = seed();
let selectedCinemaId = platform.cinemas[0].id;
let previewRole = 'super-admin';
let toastTimeout;

const $ = selector => document.querySelector(selector);
const currentCinema = () => platform.cinemas.find(cinema => cinema.id === selectedCinemaId);
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(platform));
  render();
  showToast('Saved in this browser');
}
function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('visible'), 2300);
}
function makeRecordRow(title, details, action, id) {
  const row = document.createElement('article');
  row.className = 'record-row';
  const copy = document.createElement('div');
  const heading = document.createElement('strong');
  heading.textContent = title;
  const description = document.createElement('span');
  description.textContent = details;
  copy.append(heading, description);
  const button = document.createElement('button');
  button.className = 'button button-danger';
  button.type = 'button';
  button.dataset.action = action;
  button.dataset.id = id;
  button.textContent = 'Remove';
  row.append(copy, button);
  return row;
}
function fillOptions(select, records, label, emptyLabel) {
  select.replaceChildren();
  if (!records.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = emptyLabel;
    select.append(option);
    return;
  }
  for (const record of records) {
    const option = document.createElement('option');
    option.value = record.id;
    option.textContent = label(record);
    select.append(option);
  }
}
function render() {
  const cinema = currentCinema();
  const picker = $('#cinema-picker');
  fillOptions(picker, platform.cinemas, item => item.name, 'Add a cinema to begin');
  picker.value = selectedCinemaId;
  $('#open-cinema').href = `index.html?cinema=${encodeURIComponent(cinema.id)}`;
  $('#role-toggle').textContent = previewRole === 'super-admin' ? 'Super admin · preview' : 'Cinema admin · preview';
  $('#add-cinema').hidden = previewRole !== 'super-admin';
  $('#overview-name').textContent = cinema.name;
  $('#movie-count').textContent = cinema.movies.length;
  $('#room-count').textContent = cinema.rooms.length;
  $('#screening-count').textContent = cinema.screenings.length;
  $('#venue-name').value = cinema.name;
  $('#venue-currency').value = cinema.currency;
  $('#venue-colour').value = cinema.accent;
  fillOptions($('#screening-movie'), cinema.movies, item => item.title, 'Add a movie first');
  fillOptions($('#screening-room'), cinema.rooms, item => item.name, 'Add a room first');

  const movieList = $('#movie-list');
  movieList.replaceChildren();
  cinema.movies.forEach(movie => movieList.append(makeRecordRow(movie.title, `${movie.duration} min · ${cinema.currency} ${Number(movie.price).toLocaleString()}`, 'remove-movie', movie.id)));
  const roomList = $('#room-list');
  roomList.replaceChildren();
  cinema.rooms.forEach(room => roomList.append(makeRecordRow(room.name, `${room.rows} rows × ${room.columns} seats · ${room.premiumRows} premium rows · ${cinema.currency} ${room.standardPrice} / ${room.premiumPrice}`, 'remove-room', room.id)));
  const screeningList = $('#screening-list');
  screeningList.replaceChildren();
  cinema.screenings.forEach(screening => {
    const movie = cinema.movies.find(item => item.id === screening.movieId);
    const room = cinema.rooms.find(item => item.id === screening.roomId);
    screeningList.append(makeRecordRow(`${movie?.title || 'Movie removed'} · ${screening.time}`, `${screening.date} · ${room?.name || 'Room removed'}`, 'remove-screening', screening.id));
  });
}

document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(item => item.classList.toggle('active', item === tab));
  document.querySelectorAll('.tab-panel').forEach(panel => { panel.hidden = panel.id !== `${tab.dataset.tab}-panel`; });
}));
$('#cinema-picker').addEventListener('change', event => { selectedCinemaId = event.target.value; render(); });
$('#role-toggle').addEventListener('click', () => {
  previewRole = previewRole === 'super-admin' ? 'cinema-admin' : 'super-admin';
  render();
});
$('#add-cinema').addEventListener('click', () => {
  const name = window.prompt('Name this cinema workspace:')?.trim();
  if (!name) return;
  const slug = slugify(name);
  if (platform.cinemas.some(cinema => cinema.slug === slug)) return showToast('A cinema with that name already exists');
  const cinema = { id: makeId(), name, slug, currency: 'NGN', accent: '#e6bb78', movies: [], rooms: [], screenings: [] };
  platform.cinemas.push(cinema);
  selectedCinemaId = cinema.id;
  save();
});
$('#venue-form').addEventListener('submit', event => {
  event.preventDefault();
  const cinema = currentCinema();
  cinema.name = $('#venue-name').value.trim();
  cinema.slug = slugify(cinema.name);
  cinema.currency = $('#venue-currency').value.trim().toUpperCase();
  cinema.accent = $('#venue-colour').value;
  save();
});
$('#movie-form').addEventListener('submit', event => {
  event.preventDefault();
  const cinema = currentCinema();
  cinema.movies.push({ id: makeId(), title: $('#movie-title').value.trim(), duration: Number($('#movie-duration').value), price: Number($('#movie-price').value) });
  event.target.reset();
  $('#movie-duration').value = 120;
  $('#movie-price').value = 1500;
  save();
});
$('#room-form').addEventListener('submit', event => {
  event.preventDefault();
  const cinema = currentCinema();
  cinema.rooms.push({ id: makeId(), name: $('#room-name').value.trim(), rows: Number($('#room-rows').value), columns: Number($('#room-columns').value), premiumRows: Number($('#room-premium-rows').value), standardPrice: Number($('#room-standard-price').value), premiumPrice: Number($('#room-premium-price').value) });
  event.target.reset();
  save();
});
$('#screening-form').addEventListener('submit', event => {
  event.preventDefault();
  const cinema = currentCinema();
  cinema.screenings.push({ id: makeId(), movieId: $('#screening-movie').value, roomId: $('#screening-room').value, date: $('#screening-date').value, time: $('#screening-time').value });
  save();
});
document.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const cinema = currentCinema();
  if (button.dataset.action === 'remove-movie') {
    cinema.movies = cinema.movies.filter(item => item.id !== button.dataset.id);
    cinema.screenings = cinema.screenings.filter(item => item.movieId !== button.dataset.id);
  }
  if (button.dataset.action === 'remove-room') {
    cinema.rooms = cinema.rooms.filter(item => item.id !== button.dataset.id);
    cinema.screenings = cinema.screenings.filter(item => item.roomId !== button.dataset.id);
  }
  if (button.dataset.action === 'remove-screening') cinema.screenings = cinema.screenings.filter(item => item.id !== button.dataset.id);
  save();
});

render();
