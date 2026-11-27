const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const tourGrid = document.querySelector('#tour-grid');
const bookingDialog = document.querySelector('#booking-dialog');
const bookingForm = document.querySelector('#booking-form');
const tourDialog = document.querySelector('#tour-dialog');
const tourForm = document.querySelector('#tour-form');
const successDialog = document.querySelector('#success-dialog');
const adminTokenInput = document.querySelector('#admin-token');
const state = { tours: [], adminTours: [], activeTour: null, filter: 'Todos', available: null, dashboardToken: sessionStorage.getItem('raiz-admin-token') || '' };

function formatMoney(cents) {
  return currency.format(Number(cents || 0) / 100);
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
  const filtered = state.filter === 'Todos' ? state.tours : state.tours.filter((tour) => tour.category === state.filter);
  document.querySelector('#results-label').textContent = `${String(filtered.length).padStart(2, '0')} ${filtered.length === 1 ? 'roteiro' : 'roteiros'}`;
  document.querySelector('#all-count').textContent = String(state.tours.length).padStart(2, '0');
  if (!filtered.length) {
    tourGrid.innerHTML = '<div class="empty-state">Nenhum roteiro nesta categoria no momento.</div>';
    return;
  }
  tourGrid.innerHTML = filtered.map((tour, index) => `
    <article class="tour-card" style="animation-delay:${index * 70}ms">
      <div class="tour-image-wrap">
        <img class="tour-image" src="${tour.image_url}" alt="Paisagem do roteiro ${escapeHtml(tour.name)}" loading="lazy">
        <span class="tour-category">${escapeHtml(tour.category)}</span>
        <span class="tour-capacity"><span class="capacity-dot"></span> Até ${tour.capacity_per_day} pessoas por dia</span>
      </div>
      <div class="tour-meta"><span>${escapeHtml(tour.location)}</span><span>${escapeHtml(tour.duration)}</span></div>
      <div class="tour-title-row"><h3>${escapeHtml(tour.name)}</h3><div class="tour-price">${formatMoney(tour.price_cents)}<small>por pessoa</small></div></div>
      <p class="tour-description">${escapeHtml(tour.description)}</p>
      <div class="tour-actions"><span class="tour-location">Experiência em grupo pequeno</span><button class="text-button" type="button" data-book="${tour.id}">Ver disponibilidade <span aria-hidden="true">↗</span></button></div>
    </article>`).join('');
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function getOptions() {
  return {
    transport: bookingForm.elements.transport.checked,
    meal: bookingForm.elements.meal.checked
  };
}

function updatePrice() {
  if (!state.activeTour) return;
  const options = getOptions();
  const guests = Math.max(1, Number(bookingForm.elements.guests.value) || 1);
  const perPerson = Number(state.activeTour.price_cents)
    + (options.transport ? Number(state.activeTour.transport_price_cents) : 0)
    + (options.meal ? Number(state.activeTour.meal_price_cents) : 0);
  const total = perPerson * guests;
  document.querySelector('#price-per-person').textContent = formatMoney(perPerson);
  document.querySelector('#price-total').textContent = formatMoney(total);
  document.querySelector('#price-deposit').textContent = formatMoney(Math.ceil(total * .3));
}

async function checkAvailability() {
  const date = bookingForm.elements.date.value;
  if (!state.activeTour || !date) return;
  const line = document.querySelector('#availability-line');
  line.className = 'availability-line';
  line.textContent = 'Consultando vagas...';
  try {
    const result = await api(`/api/availability?tourId=${state.activeTour.id}&date=${encodeURIComponent(date)}`);
    state.available = result.available;
    line.className = `availability-line ${result.available ? 'is-open' : 'is-full'}`;
    line.textContent = result.available ? `${result.available} vaga(s) disponíveis para esta data.` : 'Este roteiro já atingiu o limite de visitantes nesta data.';
  } catch (error) {
    state.available = null;
    line.className = 'availability-line is-full';
    line.textContent = error.message;
  }
}

function openBooking(tourId) {
  const tour = state.tours.find((item) => item.id === Number(tourId));
  if (!tour) return;
  state.activeTour = tour;
  state.available = null;
  bookingForm.reset();
  bookingForm.elements.guests.value = 2;
  document.querySelector('#booking-tour-id').value = tour.id;
  document.querySelector('#booking-tour-name').textContent = `${tour.name} · ${tour.location}`;
  document.querySelector('#transport-price').textContent = tour.transport_price_cents ? `+ ${formatMoney(tour.transport_price_cents)} por pessoa` : 'Incluso no roteiro';
  document.querySelector('#meal-price').textContent = tour.meal_price_cents ? `+ ${formatMoney(tour.meal_price_cents)} por pessoa` : 'Sem opção adicional';
  bookingForm.elements.transport.disabled = !tour.transport_price_cents;
  bookingForm.elements.meal.disabled = !tour.meal_price_cents;
  const today = new Date();
  const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  document.querySelector('#booking-date').min = localToday;
  document.querySelector('#booking-error').textContent = '';
  document.querySelector('#availability-line').className = 'availability-line';
  document.querySelector('#availability-line').textContent = 'Escolha uma data para consultar as vagas.';
  document.querySelector('#submit-booking').disabled = false;
  updatePrice();
  bookingDialog.showModal();
}

function renderDashboard(data) {
  const dashboard = document.querySelector('#dashboard-content');
  state.adminTours = data.tours;
  dashboard.innerHTML = `
    <div class="dashboard-loaded">
      <div class="dashboard-loaded-head"><h3>Resumo da comunidade</h3><button type="button" id="refresh-dashboard">Atualizar ↻</button></div>
      <div class="finance-grid">
        <div class="finance-cell"><span>Sinais recebidos</span><strong>${formatMoney(data.received_cents)}</strong></div>
        <div class="finance-cell"><span>Sinais pendentes</span><strong>${formatMoney(data.pending_cents)}</strong></div>
        <div class="finance-cell"><span>Reservas ativas</span><strong>${data.reservations}</strong></div>
      </div>
      <p class="dashboard-list-title">Próximas reservas</p>
      <div class="booking-list">${data.bookings.length ? data.bookings.map((booking) => `
        <div class="admin-booking">
          <div><strong>${escapeHtml(booking.guest_name)} · ${escapeHtml(booking.tour_name)}</strong><span>${new Date(`${booking.visit_date.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR')} · ${booking.guest_count} visitante(s) · Sinal ${formatMoney(booking.deposit_cents)}</span></div>
          <div class="admin-booking-actions">${booking.payment_status === 'paid' ? '<span class="paid-label">Sinal recebido</span>' : `<button type="button" data-action="mark-paid" data-id="${booking.id}">Registrar sinal</button>`}<button type="button" data-action="cancel" data-id="${booking.id}">Cancelar</button></div>
        </div>`).join('') : '<div class="empty-state">Ainda não há reservas.</div>'}</div>
      <section class="tour-management" aria-labelledby="managed-tours-title">
        <div class="tour-management-header"><h3 id="managed-tours-title">Roteiros</h3><button type="button" class="button button-dark" id="new-tour">Novo roteiro <span aria-hidden="true">+</span></button></div>
        <div class="managed-tour-list">${data.tours.length ? data.tours.map((tour) => `
          <div class="managed-tour ${tour.active ? '' : 'is-inactive'}">
            <div class="managed-tour-info"><strong>${escapeHtml(tour.name)}</strong><span>${escapeHtml(tour.category)} · ${formatMoney(tour.price_cents)} por pessoa · limite ${tour.capacity_per_day}/dia</span></div>
            <span class="managed-tour-status">${tour.active ? 'Publicado' : 'Desativado'}</span>
            <div class="managed-tour-actions"><button type="button" data-tour-edit="${tour.id}">Editar</button><button type="button" data-tour-status="${tour.active}" data-id="${tour.id}">${tour.active ? 'Desativar' : 'Reativar'}</button></div>
          </div>`).join('') : '<div class="empty-state">Nenhum roteiro cadastrado.</div>'}</div>
      </section>
    </div>`;
}

function openTourForm(tourId = null) {
  const tour = tourId === null ? null : state.adminTours.find((item) => item.id === Number(tourId));
  if (tourId !== null && !tour) return;
  tourForm.reset();
  tourForm.elements.id.value = tour ? tour.id : '';
  tourForm.elements.name.value = tour?.name || '';
  tourForm.elements.category.value = tour?.category || '';
  tourForm.elements.location.value = tour?.location || '';
  tourForm.elements.duration.value = tour?.duration || '';
  tourForm.elements.imageUrl.value = tour?.image_url || '';
  tourForm.elements.description.value = tour?.description || '';
  tourForm.elements.price.value = tour ? (Number(tour.price_cents) / 100).toFixed(2) : '0';
  tourForm.elements.transportPrice.value = tour ? (Number(tour.transport_price_cents) / 100).toFixed(2) : '0';
  tourForm.elements.mealPrice.value = tour ? (Number(tour.meal_price_cents) / 100).toFixed(2) : '0';
  tourForm.elements.capacity.value = tour?.capacity_per_day || 10;
  document.querySelector('#tour-dialog-title').textContent = tour ? 'Editar roteiro' : 'Novo roteiro';
  document.querySelector('#save-tour').innerHTML = `${tour ? 'Salvar alterações' : 'Salvar roteiro'} <span aria-hidden="true">→</span>`;
  document.querySelector('#tour-form-error').textContent = '';
  tourDialog.showModal();
}

async function loadDashboard() {
  const message = document.querySelector('#dashboard-message');
  const token = adminTokenInput.value.trim();
  if (!token) {
    message.textContent = 'Informe a chave de acesso para continuar.';
    return;
  }
  message.textContent = 'Carregando painel...';
  try {
    state.dashboardToken = token;
    sessionStorage.setItem('raiz-admin-token', token);
    const headers = { 'x-admin-token': token };
    const [data, tours] = await Promise.all([
      api('/api/dashboard', { headers }),
      api('/api/admin/tours', { headers })
    ]);
    renderDashboard({ ...data, tours });
    message.textContent = '';
  } catch (error) {
    message.textContent = error.message;
    if (error.message.includes('Chave')) sessionStorage.removeItem('raiz-admin-token');
  }
}

document.querySelector('.filter-pills').addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  state.filter = button.dataset.filter;
  document.querySelectorAll('.filter-pill').forEach((pill) => pill.classList.toggle('is-active', pill === button));
  renderTours();
});

tourGrid.addEventListener('click', (event) => {
  const button = event.target.closest('[data-book]');
  if (button) openBooking(button.dataset.book);
});

bookingForm.addEventListener('input', (event) => {
  if (event.target.name === 'date') checkAvailability();
  if (['guests', 'transport', 'meal'].includes(event.target.name)) updatePrice();
});

bookingForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const errorLine = document.querySelector('#booking-error');
  const submit = document.querySelector('#submit-booking');
  errorLine.textContent = '';
  if (state.available === null) {
    errorLine.textContent = 'Consulte a disponibilidade escolhendo uma data.';
    return;
  }
  if (Number(bookingForm.elements.guests.value) > state.available) {
    errorLine.textContent = `Há apenas ${state.available} vaga(s) nesta data.`;
    return;
  }
  submit.disabled = true;
  submit.textContent = 'Enviando solicitação...';
  const formData = new FormData(bookingForm);
  try {
    const reservation = await api('/api/reservations', {
      method: 'POST',
      body: JSON.stringify({
        tourId: Number(formData.get('tourId')),
        name: formData.get('name'),
        email: formData.get('email'),
        phone: formData.get('phone'),
        date: formData.get('date'),
        guests: Number(formData.get('guests')),
        ...getOptions()
      })
    });
    document.querySelector('#success-message').textContent = `Sua reserva ${reservation.id} foi registrada. O sinal de ${formatMoney(reservation.deposit_cents)} será combinado diretamente com a comunidade para confirmar a experiência.`;
    bookingDialog.close();
    successDialog.showModal();
    checkAvailability();
  } catch (error) {
    errorLine.textContent = error.message;
    if (error.message.includes('vaga')) checkAvailability();
  } finally {
    submit.disabled = false;
    submit.innerHTML = 'Solicitar reserva <span aria-hidden="true">→</span>';
  }
});

document.querySelector('.dialog-close').addEventListener('click', () => bookingDialog.close());
tourDialog.querySelector('.dialog-close').addEventListener('click', () => tourDialog.close());
successDialog.querySelector('.dialog-close').addEventListener('click', () => successDialog.close());
document.querySelector('#success-close').addEventListener('click', () => successDialog.close());
document.querySelector('#load-dashboard').addEventListener('click', loadDashboard);
adminTokenInput.value = state.dashboardToken;
document.querySelector('#dashboard-content').addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.id === 'refresh-dashboard') return loadDashboard();
  if (button.id === 'new-tour') return openTourForm();
  if (button.dataset.tourEdit) return openTourForm(button.dataset.tourEdit);
  if (button.dataset.tourStatus !== undefined) {
    const active = button.dataset.tourStatus === 'true';
    if (active && !window.confirm('Desativar este roteiro? As reservas existentes serão preservadas.')) return;
    button.disabled = true;
    try {
      const options = active
        ? { method: 'DELETE', headers: { 'x-admin-token': state.dashboardToken } }
        : { method: 'PATCH', headers: { 'x-admin-token': state.dashboardToken }, body: JSON.stringify({ active: true }) };
      await api(`/api/admin/tours/${button.dataset.id}${active ? '' : '/status'}`, options);
      await Promise.all([loadDashboard(), loadPublicTours()]);
    } catch (error) {
      document.querySelector('#dashboard-message').textContent = error.message;
      button.disabled = false;
    }
    return;
  }
  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) return;
  const action = actionButton.dataset.action;
  if (action === 'cancel' && !window.confirm('Cancelar esta reserva e liberar as vagas?')) return;
  actionButton.disabled = true;
  try {
    await api(`/api/reservations/${actionButton.dataset.id}`, {
      method: 'PATCH',
      headers: { 'x-admin-token': state.dashboardToken },
      body: JSON.stringify({ action })
    });
    await loadDashboard();
  } catch (error) {
    document.querySelector('#dashboard-message').textContent = error.message;
    actionButton.disabled = false;
  }
});

async function loadPublicTours() {
  try {
    state.tours = await api('/api/tours');
    renderTours();
  } catch (error) {
    tourGrid.innerHTML = `<div class="empty-state">${escapeHtml(error.message)} Verifique se a aplicação e o banco estão ativos.</div>`;
  }
}

tourForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const errorLine = document.querySelector('#tour-form-error');
  const saveButton = document.querySelector('#save-tour');
  errorLine.textContent = '';
  saveButton.disabled = true;
  const data = new FormData(tourForm);
  const payload = {
    name: data.get('name'),
    category: data.get('category'),
    location: data.get('location'),
    duration: data.get('duration'),
    imageUrl: data.get('imageUrl'),
    description: data.get('description'),
    priceCents: Math.round(Number(data.get('price')) * 100),
    transportPriceCents: Math.round(Number(data.get('transportPrice')) * 100),
    mealPriceCents: Math.round(Number(data.get('mealPrice')) * 100),
    capacityPerDay: Number(data.get('capacity'))
  };
  const id = data.get('id');
  try {
    await api(id ? `/api/admin/tours/${id}` : '/api/admin/tours', {
      method: id ? 'PUT' : 'POST',
      headers: { 'x-admin-token': state.dashboardToken },
      body: JSON.stringify(payload)
    });
    tourDialog.close();
    await Promise.all([loadDashboard(), loadPublicTours()]);
  } catch (error) {
    errorLine.textContent = error.message;
  } finally {
    saveButton.disabled = false;
  }
});

loadPublicTours();

if (state.dashboardToken) loadDashboard();