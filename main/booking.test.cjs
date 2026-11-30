const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, 'script.js'), 'utf8');
const adminPage = fs.readFileSync(path.join(__dirname, 'admin.html'), 'utf8');
const adminScript = fs.readFileSync(path.join(__dirname, 'admin.js'), 'utf8');
const tenantData = { cinemas: [{ id: 'first', name: 'First' }, { id: 'second', name: 'Second' }] };
const context = { document: { addEventListener: () => {}, createElement: () => ({}) }, console, Date, Intl, URLSearchParams, location: { search: '?cinema=second' }, localStorage: { getItem: () => JSON.stringify(tenantData) }, setInterval, clearInterval };
vm.createContext(context);
vm.runInContext(`${source}\nglobalThis.TheaterBookingTest = TheaterBooking; globalThis.formatShowDateTest = formatShowDate; globalThis.readCinemaWorkspaceTest = readCinemaWorkspace;`, context);
assert.equal(context.readCinemaWorkspaceTest().name, 'Second');
assert.match(adminPage, /Cinema admin · preview|role-toggle/);
assert.match(adminPage, /Viewing rooms/);
assert.match(adminScript, /cinema-platform-prototype-v1/);

const prototype = context.TheaterBookingTest.prototype;
assert.equal(prototype.getMoviePrice.call({}, 'Avatar'), 2000);
assert.equal(prototype.getMoviePrice.call({}, 'Dune: Part Two'), 1800);
assert.equal(prototype.getMoviePrice.call({}, 'Black Panther'), 1550);

const booking = Object.create(context.TheaterBookingTest.prototype);
booking.selectedSeats = ['A1', 'B2', 'C4'];
booking.ticketPrice = 1500;
booking.premiumPrice = 1800;
booking.room = { premiumRows: 2 };
assert.equal(booking.calculateTotal(), 5100);
assert.equal(prototype.isPremiumSeat.call(booking, 'B2'), true);
assert.equal(prototype.isPremiumSeat.call(booking, 'C4'), false);
assert.equal(prototype.isPremiumSeat.call({ room: { premiumRows: 4 } }, 'D8'), true);

class FakeSelect {
    constructor() { this.options = []; this.value = ''; }
    set innerHTML(_html) { this.options = [{ value: '' }]; this.value = ''; }
    appendChild(option) { this.options.push(option); }
}
const dateSelect = new FakeSelect();
const timeSelect = new FakeSelect();
const datePicker = Object.create(context.TheaterBookingTest.prototype);
datePicker.elements = { showDate: dateSelect, showTime: timeSelect };
datePicker.populateShowDates();
const today = new Date();
const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
assert.equal(dateSelect.options.length, 31);
assert.equal(dateSelect.options[1].value, todayValue);
assert.ok(dateSelect.options.slice(1).every(option => option.value >= todayValue));
const tomorrow = new Date(today);
tomorrow.setDate(today.getDate() + 1);
dateSelect.value = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
datePicker.populateShowTimes();
assert.equal(timeSelect.options.length, 6);
assert.match(context.formatShowDateTest(dateSelect.value), /20\d{2}/);

console.log('Movie booking checks passed.');
