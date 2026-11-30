const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, 'script.js'), 'utf8');
const context = { document: { addEventListener: () => {}, createElement: () => ({}) }, console, Date, Intl, setInterval, clearInterval };
vm.createContext(context);
vm.runInContext(`${source}\nglobalThis.TheaterBookingTest = TheaterBooking; globalThis.formatShowDateTest = formatShowDate;`, context);

const prototype = context.TheaterBookingTest.prototype;
assert.equal(prototype.getMoviePrice.call({}, 'Avatar'), 2000);
assert.equal(prototype.getMoviePrice.call({}, 'Dune: Part Two'), 1800);
assert.equal(prototype.getMoviePrice.call({}, 'Black Panther'), 1550);

const booking = Object.create(context.TheaterBookingTest.prototype);
booking.selectedSeats = ['A1', 'B2', 'C4'];
booking.ticketPrice = 1500;
booking.premiumPrice = 1800;
assert.equal(booking.calculateTotal(), 5100);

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
