function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function formatShowDate(value) {
    if (!value) return '';
    return new Intl.DateTimeFormat('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
        .format(new Date(`${value}T12:00:00`));
}

function formatShowTime(value) {
    if (!value) return '';
    return new Intl.DateTimeFormat('en-NG', { hour: 'numeric', minute: '2-digit' })
        .format(new Date(`2000-01-01T${value}:00`));
}

function readCinemaWorkspace() {
    try {
        const platform = JSON.parse(localStorage.getItem('cinema-platform-prototype-v1') || 'null');
        if (!Array.isArray(platform?.cinemas) || platform.cinemas.length === 0) return null;
        const requested = new URLSearchParams(location.search).get('cinema');
        return platform.cinemas.find(cinema => cinema.id === requested) || platform.cinemas[0];
    } catch { return null; }
}

class TheaterBooking {
    constructor() {
        this.elements = {
            seatMap: document.querySelector('.seat-map .grid'),
            movieSelect: document.getElementById('movie'),
            roomSelect: document.getElementById('viewing-room'),
            showDate: document.getElementById('show-date'),
            showTime: document.getElementById('show-time'),
            pricePerSeat: document.getElementById('price-per-seat'),
            pricePerPremiumSeat: document.getElementById('price-per-premium-seat'),
            count: document.getElementById('count'),
            premiumCount: document.getElementById('premium-count'),
            total: document.getElementById('total'),
            reserveButton: document.getElementById('reserve-button'),
            backButton: document.getElementById('back-button'),
            paymentModal: document.getElementById('payment-modal'),
            cancelPayment: document.getElementById('cancel-payment'),
            confirmPayment: document.getElementById('confirm-payment'),
            paymentMovie: document.getElementById('payment-movie'),
            paymentDate: document.getElementById('payment-date'),
            paymentTime: document.getElementById('payment-time'),
            paymentSeats: document.getElementById('payment-seats'),
            paymentPremiumSeats: document.getElementById('payment-premium-seats'),
            paymentTotal: document.getElementById('payment-total'),
            bookingCount: document.getElementById('booking-count'),
            seatMapSpinner: document.getElementById('seat-map-spinner'),
            successToast: document.getElementById('success-toast'),
            errorToast: document.getElementById('error-toast'),
            receiptModal: document.getElementById('receipt-modal'),
            closeReceipt: document.getElementById('close-receipt'),
            downloadReceiptButton: document.getElementById('download-receipt'),
            receiptMovie: document.getElementById('receipt-movie'),
            receiptDate: document.getElementById('receipt-date'),
            receiptTime: document.getElementById('receipt-time'),
            receiptSeats: document.getElementById('receipt-seats'),
            receiptPremiumSeats: document.getElementById('receipt-premium-seats'),
            receiptTotal: document.getElementById('receipt-total'),
            feedbackModal: document.getElementById('feedback-modal'),
            skipFeedback: document.getElementById('skip-feedback'),
            submitFeedback: document.getElementById('submit-feedback'),
            feedbackRating: document.getElementById('feedback-rating'),
            feedbackComments: document.getElementById('feedback-comments'),
            feedbackRatingError: document.getElementById('feedback-rating-error'),
            bookingHistoryList: document.getElementById('booking-history-list'),
            seatAnnouncer: document.getElementById('seat-announcer'),
            showtimeCountdown: document.getElementById('showtime-countdown')
        };
        this.selectedSeats = [];
        this.ticketPrice = 0;
        this.premiumPrice = 0;
        this.cinema = readCinemaWorkspace();
        this.rooms = this.cinema?.rooms?.length ? this.cinema.rooms : [{ id: 'main', name: 'Main Screen', rows: 10, columns: 10, premiumRows: 2, standardPrice: 1500 }];
        this.room = this.rooms[0];
        this.bookingStorageKey = this.cinema ? `bookings:${this.cinema.id}` : 'bookings';
        const savedBookings = localStorage.getItem(this.bookingStorageKey) ?? (this.cinema?.id === 'silverline' ? localStorage.getItem('bookings') : null);
        this.bookings = JSON.parse(savedBookings || '[]');
        if (this.cinema?.id === 'silverline' && !localStorage.getItem(this.bookingStorageKey) && this.bookings.length) {
            localStorage.setItem(this.bookingStorageKey, JSON.stringify(this.bookings));
        }
        this.feedbacks = JSON.parse(localStorage.getItem('feedbacks')) || [];
        this.lastBooking = null;
        this.countdownInterval = null;
        this.editingBookingIndex = null;
        this.init();
    }

    init() {
        this.applyCinemaWorkspace();
        this.populateShowDates();
        this.updatePrices();
        this.bindEvents();
        this.generateSeatMap();
        this.updateSummary();
        this.updateBookingHistory();
        this.updateCountdown();
    }

    bindEvents() {
        this.elements.movieSelect.addEventListener('change', () => { this.clearSelection(); this.handleMovieChange(); this.populateShowTimes(); this.updateCountdown(); });
        this.elements.roomSelect.addEventListener('change', () => { this.room = this.rooms.find(room => room.id === this.elements.roomSelect.value) || this.rooms[0]; document.querySelector('.screen + p')?.replaceChildren(document.createTextNode(this.room.name)); this.clearSelection(); this.updatePrices(); this.generateSeatMap(); this.populateShowTimes(); this.updateCountdown(); });
        this.elements.showDate.addEventListener('change', () => { this.clearSelection(); this.populateShowTimes(); this.generateSeatMap(); this.updateCountdown(); });
        this.elements.showTime.addEventListener('change', () => { this.clearSelection(); this.generateSeatMap(); this.updateCountdown(); });
        this.elements.seatMap.addEventListener('click', (e) => this.handleSeatClick(e));
        this.elements.seatMap.addEventListener('keydown', (e) => this.handleSeatKeydown(e));
        this.elements.reserveButton.addEventListener('click', () => this.showPaymentModal());
        this.elements.backButton.addEventListener('click', () => this.clearSelection());
        this.elements.cancelPayment.addEventListener('click', () => this.hidePaymentModal());
        this.elements.confirmPayment.addEventListener('click', () => this.confirmPayment());
        this.elements.closeReceipt.addEventListener('click', () => this.hideReceiptModal());
        this.elements.downloadReceiptButton.addEventListener('click', () => this.downloadReceipt(this.lastBooking));
        this.elements.skipFeedback.addEventListener('click', () => this.hideFeedbackModal());
        this.elements.submitFeedback.addEventListener('click', () => this.submitFeedback());
    }

    applyCinemaWorkspace() {
        if (!this.cinema) return;
        const currency = this.cinema.currency || 'NGN';
        const movieSelect = this.elements.movieSelect;
        movieSelect.replaceChildren();
        this.cinema.movies.forEach(movie => {
            const option = document.createElement('option');
            option.value = movie.id;
            option.dataset.movieId = movie.id;
            option.dataset.title = movie.title;
            option.textContent = `${movie.title} · ${currency} ${Number(movie.price || 0).toLocaleString()}`;
            movieSelect.appendChild(option);
        });
        const roomSelect = this.elements.roomSelect;
        roomSelect.replaceChildren();
        this.rooms.forEach(room => {
            const option = document.createElement('option');
            option.value = room.id;
            option.textContent = room.name;
            roomSelect.appendChild(option);
        });
        document.title = `${this.cinema.name} | Find your seat`;
        document.querySelectorAll('.currency-code').forEach(node => { node.textContent = currency; });
        const title = document.getElementById('cinema-title');
        if (title) title.innerHTML = `${escapeHtml(this.cinema.name)}<br>Make it movie night.`;
        if (this.cinema.accent) document.documentElement.style.setProperty('--primary', this.cinema.accent);
        document.querySelector('.screen + p')?.replaceChildren(document.createTextNode(this.room.name));
    }

    selectedMovie() {
        if (this.cinema) return this.cinema.movies.find(movie => movie.id === this.elements.movieSelect.value) || this.cinema.movies[0];
        const label = this.elements.movieSelect.options[this.elements.movieSelect.selectedIndex]?.text || '';
        return { title: label.split(' - ')[0], price: Number(this.elements.movieSelect.value) || 1500 };
    }

    selectedMovieName() { return this.selectedMovie()?.title || ''; }
    isPremiumSeat(seatId) { return (seatId.charCodeAt(0) - 65) < Number(this.room?.premiumRows || 0); }
    formatCurrency(amount) {
        const currency = this.cinema?.currency || 'NGN';
        try { return new Intl.NumberFormat('en-NG', { style: 'currency', currency }).format(amount).replace(currency, '').trim(); }
        catch { return `${currency} ${Number(amount).toLocaleString()}`; }
    }
    updatePrices() {
        const movie = this.selectedMovie();
        this.ticketPrice = Number(movie?.price || this.room?.standardPrice || 1500);
        this.premiumPrice = Math.max(this.ticketPrice, Number(this.room?.premiumPrice || Math.round(this.ticketPrice * 1.2)));
    }

    populateShowDates() {
        const today = new Date();
        this.elements.showDate.innerHTML = '<option value="" disabled selected>Select a date</option>';
        for (let offset = 0; offset < 30; offset++) {
            const date = new Date(today);
            date.setDate(today.getDate() + offset);
            const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
            const option = document.createElement('option');
            option.value = value;
            option.textContent = new Intl.DateTimeFormat('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
            this.elements.showDate.appendChild(option);
        }
        this.populateShowTimes();
    }

    populateShowTimes(selectedTime = '') {
        let options = [
            ['08:30', '8:30 am'], ['11:50', '11:50 am'], ['14:30', '2:30 pm'], ['18:30', '6:30 pm'], ['21:15', '9:15 pm']
        ];
        if (this.cinema?.screenings?.length) {
            const selectedMovieId = this.selectedMovie()?.id;
            options = this.cinema.screenings
                .filter(screening => screening.date === this.elements.showDate.value && screening.movieId === selectedMovieId && screening.roomId === this.room.id)
                .map(screening => [screening.time, formatShowTime(screening.time)]);
        }
        const now = new Date();
        this.elements.showTime.innerHTML = `<option value="" disabled selected>${this.cinema?.screenings?.length && !options.length ? 'No screening scheduled' : 'Select a showtime'}</option>`;
        options.filter(([time]) => !this.elements.showDate.value || new Date(`${this.elements.showDate.value}T${time}:00`) > now)
            .forEach(([time, label]) => {
                const option = document.createElement('option');
                option.value = time;
                option.textContent = label;
                this.elements.showTime.appendChild(option);
            });
        if (selectedTime && [...this.elements.showTime.options].some(option => option.value === selectedTime)) {
            this.elements.showTime.value = selectedTime;
        }
    }

    isEditable(booking) {
        const showDateTime = new Date(`${booking.date}T${booking.time}:00`);
        const now = new Date();
        const oneDayInMs = 24 * 60 * 60 * 1000;
        return (showDateTime - now) > oneDayInMs;
    }

    async generateSeatMap() {
        this.elements.seatMapSpinner.style.display = 'block';
        this.elements.seatMap.innerHTML = '';
        const rowCount = Math.max(1, Math.min(20, Number(this.room?.rows) || 10));
        const columnCount = Math.max(1, Math.min(30, Number(this.room?.columns) || 10));
        const rows = Array.from({ length: rowCount }, (_, index) => String.fromCharCode(65 + index));
        const aisleAfter = Math.floor(columnCount / 2);
        this.elements.seatMap.style.gridTemplateColumns = `28px repeat(${aisleAfter}, minmax(26px, 1fr)) 20px repeat(${columnCount - aisleAfter}, minmax(26px, 1fr))`;

        try {
            const columnLabel = document.createElement('div');
            columnLabel.setAttribute('aria-hidden', 'true');
            this.elements.seatMap.appendChild(columnLabel);
            for (let j = 1; j <= columnCount; j++) {
                if (j === aisleAfter + 1) this.elements.seatMap.appendChild(document.createElement('div'));
                const numberLabel = document.createElement('div');
                numberLabel.classList.add('seat-number');
                numberLabel.textContent = j;
                numberLabel.setAttribute('aria-hidden', 'true');
                this.elements.seatMap.appendChild(numberLabel);
            }

            for (let i = 0; i < rowCount; i++) {
                const rowLabel = document.createElement('div');
                rowLabel.classList.add('text-[var(--text-muted)]', 'text-sm', 'flex', 'items-center', 'justify-center');
                rowLabel.textContent = rows[i];
                rowLabel.setAttribute('aria-hidden', 'true');
                this.elements.seatMap.appendChild(rowLabel);

                for (let j = 0; j < columnCount; j++) {
                    if (j === aisleAfter) {
                        const aisle = document.createElement('div');
                        aisle.classList.add('w-8');
                        this.elements.seatMap.appendChild(aisle);
                    }
                    const seat = document.createElement('div');
                    seat.classList.add('seat', 'available');
                    seat.dataset.seatId = `${rows[i]}${j + 1}`;
                    seat.setAttribute('role', 'button');
                    seat.setAttribute('tabindex', '0');
                    seat.setAttribute('aria-label', `Seat ${rows[i]}${j + 1}${i < Number(this.room?.premiumRows || 2) ? ' (Premium)' : ''}`);
                    if (i < Number(this.room?.premiumRows || 2)) {
                        seat.classList.add('premium');
                    }
                    if (this.isSeatReserved(seat.dataset.seatId)) {
                        seat.classList.remove('available');
                        seat.classList.add('reserved');
                        seat.setAttribute('aria-disabled', 'true');
                    }
                    this.elements.seatMap.appendChild(seat);
                }

            }
            this.updateBookingCount();
        } catch (error) {
            console.error('Error generating seat map:', error);
            this.showError('Failed to load seat map. Please try again.', true);
        } finally {
            this.elements.seatMapSpinner.style.display = 'none';
        }
    }

    isSeatReserved(seatId) {
        const movie = this.selectedMovieName();
        return this.bookings.some((booking, index) => 
            booking.seats.includes(seatId) && 
            booking.movie === movie && 
            (booking.roomId || this.rooms[0]?.id) === this.room.id &&
            booking.date === this.elements.showDate.value && 
            booking.time === this.elements.showTime.value &&
            index !== this.editingBookingIndex
        );
    }

    calculateTotal() {
        const premiumSeats = this.selectedSeats.filter(seat => this.isPremiumSeat(seat)).length;
        const standardSeats = this.selectedSeats.length - premiumSeats;
        return (standardSeats * this.ticketPrice) + (premiumSeats * this.premiumPrice);
    }

    updateSummary() {
        const premiumSeats = this.selectedSeats.filter(seat => this.isPremiumSeat(seat)).length;
        this.elements.count.textContent = this.selectedSeats.length;
        this.elements.premiumCount.textContent = premiumSeats;
        this.elements.total.textContent = this.formatCurrency(this.calculateTotal());
        this.elements.pricePerSeat.textContent = this.formatCurrency(this.ticketPrice);
        this.elements.pricePerPremiumSeat.textContent = this.formatCurrency(this.premiumPrice);
        this.elements.reserveButton.disabled = this.selectedSeats.length === 0 || !this.elements.showDate.value || !this.elements.showTime.value;
        this.elements.reserveButton.textContent = this.editingBookingIndex !== null ? 'Update demo booking' : 'Review booking';
    }

    updateBookingCount() {
        const movie = this.selectedMovieName();
        const currentBookings = this.bookings.filter((booking, index) => 
            booking.movie === movie && (booking.roomId || this.rooms[0]?.id) === this.room.id &&
            booking.date === this.elements.showDate.value &&
            booking.time === this.elements.showTime.value &&
            index !== this.editingBookingIndex
        );
        const totalSeatsBooked = currentBookings.reduce((sum, booking) => sum + booking.seats.length, 0);
        this.elements.bookingCount.textContent = totalSeatsBooked;
    }

    updateBookingHistory() {
        this.elements.bookingHistoryList.innerHTML = '';
        if (this.bookings.length === 0) {
            this.elements.bookingHistoryList.innerHTML = '<p class="text-[var(--text-muted)]">No bookings yet.</p>';
            return;
        }
        this.bookings.forEach((booking, index) => {
            const isEditable = this.isEditable(booking);
            const movie = escapeHtml(booking.movie);
            const date = escapeHtml(formatShowDate(booking.date));
            const time = escapeHtml(formatShowTime(booking.time));
            const seats = escapeHtml(Array.isArray(booking.seats) ? booking.seats.join(', ') : '');
            const bookingDiv = document.createElement('div');
            bookingDiv.classList.add('border', 'border-gray-600', 'p-4', 'rounded-lg');
            bookingDiv.innerHTML = `
                <p><strong>Movie:</strong> ${movie}</p>
                <p><strong>Room:</strong> ${escapeHtml(this.rooms.find(room => room.id === booking.roomId)?.name || 'Main Screen')}</p>
                <p><strong>Date:</strong> ${date}</p>
                <p><strong>Time:</strong> ${time}</p>
                <p><strong>Seats:</strong> ${seats}</p>
                <p><strong>Total:</strong> ${escapeHtml(this.formatCurrency(booking.total))} ${escapeHtml(this.cinema?.currency || 'NGN')}</p>
                <div class="flex gap-2 mt-2">
                    <button class="edit-booking bg-blue-500 text-[var(--text-light)] px-4 py-2 rounded-lg hover:bg-blue-400 transition duration-200 ${isEditable ? '' : 'opacity-50 cursor-not-allowed'}" data-index="${index}" aria-label="Edit booking for ${movie} on ${date}" ${isEditable ? '' : 'disabled'}>Edit</button>
                    <button class="delete-booking bg-red-500 text-[var(--text-light)] px-4 py-2 rounded-lg hover:bg-red-400 transition duration-200 ${isEditable ? '' : 'opacity-50 cursor-not-allowed'}" data-index="${index}" aria-label="Delete booking for ${movie} on ${date}" ${isEditable ? '' : 'disabled'}>Delete</button>
                    <button class="download-receipt bg-[var(--primary)] text-gray-900 px-4 py-2 rounded-lg hover:bg-[var(--primary-dark)] transition duration-200" data-index="${index}" aria-label="Download receipt for booking ${movie} on ${date}">Download Receipt</button>
                </div>
            `;
            this.elements.bookingHistoryList.appendChild(bookingDiv);
            if (isEditable) {
                bookingDiv.querySelector('.edit-booking').addEventListener('click', () => this.editBooking(index));
                bookingDiv.querySelector('.delete-booking').addEventListener('click', () => this.deleteBooking(index));
            }
            bookingDiv.querySelector('.download-receipt').addEventListener('click', () => this.downloadReceipt(booking));
        });
    }

    editBooking(index) {
        const booking = this.bookings[index];
        if (!this.isEditable(booking)) {
            this.showError('Cannot edit booking within 24 hours of the show.', false);
            return;
        }
        this.editingBookingIndex = index;
        const bookingMovieOption = [...this.elements.movieSelect.options].find(option => (option.dataset.title || option.text.split(' - ')[0]) === booking.movie);
        if (bookingMovieOption) this.elements.movieSelect.value = bookingMovieOption.value;
        const bookingRoomOption = [...this.elements.roomSelect.options].find(option => option.value === booking.roomId);
        if (bookingRoomOption) { this.elements.roomSelect.value = bookingRoomOption.value; this.room = this.rooms.find(room => room.id === booking.roomId) || this.rooms[0]; }
        this.updatePrices();
        this.elements.showDate.value = booking.date;
        this.populateShowTimes(booking.time);
        this.elements.showTime.value = booking.time;
        this.selectedSeats = [...booking.seats];
        this.generateSeatMap();
        this.selectedSeats.forEach(seatId => {
            const seat = document.querySelector(`[data-seat-id="${seatId}"]`);
            if (seat) {
                seat.classList.remove('available');
                seat.classList.add('selected');
                seat.setAttribute('aria-label', `Seat ${seatId}${this.isPremiumSeat(seatId) ? ' (Premium) selected' : ' selected'}`);
            }
        });
        this.updateSummary();
        this.elements.seatAnnouncer.textContent = `Editing booking for ${booking.movie} on ${booking.date}`;
    }

    async deleteBooking(index) {
        const booking = this.bookings[index];
        if (!this.isEditable(booking)) {
            this.showError('Cannot delete booking within 24 hours of the show.', false);
            return;
        }
        this.bookings.splice(index, 1);
        await localStorage.setItem(this.bookingStorageKey, JSON.stringify(this.bookings));
        this.updateBookingHistory();
        this.generateSeatMap();
        this.updateBookingCount();
        this.clearSelection();
        this.showSuccess(`Booking for ${booking.movie} on ${booking.date} deleted.`, false);
        this.elements.seatAnnouncer.textContent = `Booking for ${booking.movie} on ${booking.date} deleted`;
    }

    getMoviePrice(movieName) {
        if (this.cinema) return Number(this.cinema.movies.find(movie => movie.title === movieName)?.price) || 1500;
        const movies = {
            'Avatar': 2000,
            'Dune: Part Two': 1800,
            'Moana 2': 1600,
            'Inside Out 2': 1500,
            'Gifted': 1200,
            'Black Panther': 1550,
            'Now You See Me': 1300
        };
        return movies[movieName] || 1500;
    }

    updateCountdown() {
        if (this.countdownInterval) clearInterval(this.countdownInterval);
        if (!this.elements.showDate.value || !this.elements.showTime.value) {
            this.elements.showtimeCountdown.textContent = 'Not selected';
            return;
        }
        const showDateTime = new Date(`${this.elements.showDate.value}T${this.elements.showTime.value}:00`);
        this.countdownInterval = setInterval(() => {
            const now = new Date();
            const timeDiff = showDateTime - now;
            if (timeDiff <= 0) {
                this.elements.showtimeCountdown.textContent = 'Show has started';
                clearInterval(this.countdownInterval);
                return;
            }
            const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((timeDiff % (1000 * 60)) / 1000);
            this.elements.showtimeCountdown.textContent = `${days}d ${hours}h ${minutes}m ${seconds}s`;
        }, 1000);
    }

    showPaymentModal() {
        if (this.selectedSeats.length === 0) {
            this.showError('Please select at least one seat!', true);
            return;
        }
        if (!this.elements.showDate.value || !this.elements.showTime.value) {
            this.showError('Please select a date and time!', true);
            return;
        }
        const premiumSeats = this.selectedSeats.filter(seat => this.isPremiumSeat(seat));
        this.elements.paymentMovie.textContent = this.selectedMovieName();
        this.elements.paymentDate.textContent = this.elements.showDate.options[this.elements.showDate.selectedIndex].text;
        this.elements.paymentTime.textContent = this.elements.showTime.options[this.elements.showTime.selectedIndex].text;
        this.elements.paymentSeats.textContent = this.selectedSeats.filter(seat => !this.isPremiumSeat(seat)).join(', ') || 'None';
        this.elements.paymentPremiumSeats.textContent = premiumSeats.join(', ') || 'None';
        this.elements.paymentTotal.textContent = this.formatCurrency(this.calculateTotal());
        this.elements.paymentModal.style.display = 'flex';
        this.elements.cancelPayment.focus();
    }

    hidePaymentModal() {
        this.elements.paymentModal.style.display = 'none';
        this.elements.reserveButton.focus();
    }

    showReceiptModal(booking) {
        this.lastBooking = booking;
        const premiumSeats = booking.seats.filter(seat => this.isPremiumSeat(seat));
        this.elements.receiptMovie.textContent = booking.movie;
        this.elements.receiptDate.textContent = formatShowDate(booking.date);
        this.elements.receiptTime.textContent = formatShowTime(booking.time);
        this.elements.receiptSeats.textContent = booking.seats.filter(seat => !this.isPremiumSeat(seat)).join(', ') || 'None';
        this.elements.receiptPremiumSeats.textContent = premiumSeats.join(', ') || 'None';
        this.elements.receiptTotal.textContent = this.formatCurrency(booking.total);
        this.elements.receiptModal.style.display = 'flex';
    }

    hideReceiptModal() {
        this.elements.receiptModal.style.display = 'none';
        this.showFeedbackModal();
    }

    showFeedbackModal() {
        this.elements.feedbackModal.style.display = 'flex';
        this.elements.feedbackRating.value = '';
        this.elements.feedbackComments.value = '';
        this.elements.feedbackRating.focus();
    }

    hideFeedbackModal() {
        this.elements.feedbackModal.style.display = 'none';
        this.elements.feedbackRating.value = '';
        this.elements.feedbackComments.value = '';
        document.querySelectorAll('.error-message').forEach(el => el.classList.add('hidden'));
    }

    validateFeedback() {
        const rating = this.elements.feedbackRating.value;
        if (!rating || rating < 1 || rating > 5) {
            this.elements.feedbackRating.classList.add('input-error');
            this.elements.feedbackRatingError.classList.remove('hidden');
            return false;
        }
        this.elements.feedbackRating.classList.remove('input-error');
        this.elements.feedbackRatingError.classList.add('hidden');
        return true;
    }

    handleMovieChange() {
        this.updatePrices();
        this.updateSummary();
        this.generateSeatMap();
    }

    handleSeatClick(e) {
        if (e.target.classList.contains('seat') && !e.target.classList.contains('reserved')) {
            if (!this.elements.showDate.value || !this.elements.showTime.value) {
                this.showError('Choose a date and showtime before selecting seats.', false);
                return;
            }
            e.target.classList.toggle('selected');
            e.target.classList.toggle('available');
            const seatId = e.target.dataset.seatId;
            if (e.target.classList.contains('selected')) {
                this.selectedSeats.push(seatId);
                e.target.setAttribute('aria-label', `Seat ${seatId}${this.isPremiumSeat(seatId) ? ' (Premium) selected' : ' selected'}`);
                this.elements.seatAnnouncer.textContent = `Seat ${seatId} selected`;
            } else {
                this.selectedSeats = this.selectedSeats.filter(id => id !== seatId);
                e.target.setAttribute('aria-label', `Seat ${seatId}${this.isPremiumSeat(seatId) ? ' (Premium)' : ''}`);
                this.elements.seatAnnouncer.textContent = `Seat ${seatId} deselected`;
            }
            this.updateSummary();
        }
    }

    handleSeatKeydown(e) {
        if (e.target.classList.contains('seat') && !e.target.classList.contains('reserved') && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            this.handleSeatClick({ target: e.target });
        }
    }

    generateReceipt(booking) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(20);
        doc.text(`${this.cinema?.name || 'Silverline Cinema'} Booking Summary`, 20, 20);
        
        doc.setFont("Helvetica", "normal");
        doc.setFontSize(12);
        doc.text(`Movie: ${booking.movie}`, 20, 40);
        doc.text(`Date: ${formatShowDate(booking.date)}`, 20, 50);
        doc.text(`Time: ${formatShowTime(booking.time)}`, 20, 60);
        doc.text(`Seats: ${booking.seats.join(', ')}`, 20, 70);
        doc.text(`Total: ${this.formatCurrency(booking.total)} ${this.cinema?.currency || 'NGN'}`, 20, 80);
        doc.text("Prototype only - not a paid ticket or seat reservation.", 20, 100);
        doc.text("No payment was collected by this demo.", 20, 110);
        
        return doc;
    }

    downloadReceipt(booking) {
        const doc = this.generateReceipt(booking);
        doc.save(`${(this.cinema?.slug || 'Silverline_Cinema')}_Demo_Booking_${booking.date}.pdf`);
    }

    async confirmPayment() {
        this.elements.confirmPayment.disabled = true;
        this.elements.confirmPayment.innerHTML = '<span class="loading-spinner inline-block"></span> Processing...';

        try {
            const wasEditing = this.editingBookingIndex !== null;
            const booking = {
                movie: this.selectedMovieName(),
                roomId: this.room.id,
                date: this.elements.showDate.value,
                time: this.elements.showTime.value,
                seats: [...this.selectedSeats],
                total: this.calculateTotal(),
                timestamp: new Date().toISOString()
            };

            if (wasEditing) {
                this.bookings.splice(this.editingBookingIndex, 1);
            }

            this.bookings.push(booking);
            await localStorage.setItem(this.bookingStorageKey, JSON.stringify(this.bookings));
            this.editingBookingIndex = null;

            this.selectedSeats.forEach(seatId => {
                const seat = document.querySelector(`[data-seat-id="${seatId}"]`);
                seat.classList.remove('selected');
                seat.classList.add('reserved');
                seat.setAttribute('aria-disabled', 'true');
                seat.setAttribute('aria-label', `Seat ${seatId}${this.isPremiumSeat(seatId) ? ' (Premium) reserved' : ' reserved'}`);
            });

            this.selectedSeats = [];
            this.updateSummary();
            this.updateBookingCount();
            this.updateBookingHistory();
            this.hidePaymentModal();

            this.showSuccess(`Demo booking ${wasEditing ? 'updated' : 'saved'} for ${booking.movie}.`, true);
            this.showReceiptModal(booking);
            this.elements.seatAnnouncer.textContent = `Demo booking for ${booking.movie} on ${booking.date} ${wasEditing ? 'updated' : 'saved'}`;
        } catch (error) {
            console.error('Error confirming payment:', error);
            this.showError('Failed to process booking. Please try again.', true);
        } finally {
            this.elements.confirmPayment.disabled = false;
            this.elements.confirmPayment.innerHTML = 'Confirm demo booking';
        }
    }

    async submitFeedback() {
        if (!this.validateFeedback()) return;
        const feedback = {
            rating: +this.elements.feedbackRating.value,
            comments: this.elements.feedbackComments.value,
            timestamp: new Date().toISOString()
        };
        this.feedbacks.push(feedback);
        await localStorage.setItem('feedbacks', JSON.stringify(this.feedbacks));
        this.hideFeedbackModal();
        this.showSuccess('Thank you for your feedback!', false);
    }

    clearSelection() {
        this.selectedSeats.forEach(seatId => {
            const seat = document.querySelector(`[data-seat-id="${seatId}"]`);
            seat.classList.remove('selected');
            seat.classList.add('available');
            seat.setAttribute('aria-label', `Seat ${seatId}${this.isPremiumSeat(seatId) ? ' (Premium)' : ''}`);
        });
        this.selectedSeats = [];
        this.editingBookingIndex = null;
        this.updateSummary();
        this.elements.seatAnnouncer.textContent = 'Selection cleared';
    }

    showError(message, includeRetry) {
        this.elements.errorToast.innerHTML = includeRetry ? 
            `${message} <button id="retry-button">Retry</button>` : 
            message;
        this.elements.errorToast.classList.add('show');
        if (includeRetry) {
            const retryButton = this.elements.errorToast.querySelector('#retry-button');
            retryButton.addEventListener('click', () => {
                this.elements.errorToast.classList.remove('show');
                this.showPaymentModal();
            });
        }
        setTimeout(() => this.elements.errorToast.classList.remove('show'), 5000);
    }

    showSuccess(message, includeViewReceipt) {
        this.elements.successToast.innerHTML = includeViewReceipt ? 
            `${message} <button id="view-receipt-button">View Receipt</button>` : 
            message;
        this.elements.successToast.classList.add('show');
        if (includeViewReceipt) {
            const viewReceiptButton = this.elements.successToast.querySelector('#view-receipt-button');
            viewReceiptButton.addEventListener('click', () => {
                this.elements.successToast.classList.remove('show');
                this.showReceiptModal(this.lastBooking);
            });
        }
        setTimeout(() => this.elements.successToast.classList.remove('show'), 5000);
    }
}

document.addEventListener('DOMContentLoaded', () => new TheaterBooking());
