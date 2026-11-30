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

class TheaterBooking {
    constructor() {
        this.elements = {
            seatMap: document.querySelector('.seat-map .grid'),
            movieSelect: document.getElementById('movie'),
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
        this.bookings = JSON.parse(localStorage.getItem('bookings')) || [];
        this.feedbacks = JSON.parse(localStorage.getItem('feedbacks')) || [];
        this.lastBooking = null;
        this.countdownInterval = null;
        this.editingBookingIndex = null;
        this.init();
    }

    init() {
        this.populateShowDates();
        this.ticketPrice = +this.elements.movieSelect.value || 1500;
        this.premiumPrice = Math.round(this.ticketPrice * 1.2);
        this.bindEvents();
        this.generateSeatMap();
        this.updateSummary();
        this.updateBookingHistory();
        this.updateCountdown();
    }

    bindEvents() {
        this.elements.movieSelect.addEventListener('change', () => { this.clearSelection(); this.handleMovieChange(); });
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
        const options = [
            ['08:30', '8:30 am'], ['11:50', '11:50 am'], ['14:30', '2:30 pm'], ['18:30', '6:30 pm'], ['21:15', '9:15 pm']
        ];
        const now = new Date();
        this.elements.showTime.innerHTML = '<option value="" disabled selected>Select a showtime</option>';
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
        const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

        try {
            for (let i = 0; i < 10; i++) {
                const rowLabel = document.createElement('div');
                rowLabel.classList.add('text-[var(--text-muted)]', 'text-sm', 'flex', 'items-center', 'justify-center');
                rowLabel.textContent = rows[i];
                rowLabel.setAttribute('aria-hidden', 'true');
                this.elements.seatMap.appendChild(rowLabel);

                for (let j = 0; j < 10; j++) {
                    if (j === 5) {
                        const aisle = document.createElement('div');
                        aisle.classList.add('w-8');
                        this.elements.seatMap.appendChild(aisle);
                    }
                    const seat = document.createElement('div');
                    seat.classList.add('seat', 'available');
                    seat.dataset.seatId = `${rows[i]}${j + 1}`;
                    seat.setAttribute('role', 'button');
                    seat.setAttribute('tabindex', '0');
                    seat.setAttribute('aria-label', `Seat ${rows[i]}${j + 1}${rows[i] <= 'B' ? ' (Premium)' : ''}`);
                    if (rows[i] <= 'B') {
                        seat.classList.add('premium');
                    }
                    if (this.isSeatReserved(seat.dataset.seatId)) {
                        seat.classList.remove('available');
                        seat.classList.add('reserved');
                        seat.setAttribute('aria-disabled', 'true');
                    }
                    this.elements.seatMap.appendChild(seat);
                }

                if (i === 0) {
                    for (let j = 1; j <= 10; j++) {
                        if (j === 6) {
                            this.elements.seatMap.appendChild(document.createElement('div'));
                        }
                        const numLabel = document.createElement('div');
                        numLabel.classList.add('text-[var(--text-muted)]', 'text-sm', 'flex', 'items-center', 'justify-center');
                        numLabel.textContent = j;
                        numLabel.setAttribute('aria-hidden', 'true');
                        this.elements.seatMap.appendChild(numLabel);
                    }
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
        const movie = this.elements.movieSelect.options[this.elements.movieSelect.selectedIndex]?.text.split(' - ')[0];
        return this.bookings.some((booking, index) => 
            booking.seats.includes(seatId) && 
            booking.movie === movie && 
            booking.date === this.elements.showDate.value && 
            booking.time === this.elements.showTime.value &&
            index !== this.editingBookingIndex
        );
    }

    calculateTotal() {
        const premiumSeats = this.selectedSeats.filter(seat => seat.startsWith('A') || seat.startsWith('B')).length;
        const standardSeats = this.selectedSeats.length - premiumSeats;
        return (standardSeats * this.ticketPrice) + (premiumSeats * this.premiumPrice);
    }

    updateSummary() {
        const premiumSeats = this.selectedSeats.filter(seat => seat.startsWith('A') || seat.startsWith('B')).length;
        this.elements.count.textContent = this.selectedSeats.length;
        this.elements.premiumCount.textContent = premiumSeats;
        this.elements.total.textContent = this.calculateTotal()
            .toLocaleString('en-NG', { style: 'currency', currency: 'NGN' }).replace('NGN', '');
        this.elements.pricePerSeat.textContent = this.ticketPrice
            .toLocaleString('en-NG', { style: 'currency', currency: 'NGN' }).replace('NGN', '');
        this.elements.pricePerPremiumSeat.textContent = this.premiumPrice
            .toLocaleString('en-NG', { style: 'currency', currency: 'NGN' }).replace('NGN', '');
        this.elements.reserveButton.disabled = this.selectedSeats.length === 0 || !this.elements.showDate.value || !this.elements.showTime.value;
        this.elements.reserveButton.textContent = this.editingBookingIndex !== null ? 'Update demo booking' : 'Review booking';
    }

    updateBookingCount() {
        const movie = this.elements.movieSelect.options[this.elements.movieSelect.selectedIndex]?.text.split(' - ')[0];
        const currentBookings = this.bookings.filter((booking, index) => 
            booking.movie === movie &&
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
                <p><strong>Date:</strong> ${date}</p>
                <p><strong>Time:</strong> ${time}</p>
                <p><strong>Seats:</strong> ${seats}</p>
                <p><strong>Total:</strong> ₦${booking.total.toLocaleString()}</p>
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
        this.elements.movieSelect.value = this.getMoviePrice(booking.movie);
        this.ticketPrice = +this.elements.movieSelect.value;
        this.premiumPrice = Math.round(this.ticketPrice * 1.2);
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
                seat.setAttribute('aria-label', `Seat ${seatId}${seatId.startsWith('A') || seatId.startsWith('B') ? ' (Premium) selected' : ' selected'}`);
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
        await localStorage.setItem('bookings', JSON.stringify(this.bookings));
        this.updateBookingHistory();
        this.generateSeatMap();
        this.updateBookingCount();
        this.clearSelection();
        this.showSuccess(`Booking for ${booking.movie} on ${booking.date} deleted.`, false);
        this.elements.seatAnnouncer.textContent = `Booking for ${booking.movie} on ${booking.date} deleted`;
    }

    getMoviePrice(movieName) {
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
        const premiumSeats = this.selectedSeats.filter(seat => seat.startsWith('A') || seat.startsWith('B'));
        this.elements.paymentMovie.textContent = this.elements.movieSelect.options[this.elements.movieSelect.selectedIndex].text.split(' - ')[0];
        this.elements.paymentDate.textContent = this.elements.showDate.options[this.elements.showDate.selectedIndex].text;
        this.elements.paymentTime.textContent = this.elements.showTime.options[this.elements.showTime.selectedIndex].text;
        this.elements.paymentSeats.textContent = this.selectedSeats.filter(seat => !seat.startsWith('A') && !seat.startsWith('B')).join(', ') || 'None';
        this.elements.paymentPremiumSeats.textContent = premiumSeats.join(', ') || 'None';
        this.elements.paymentTotal.textContent = this.calculateTotal()
            .toLocaleString('en-NG', { style: 'currency', currency: 'NGN' }).replace('NGN', '');
        this.elements.paymentModal.style.display = 'flex';
        this.elements.cancelPayment.focus();
    }

    hidePaymentModal() {
        this.elements.paymentModal.style.display = 'none';
        this.elements.reserveButton.focus();
    }

    showReceiptModal(booking) {
        this.lastBooking = booking;
        const premiumSeats = booking.seats.filter(seat => seat.startsWith('A') || seat.startsWith('B'));
        this.elements.receiptMovie.textContent = booking.movie;
        this.elements.receiptDate.textContent = formatShowDate(booking.date);
        this.elements.receiptTime.textContent = formatShowTime(booking.time);
        this.elements.receiptSeats.textContent = booking.seats.filter(seat => !seat.startsWith('A') && !seat.startsWith('B')).join(', ') || 'None';
        this.elements.receiptPremiumSeats.textContent = premiumSeats.join(', ') || 'None';
        this.elements.receiptTotal.textContent = booking.total.toLocaleString('en-NG', { style: 'currency', currency: 'NGN' }).replace('NGN', '');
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
        this.ticketPrice = +this.elements.movieSelect.value || 1500;
        this.premiumPrice = Math.round(this.ticketPrice * 1.2);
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
                e.target.setAttribute('aria-label', `Seat ${seatId}${seatId.startsWith('A') || seatId.startsWith('B') ? ' (Premium) selected' : ' selected'}`);
                this.elements.seatAnnouncer.textContent = `Seat ${seatId} selected`;
            } else {
                this.selectedSeats = this.selectedSeats.filter(id => id !== seatId);
                e.target.setAttribute('aria-label', `Seat ${seatId}${seatId.startsWith('A') || seatId.startsWith('B') ? ' (Premium)' : ''}`);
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
        doc.text("Silverline Cinema Booking Summary", 20, 20);
        
        doc.setFont("Helvetica", "normal");
        doc.setFontSize(12);
        doc.text(`Movie: ${booking.movie}`, 20, 40);
        doc.text(`Date: ${formatShowDate(booking.date)}`, 20, 50);
        doc.text(`Time: ${formatShowTime(booking.time)}`, 20, 60);
        doc.text(`Seats: ${booking.seats.join(', ')}`, 20, 70);
        doc.text(`Total: ₦${booking.total.toLocaleString()}`, 20, 80);
        doc.text("Prototype only - not a paid ticket or seat reservation.", 20, 100);
        doc.text("No payment was collected by this demo.", 20, 110);
        
        return doc;
    }

    downloadReceipt(booking) {
        const doc = this.generateReceipt(booking);
        doc.save(`Silverline_Demo_Booking_${booking.date}.pdf`);
    }

    async confirmPayment() {
        this.elements.confirmPayment.disabled = true;
        this.elements.confirmPayment.innerHTML = '<span class="loading-spinner inline-block"></span> Processing...';

        try {
            const wasEditing = this.editingBookingIndex !== null;
            const booking = {
                movie: this.elements.movieSelect.options[this.elements.movieSelect.selectedIndex].text.split(' - ')[0],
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
            await localStorage.setItem('bookings', JSON.stringify(this.bookings));
            this.editingBookingIndex = null;

            this.selectedSeats.forEach(seatId => {
                const seat = document.querySelector(`[data-seat-id="${seatId}"]`);
                seat.classList.remove('selected');
                seat.classList.add('reserved');
                seat.setAttribute('aria-disabled', 'true');
                seat.setAttribute('aria-label', `Seat ${seatId}${seatId.startsWith('A') || seatId.startsWith('B') ? ' (Premium) reserved' : ' reserved'}`);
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
            seat.setAttribute('aria-label', `Seat ${seatId}${seatId.startsWith('A') || seatId.startsWith('B') ? ' (Premium)' : ''}`);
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
