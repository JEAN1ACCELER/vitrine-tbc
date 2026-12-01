const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const state = { tours: [], managedTours: [], activeTour: null, filter: 'Todos', searchText: '', searchGuests: 2, available: null, authenticated: false, user: null, visitorAuthenticated: false, visitor: null };

function cents(value) {
  return money.format(Number(value || 0) / 100);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a solicitação.');
  return data;
}

function renderTours() {
  const grid = document.querySelector('#tour-grid');
  const query = state.searchText.trim().toLowerCase();
  const tours = state.tours.filter((tour) => {
    const matchesCategory = state.filter === 'Todos' || tour.category === state.filter;
    const searchable = `${tour.name} ${tour.category} ${tour.location} ${tour.description}`.toLowerCase();
    return matchesCategory && (!query || searchable.includes(query));
  });
  if (!tours.length) {
    grid.innerHTML = '<p class="empty-list">Nenhum roteiro encontrado nesta categoria.</p>';
    return;
  }
  grid.innerHTML = tours.map((tour) => `
    <article class="tour-card">
      <img class="tour-image" src="${escapeHtml(tour.image_url)}" alt="${escapeHtml(tour.name)}" loading="lazy">
      <div class="tour-body">
        <span class="tour-category">${escapeHtml(tour.category)}</span>
        <div class="tour-row">
          <h3>${escapeHtml(tour.name)}</h3>
          <div class="tour-price">${cents(tour.price_cents)}<small>por pessoa</small></div>
        </div>
        <p class="tour-location">${escapeHtml(tour.location)} · ${escapeHtml(tour.duration)}</p>
        <p class="tour-description">${escapeHtml(tour.description)}</p>
        <div class="tour-footer">
          <span>Até ${tour.capacity_per_day} visitantes/dia</span>
          <button class="text-button" type="button" data-book="${tour.id}">Reservar</button>
        </div>
      </div>
    </article>`).join('');
}

async function loadTours() {
  try {
    state.tours = await api('/api/tours');
    renderTours();
  } catch (error) {
    document.querySelector('#tour-grid').innerHTML = `<p class="empty-list">${escapeHtml(error.message)}</p>`;
  }
}

function openBooking(tourId) {
  const tour = state.tours.find((item) => item.id === Number(tourId));
  if (!tour) return;
  state.activeTour = tour;
  state.available = null;
  const form = document.querySelector('#booking-form');
  form.reset();
  form.elements.tourId.value = tour.id;
  form.elements.guests.value = state.searchGuests || 2;
  if (state.visitorAuthenticated) {
    form.elements.name.value = state.visitor.name || '';
    form.elements.email.value = state.visitor.email || '';
  }
  document.querySelector('#booking-title').textContent = tour.name;
  document.querySelector('#transport-price').textContent = tour.transport_price_cents ? `+ ${cents(tour.transport_price_cents)}` : 'Não disponível';
  document.querySelector('#meal-price').textContent = tour.meal_price_cents ? `+ ${cents(tour.meal_price_cents)}` : 'Não disponível';
  form.elements.transport.disabled = !tour.transport_price_cents;
  form.elements.meal.disabled = !tour.meal_price_cents;
  const today = new Date();
  const dateInput = document.querySelector('[name="date"]');
  dateInput.min = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const searchDate = document.querySelector('#search-date')?.value;
  if (searchDate && searchDate >= dateInput.min) {
    dateInput.value = searchDate;
    checkAvailability();
  }
  document.querySelector('#availability').textContent = 'Escolha uma data para consultar as vagas.';
  document.querySelector('#booking-error').textContent = '';
  updateBookingPrice();
  document.querySelector('#booking-dialog').showModal();
}

function updateBookingPrice() {
  if (!state.activeTour) return;
  const form = document.querySelector('#booking-form');
  const guests = Math.max(1, Number(form.elements.guests.value) || 1);
  const tour = state.activeTour;
  const unit = Number(tour.price_cents)
    + (form.elements.transport.checked ? Number(tour.transport_price_cents) : 0)
    + (form.elements.meal.checked ? Number(tour.meal_price_cents) : 0);
  const total = unit * guests;
  document.querySelector('#price-per-person').textContent = `${cents(unit)} por pessoa`;
  document.querySelector('#price-total').textContent = cents(total);
  document.querySelector('#price-deposit').textContent = cents(Math.ceil(total * 0.3));
}

async function checkAvailability() {
  const form = document.querySelector('#booking-form');
  const date = form.elements.date.value;
  if (!date || !state.activeTour) return;
  const line = document.querySelector('#availability');
  line.textContent = 'Consultando vagas...';
  try {
    const result = await api(`/api/availability?tourId=${state.activeTour.id}&date=${encodeURIComponent(date)}`);
    state.available = result.available;
    line.textContent = result.available ? `${result.available} vaga(s) disponíveis` : 'Sem vagas nesta data';
  } catch (error) {
    state.available = null;
    line.textContent = error.message;
  }
}

function renderMetrics(data) {
  document.querySelector('#metrics').innerHTML = `
    <article class="metric"><span>Sinais recebidos</span><strong>${cents(data.received_cents)}</strong></article>
    <article class="metric"><span>Sinais pendentes</span><strong>${cents(data.pending_cents)}</strong></article>
    <article class="metric"><span>Reservas ativas</span><strong>${data.reservations}</strong></article>`;
}

function renderBookings(bookings) {
  const list = document.querySelector('#booking-list');
  if (!bookings.length) {
    list.innerHTML = '<p class="empty-list">Nenhuma reserva futura.</p>';
    return;
  }
  list.innerHTML = bookings.map((booking) => `
    <article class="booking-item">
      <div><strong>${escapeHtml(booking.guest_name)} · ${escapeHtml(booking.tour_name)}</strong><span>${new Date(`${booking.visit_date.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR')} · ${booking.guest_count} visitante(s) · sinal ${cents(booking.deposit_cents)}</span></div>
      <div class="item-actions">
        ${booking.payment_status === 'paid' ? '<span>Recebido</span>' : `<button type="button" data-payment="${booking.id}">Registrar sinal</button>`}
        <button type="button" data-cancel="${booking.id}">Cancelar</button>
      </div>
    </article>`).join('');
}

function renderManagedTours(tours) {
  state.managedTours = tours;
  const list = document.querySelector('#managed-tour-list');
  list.innerHTML = tours.map((tour) => `
    <article class="managed-tour">
      <div><strong>${escapeHtml(tour.name)}</strong><span>${escapeHtml(tour.category)} · ${cents(tour.price_cents)} · limite ${tour.capacity_per_day}/dia</span></div>
      <span class="managed-tour-status">${tour.active ? 'Publicado' : 'Desativado'}</span>
      <div class="item-actions">
        <button type="button" data-edit-tour="${tour.id}">Editar</button>
        <button type="button" data-tour-status="${tour.id}" data-active="${tour.active}">${tour.active ? 'Desativar' : 'Reativar'}</button>
      </div>
    </article>`).join('');
}

async function loadDashboard() {
  const [dashboard, tours] = await Promise.all([
    api('/api/dashboard'),
    api('/api/admin/tours')
  ]);
  renderMetrics(dashboard);
  renderBookings(dashboard.bookings);
  renderManagedTours(tours);
}

async function checkAuthentication() {
  try {
    const session = await api('/api/me');
    state.authenticated = session.authenticated;
    state.user = session.user || null;
    state.visitorAuthenticated = session.visitorAuthenticated;
    state.visitor = session.visitor || null;
  } catch {
    state.authenticated = false;
  }
  document.querySelector('#open-login').textContent = state.authenticated ? 'Abrir painel' : 'Área da comunidade';
  document.querySelector('#open-user-login').textContent = state.visitorAuthenticated ? 'Sair da conta' : 'Entrar';
  if (state.authenticated) {
    await loadDashboard();
  }
}

async function visitorLogin(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const error = document.querySelector('#visitor-login-error');
  error.textContent = '';
  try {
    const session = await api('/api/user/login', {
      method: 'POST',
      body: JSON.stringify({ email: form.elements.email.value, password: form.elements.password.value })
    });
    state.visitorAuthenticated = true;
    state.visitor = session.visitor;
    document.querySelector('#open-user-login').textContent = 'Sair da conta';
    document.querySelector('#user-account-dialog').close();
  } catch (loginError) {
    error.textContent = loginError.message;
  }
}

async function visitorSignup(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const error = document.querySelector('#visitor-signup-error');
  error.textContent = '';
  const data = new FormData(form);
  try {
    const session = await api('/api/signup', {
      method: 'POST',
      body: JSON.stringify({ name: data.get('name'), email: data.get('email'), phone: data.get('phone'), password: data.get('password') })
    });
    state.visitorAuthenticated = true;
    state.visitor = session.visitor;
    document.querySelector('#open-user-login').textContent = 'Sair da conta';
    document.querySelector('#user-account-dialog').close();
  } catch (signupError) {
    error.textContent = signupError.message;
  }
}

async function login(event) {
  event.preventEvent?.();
  event.preventDefault();
  const form = event.currentTarget;
  const error = document.querySelector('#login-error');
  error.textContent = '';
  try {
    await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({ email: form.elements.email.value, password: form.elements.password.value })
    });
    document.querySelector('#login-dialog').close();
    state.authenticated = true;
    document.querySelector('#open-login').textContent = 'Abrir painel';
    await loadDashboard();
  } catch (loginError) {
    error.textContent = loginError.message;
  }
}

function openTourForm(tourId = null) {
  const tour = tourId ? state.managedTours.find((item) => item.id === Number(tourId)) : null;
  if (tourId && !tour) return;
  const form = document.querySelector('#tour-form');
  form.reset();
  form.elements.id.value = tour?.id || '';
  form.elements.name.value = tour?.name || '';
  form.elements.category.value = tour?.category || '';
  form.elements.duration.value = tour?.duration || '';
  form.elements.location.value = tour?.location || '';
  form.elements.imageUrl.value = tour?.image_url || '';
  form.elements.description.value = tour?.description || '';
  form.elements.price.value = tour ? (Number(tour.price_cents) / 100).toFixed(2) : '';
  form.elements.transportPrice.value = tour ? (Number(tour.transport_price_cents) / 100).toFixed(2) : '0';
  form.elements.mealPrice.value = tour ? (Number(tour.meal_price_cents) / 100).toFixed(2) : '0';
  form.elements.capacity.value = tour?.capacity_per_day || 10;
  document.querySelector('#tour-dialog-title').textContent = tour ? 'Editar roteiro' : 'Novo roteiro';
  document.querySelector('#tour-form-error').textContent = '';
  document.querySelector('#tour-dialog').showModal();
}

async function saveTour(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const error = document.querySelector('#tour-form-error');
  error.textContent = '';
  const data = new FormData(form);
  const payload = {
    name: data.get('name'), category: data.get('category'), location: data.get('location'), duration: data.get('duration'),
    imageUrl: data.get('imageUrl'), description: data.get('description'),
    priceCents: Math.round(Number(data.get('price')) * 100), transportPriceCents: Math.round(Number(data.get('transportPrice')) * 100),
    mealPriceCents: Math.round(Number(data.get('mealPrice')) * 100), capacityPerDay: Number(data.get('capacity'))
  };
  try {
    const id = data.get('id');
    await api(id ? `/api/admin/tours/${id}` : '/api/admin/tours', {
      method: id ? 'PUT' : 'POST', body: JSON.stringify(payload)
    });
    document.querySelector('#tour-dialog').close();
    await Promise.all([loadDashboard(), loadTours()]);
  } catch (saveError) {
    error.textContent = saveError.message;
  }
}

document.querySelector('#travel-search').addEventListener('submit', (event) => {
  event.preventDefault();
  state.searchText = document.querySelector('#search-text').value;
  state.searchGuests = Number(document.querySelector('#search-guests').value);
  renderTours();
  document.querySelector('#experiencias').scrollIntoView({ behavior: 'smooth' });
});

document.querySelector('#search-text').addEventListener('input', (event) => {
  state.searchText = event.target.value;
  renderTours();
});

document.querySelector('#search-guests').addEventListener('change', (event) => {
  state.searchGuests = Number(event.target.value);
});

document.querySelector('#filters').addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  state.filter = button.dataset.filter;
  document.querySelectorAll('.filter').forEach((item) => item.classList.toggle('active', item === button));
  renderTours();
});

document.querySelector('#tour-grid').addEventListener('click', (event) => {
  const button = event.target.closest('[data-book]');
  if (button) openBooking(button.dataset.book);
});

document.querySelector('#open-login').addEventListener('click', async () => {
  if (state.authenticated) {
    const panel = document.querySelector('#painel');
    panel.hidden = false;
    panel.scrollIntoView({ behavior: 'smooth' });
  } else {
    document.querySelector('#login-dialog').showModal();
  }
});

document.querySelector('#login-form').addEventListener('submit', login);
document.querySelector('#visitor-login-form').addEventListener('submit', visitorLogin);
document.querySelector('#visitor-signup-form').addEventListener('submit', visitorSignup);

document.querySelector('#open-user-login').addEventListener('click', async () => {
  if (state.visitorAuthenticated) {
    await api('/api/user/logout', { method: 'POST', body: '{}' });
    state.visitorAuthenticated = false;
    state.visitor = null;
    document.querySelector('#open-user-login').textContent = 'Entrar';
  } else {
    document.querySelector('#account-title').textContent = 'Entrar';
    document.querySelector('#visitor-login-form').hidden = false;
    document.querySelector('#visitor-signup-form').hidden = true;
    document.querySelector('#user-account-dialog').showModal();
  }
});

document.querySelector('.account-tabs').addEventListener('click', (event) => {
  const tab = event.target.closest('[data-account-tab]');
  if (!tab) return;
  document.querySelectorAll('.account-tab').forEach((item) => {
    item.classList.toggle('active', item === tab);
    item.setAttribute('aria-selected', item === tab ? 'true' : 'false');
  });
  const signup = tab.dataset.accountTab === 'signup';
  document.querySelector('#account-title').textContent = signup ? 'Criar conta' : 'Entrar';
  document.querySelector('#visitor-login-form').hidden = signup;
  document.querySelector('#visitor-signup-form').hidden = !signup;
});

document.querySelector('#logout-button').addEventListener('click', async () => {
  await api('/api/logout', { method: 'POST', body: '{}' });
  state.authenticated = false;
  document.querySelector('#painel').hidden = true;
  document.querySelector('#open-login').textContent = 'Área da comunidade';
});

document.querySelectorAll('[data-close]').forEach((button) => {
  button.addEventListener('click', () => document.querySelector(`#${button.dataset.close}`).close());
});

document.querySelector('#booking-form').addEventListener('input', (event) => {
  if (event.target.name === 'date') checkAvailability();
  if (['guests', 'transport', 'meal'].includes(event.target.name)) updateBookingPrice();
});

document.querySelector('#booking-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const error = document.querySelector('#booking-error');
  error.textContent = '';
  if (state.available === null) return error.textContent = 'Escolha uma data disponível.';
  if (Number(form.elements.guests.value) > state.available) return error.textContent = 'Não há vagas suficientes nesta data.';
  const data = new FormData(form);
  try {
    const reservation = await api('/api/reservations', {
      method: 'POST',
      body: JSON.stringify({
        tourId: Number(data.get('tourId')), name: data.get('name'), email: data.get('email'), phone: data.get('phone'),
        date: data.get('date'), guests: Number(data.get('guests')), transport: form.elements.transport.checked, meal: form.elements.meal.checked
      })
    });
    document.querySelector('#success-message').textContent = `Sua reserva ${reservation.id} foi registrada. O sinal sugerido é ${cents(reservation.deposit_cents)}.`;
    document.querySelector('#booking-dialog').close();
    document.querySelector('#success-dialog').showModal();
  } catch (bookingError) {
    error.textContent = bookingError.message;
  }
});

document.querySelector('#tour-form').addEventListener('submit', saveTour);
document.querySelector('#new-tour').addEventListener('click', () => openTourForm());

document.querySelector('.admin-tabs').addEventListener('click', (event) => {
  const tab = event.target.closest('[data-tab]');
  if (!tab) return;
  document.querySelectorAll('.admin-tab').forEach((item) => {
    item.classList.toggle('active', item === tab);
    item.setAttribute('aria-selected', item === tab ? 'true' : 'false');
  });
  document.querySelectorAll('.admin-view').forEach((view) => view.classList.toggle('active', view.id === `${tab.dataset.tab}-view`));
});

document.querySelector('#managed-tour-list').addEventListener('click', async (event) => {
  const edit = event.target.closest('[data-edit-tour]');
  if (edit) return openTourForm(edit.dataset.editTour);
  const status = event.target.closest('[data-tour-status]');
  if (!status) return;
  const active = status.dataset.active === 'true';
  if (active && !confirm('Desativar este roteiro?')) return;
  try {
    if (active) await api(`/api/admin/tours/${status.dataset.tourStatus}`, { method: 'DELETE', body: '{}' });
    else await api(`/api/admin/tours/${status.dataset.tourStatus}/status`, { method: 'PATCH', body: JSON.stringify({ active: true }) });
    await Promise.all([loadDashboard(), loadTours()]);
  } catch (error) {
    alert(error.message);
  }
});

document.querySelector('#booking-list').addEventListener('click', async (event) => {
  const payment = event.target.closest('[data-payment]');
  const cancel = event.target.closest('[data-cancel]');
  if (payment) {
    await api(`/api/reservations/${payment.dataset.payment}`, { method: 'PATCH', body: JSON.stringify({ action: 'mark-paid' }) });
  } else if (cancel) {
    if (!confirm('Cancelar esta reserva?')) return;
    await api(`/api/reservations/${cancel.dataset.cancel}`, { method: 'PATCH', body: JSON.stringify({ action: 'cancel' }) });
  } else return;
  await loadDashboard();
});

loadTours();
checkAuthentication();
