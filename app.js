const OWNER_WHATSAPP = '18293396899';
const ADMIN_PIN = 'admin123';
const USD_TO_DOP = 60.5;
const API_URL = '';

const DEFAULT_SERVICES = [
  { id: 'fum-1', category: 'fumigacion', title: 'Fumigación Residencial y Villas', description: 'Control certificado de plagas, mosquitos y termitas en Punta Cana y Bávaro.', priceUsd: 75, slots: ['08:00', '10:30', '13:30', '16:00'], image: '' },
  { id: 'tr-1', category: 'transporte', title: 'Traslado Privado Aeropuerto PUJ', description: 'Van climatizada con chofer bilingüe hacia resorts, hoteles o residencias.', priceUsd: 45, slots: ['07:00', '09:30', '12:00', '15:00', '18:00'], image: '' },
  { id: 'exc-1', category: 'excursion', title: 'Excursión Isla Saona VIP', description: 'Catamarán, piscina natural, almuerzo frente al mar y recogida incluida.', priceUsd: 95, slots: ['07:30', '08:30'], image: '' }
];

const state = {
  lang: 'es',
  currency: 'USD',
  category: 'all',
  isAdmin: false,
  services: loadJSON('pcs_services', DEFAULT_SERVICES),
  leads: loadJSON('pcs_leads', []),
  bookings: loadJSON('pcs_bookings', []),
  blocks: loadJSON('pcs_blocks', [])
};

function loadJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
}

function saveState() {
  localStorage.setItem('pcs_services', JSON.stringify(state.services));
  localStorage.setItem('pcs_leads', JSON.stringify(state.leads));
  localStorage.setItem('pcs_bookings', JSON.stringify(state.bookings));
  localStorage.setItem('pcs_blocks', JSON.stringify(state.blocks));
}

function formatPrice(usd) {
  return state.currency === 'DOP'
    ? `RD$${Math.round(usd * USD_TO_DOP).toLocaleString('es-DO')} DOP`
    : `$${Number(usd).toFixed(2)} USD`;
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(window.__t);
  window.__t = setTimeout(() => { el.style.display = 'none'; }, 3200);
}

const waUrl = (msg) => `https://wa.me/${OWNER_WHATSAPP}?text=${encodeURIComponent(msg)}`;

function buildBookingWhatsAppMessage(booking) {
  return [
    'Hola, quiero solicitar una reserva en Punta Cana:',
    `• Código: ${booking.code}`,
    `• Servicio: ${booking.serviceTitle} (${booking.category})`,
    `• Fecha y hora: ${booking.date} a las ${booking.time}`,
    `• Cantidad: ${booking.qty}`,
    `• Total estimado: ${formatPrice(booking.totalUsd)}`,
    `• Cliente: ${booking.clientName}`,
    `• Teléfono/WhatsApp: ${booking.phone}`,
    `• Correo: ${booking.email || 'No indicado'}`,
    `• Ubicación/Notas: ${booking.notes || 'No indicadas'}`
  ].join('\n');
}

function setPreview(src) {
  const img = document.getElementById('svcImagePreview');
  if (!img) return;
  if (src) {
    img.src = src;
    img.style.display = 'block';
  } else {
    img.removeAttribute('src');
    img.style.display = 'none';
  }
}

function compressImageFile(file, maxWidth = 900, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

document.getElementById('svcImageFile').addEventListener('change', async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const compressed = await compressImageFile(file);
    document.getElementById('svcImageData').value = compressed;
    document.getElementById('svcImageUrl').value = '';
    setPreview(compressed);
    showToast('Foto cargada y optimizada.');
  } catch {
    showToast('No se pudo leer la imagen.');
  }
});

document.getElementById('svcImageUrl').addEventListener('input', e => {
  const url = e.target.value.trim();
  document.getElementById('svcImageData').value = '';
  setPreview(url);
});

function clearServiceForm() {
  document.getElementById('serviceForm').reset();
  document.getElementById('svcId').value = '';
  document.getElementById('svcImageData').value = '';
  setPreview('');
}

function setCategory(cat, btn) {
  state.category = cat;
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderServices();
}

function renderServices() {
  const grid = document.getElementById('servicesGrid');
  const list = state.category === 'all' ? state.services : state.services.filter(s => s.category === state.category);
  grid.innerHTML = list.map(s => `
    <article class="card">
      ${s.image ? `<img class="svc-img" src="${s.image}" alt="${s.title}" />` : ''}
      <span class="badge">${s.category}</span>
      <h3>${s.title}</h3>
      <p class="muted">${s.description}</p>
      <div class="price">${formatPrice(s.priceUsd)}</div>
      <div class="actions">
        <button class="btn btn-primary btn-sm" onclick="selectServiceForBooking('${s.id}')">Solicitar</button>
        <a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="${waUrl(`Hola, me interesa ${s.title} en Punta Cana.`)}">WhatsApp</a>
      </div>
    </article>
  `).join('');

  const opts = state.services.map(s => `<option value="${s.id}">${s.title} (${formatPrice(s.priceUsd)})</option>`).join('');
  for (const id of ['quickService', 'bookService', 'leadService', 'blkService']) {
    const sel = document.getElementById(id);
    const prev = sel.value;
    sel.innerHTML = opts;
    if (prev && state.services.some(s => s.id === prev)) sel.value = prev;
  }
  renderSlots();
  updateTotal();
}

function selectServiceForBooking(id) {
  document.getElementById('bookService').value = id;
  renderSlots();
  updateTotal();
  document.getElementById('reservar').scrollIntoView({ behavior: 'smooth' });
}

function syncQuickToBooking() {
  document.getElementById('bookService').value = document.getElementById('quickService').value;
  document.getElementById('bookDate').value = document.getElementById('quickDate').value;
  renderSlots();
  updateTotal();
  document.getElementById('reservar').scrollIntoView({ behavior: 'smooth' });
}

function isSlotTaken(serviceId, date, time) {
  return state.blocks.some(b => b.serviceId === serviceId && b.date === date && b.time === time)
    || state.bookings.some(bk => bk.serviceId === serviceId && bk.date === date && bk.time === time && bk.status !== 'CANCELADA');
}

function renderSlots() {
  const serviceId = document.getElementById('bookService').value;
  const date = document.getElementById('bookDate').value;
  const svc = state.services.find(s => s.id === serviceId);
  const box = document.getElementById('slotsContainer');
  document.getElementById('bookTime').value = '';
  if (!svc) return;
  box.innerHTML = svc.slots.map(t => `<button type="button" class="slot" ${date && isSlotTaken(serviceId, date, t) ? 'disabled' : ''} onclick="pickSlot('${t}', this)">${t}</button>`).join('');
}

function pickSlot(time, btn) {
  document.querySelectorAll('.slot').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  document.getElementById('bookTime').value = time;
}

function updateTotal() {
  const svc = state.services.find(s => s.id === document.getElementById('bookService').value);
  const qty = Math.max(1, Number(document.getElementById('bookQty').value || 1));
  document.getElementById('bookTotal').textContent = `Total estimado: ${formatPrice((svc ? svc.priceUsd : 0) * qty)}`;
}

document.getElementById('bookingForm').addEventListener('submit', async e => {
  e.preventDefault();
  const serviceId = document.getElementById('bookService').value;
  const date = document.getElementById('bookDate').value;
  const time = document.getElementById('bookTime').value;
  if (!time) return showToast('Selecciona una hora disponible.');
  if (isSlotTaken(serviceId, date, time)) return showToast('Ese horario ya no está disponible.');

  const svc = state.services.find(s => s.id === serviceId);
  const qty = Math.max(1, Number(document.getElementById('bookQty').value || 1));
  const code = 'PC-' + Math.random().toString(36).substring(2, 7).toUpperCase();
  const booking = {
    code,
    serviceId,
    category: svc.category,
    serviceTitle: svc.title,
    date,
    time,
    qty,
    totalUsd: svc.priceUsd * qty,
    clientName: document.getElementById('bookName').value.trim(),
    phone: document.getElementById('bookPhone').value.trim(),
    email: document.getElementById('bookEmail').value.trim(),
    notes: document.getElementById('bookNotes').value.trim(),
    status: 'PENDIENTE (WHATSAPP)',
    createdAt: new Date().toISOString()
  };

  state.bookings.unshift(booking);
  state.leads.unshift({
    fullName: booking.clientName,
    phone: booking.phone,
    serviceTitle: svc.title,
    message: `Solicitud ${code} (${date} ${time}) - ${booking.notes || 'Sin notas'}`,
    createdAt: new Date().toLocaleString()
  });
  saveState();

  if (API_URL) {
    await fetch(`${API_URL}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(booking)
    }).catch(() => {});
  }

  const msg = buildBookingWhatsAppMessage(booking);
  const link = waUrl(msg);
  document.getElementById('waPreviewBox').value = msg;
  document.getElementById('waSummaryLink').href = link;
  document.getElementById('lastReceipt').innerHTML = `<div class="receipt-ok"><strong>Solicitud registrada: ${code}</strong><br/>Mensaje listo para enviar por WhatsApp.</div>`;

  renderSlots();
  renderAdmin();
  showToast(`Solicitud ${code} generada. Abriendo WhatsApp...`);
  window.open(link, '_blank', 'noopener');
});

function copyWhatsAppMessage() {
  const txt = document.getElementById('waPreviewBox').value.trim();
  if (!txt) return showToast('Primero genera un mensaje.');
  navigator.clipboard?.writeText(txt).then(() => showToast('Mensaje copiado.')).catch(() => showToast('Copia manual desde el cuadro.'));
}

document.getElementById('leadForm').addEventListener('submit', e => {
  e.preventDefault();
  const svc = state.services.find(s => s.id === document.getElementById('leadService').value);
  state.leads.unshift({
    fullName: document.getElementById('leadName').value.trim(),
    phone: document.getElementById('leadPhone').value.trim(),
    serviceTitle: svc?.title || 'General',
    message: document.getElementById('leadMessage').value.trim(),
    createdAt: new Date().toLocaleString()
  });
  saveState();
  renderAdmin();
  showToast('Pregunta guardada.');
  e.target.reset();
});

function sendLeadWhatsApp() {
  const svc = state.services.find(s => s.id === document.getElementById('leadService').value);
  const name = document.getElementById('leadName').value || 'Cliente';
  const phone = document.getElementById('leadPhone').value || 'No indicado';
  const msg = document.getElementById('leadMessage').value || 'Consulta sobre servicios en Punta Cana.';
  const fullMsg = [
    'Hola, tengo una consulta sobre sus servicios en Punta Cana:',
    `• Nombre: ${name}`,
    `• Teléfono/WhatsApp: ${phone}`,
    `• Servicio: ${svc?.title || 'General'}`,
    `• Pregunta: ${msg}`
  ].join('\n');
  window.open(waUrl(fullMsg), '_blank', 'noopener');
}

document.getElementById('adminToggleBtn').addEventListener('click', () => {
  const panel = document.getElementById('adminPanel');
  if (state.isAdmin) {
    panel.classList.toggle('open');
    return;
  }
  if (prompt('PIN del propietario:') === ADMIN_PIN) {
    state.isAdmin = true;
    panel.classList.add('open');
    renderAdmin();
  }
});

function logoutAdmin() {
  state.isAdmin = false;
  document.getElementById('adminPanel').classList.remove('open');
}

document.getElementById('serviceForm').addEventListener('submit', e => {
  e.preventDefault();
  const id = document.getElementById('svcId').value || ('svc-' + Date.now());
  const uploadedData = document.getElementById('svcImageData').value.trim();
  const typedUrl = document.getElementById('svcImageUrl').value.trim();
  const existing = state.services.find(s => s.id === id);

  const item = {
    id,
    category: document.getElementById('svcCat').value,
    title: document.getElementById('svcTitle').value.trim(),
    description: document.getElementById('svcDesc').value.trim(),
    priceUsd: Number(document.getElementById('svcPrice').value),
    slots: document.getElementById('svcSlots').value.split(',').map(x => x.trim()).filter(Boolean),
    image: uploadedData || typedUrl || existing?.image || ''
  };
  const i = state.services.findIndex(s => s.id === id);
  if (i >= 0) state.services[i] = item; else state.services.push(item);
  saveState();
  renderServices();
  renderAdmin();
  clearServiceForm();
  showToast('Servicio y foto guardados.');
});

document.getElementById('blockForm').addEventListener('submit', e => {
  e.preventDefault();
  state.blocks.push({
    serviceId: document.getElementById('blkService').value,
    date: document.getElementById('blkDate').value,
    time: document.getElementById('blkTime').value.trim()
  });
  saveState();
  renderSlots();
  renderAdmin();
});

function editService(id) {
  const s = state.services.find(x => x.id === id);
  if (!s) {
    showToast('No se encontró el servicio.');
    return;
  }

  document.getElementById('svcId').value = s.id;
  document.getElementById('svcCat').value = s.category;
  document.getElementById('svcTitle').value = s.title;
  document.getElementById('svcDesc').value = s.description;
  document.getElementById('svcPrice').value = s.priceUsd;
  document.getElementById('svcSlots').value = Array.isArray(s.slots) ? s.slots.join(', ') : '';

  if (s.image && s.image.startsWith('data:image/')) {
    document.getElementById('svcImageData').value = s.image;
    document.getElementById('svcImageUrl').value = '';
  } else {
    document.getElementById('svcImageData').value = '';
    document.getElementById('svcImageUrl').value = s.image || '';
  }

  setPreview(s.image || '');

  const form = document.getElementById('serviceForm');
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  document.getElementById('svcTitle').focus();
  showToast(`Editando: ${s.title}`);
}

function deleteService(id) {
  state.services = state.services.filter(x => x.id !== id);
  saveState();
  renderServices();
  renderAdmin();
}

function removeBlock(i) {
  state.blocks.splice(i, 1);
  saveState();
  renderSlots();
  renderAdmin();
}

function renderAdmin() {
  if (!state.isAdmin) return;
  const total = state.bookings.reduce((a, b) => a + Number(b.totalUsd || 0), 0);
  document.getElementById('adminKpis').innerHTML = `
    <div class="kpi"><span>Servicios</span><strong>${state.services.length}</strong></div>
    <div class="kpi"><span>Interesados</span><strong>${state.leads.length}</strong></div>
    <div class="kpi"><span>Solicitudes</span><strong>${state.bookings.length}</strong></div>
    <div class="kpi"><span>Total Est.</span><strong>${formatPrice(total)}</strong></div>
  `;
  document.getElementById('adminServicesBody').innerHTML = state.services.map(s => `
    <tr>
      <td>${s.image ? `<img class="admin-thumb" src="${s.image}" alt="${s.title}" />` : '—'}</td>
      <td>${s.category}</td>
      <td>${s.title}</td>
      <td>$${s.priceUsd}</td>
      <td>
        <button type="button" class="btn btn-outline btn-sm" onclick="editService('${s.id}')">Editar</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteService('${s.id}')">Borrar</button>
      </td>
    </tr>
  `).join('');
  document.getElementById('adminLeadsBody').innerHTML = state.leads.map(l => `
    <tr><td>${l.fullName}</td><td>${l.phone}</td><td>${l.serviceTitle}</td><td>${l.message}</td><td>${l.createdAt}</td></tr>
  `).join('');
  document.getElementById('adminBookingsBody').innerHTML = state.bookings.map(b => `
    <tr><td>${b.code}</td><td>${b.clientName}</td><td>${b.serviceTitle}</td><td>${b.date} ${b.time}</td><td>${formatPrice(b.totalUsd)}</td><td>${b.status}</td></tr>
  `).join('');
  document.getElementById('blocksList').innerHTML = state.blocks.map((b, i) => `
    <div>${b.date} · ${b.time} <button type="button" class="btn btn-sm btn-outline" onclick="removeBlock(${i})">Quitar</button></div>
  `).join('');
}

function exportCSV(type) {
  const rows = type === 'leads' ? state.leads : state.bookings;
  if (!rows.length) return showToast('Sin datos.');
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map(r => headers.map(h => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  a.download = `punta-cana-${type}.csv`;
  a.click();
}

const currBtn = document.getElementById('currBtn');
const langBtn = document.getElementById('langBtn');
const bookService = document.getElementById('bookService');
const bookDate = document.getElementById('bookDate');
const bookQty = document.getElementById('bookQty');
const quickDate = document.getElementById('quickDate');
const heroWaBtn = document.getElementById('heroWaBtn');
const floatWaBtn = document.getElementById('floatWaBtn');

currBtn.addEventListener('click', () => {
  state.currency = state.currency === 'USD' ? 'DOP' : 'USD';
  currBtn.textContent = state.currency;
  renderServices();
  renderAdmin();
  updateTotal();
});

langBtn.addEventListener('click', () => {
  state.lang = state.lang === 'es' ? 'en' : 'es';
  const en = state.lang === 'en';
  document.querySelector('[data-i18n="hero_title"]').textContent = en
    ? 'Fumigation, Private Transport & Excursions in Punta Cana'
    : 'Fumigaciones, Transporte Privado y Excursiones en un solo lugar';
  document.querySelector('[data-i18n="hero_sub"]').textContent = en
    ? 'Check real-time availability and send your request via WhatsApp to the owner.'
    : 'Consulta horarios disponibles en tiempo real y envía tu solicitud completa por WhatsApp al propietario.';
});

bookService.addEventListener('change', () => { renderSlots(); updateTotal(); });
bookDate.addEventListener('change', renderSlots);
bookQty.addEventListener('input', updateTotal);

const today = new Date().toISOString().split('T')[0];
quickDate.value = today;
bookDate.value = today;

const wa = waUrl('Hola, quiero información sobre sus servicios en Punta Cana.');
heroWaBtn.href = wa;
floatWaBtn.href = wa;
document.getElementById('waSummaryLink').href = wa;

Object.assign(window, {
  setCategory,
  syncQuickToBooking,
  selectServiceForBooking,
  pickSlot,
  copyWhatsAppMessage,
  sendLeadWhatsApp,
  logoutAdmin,
  clearServiceForm,
  editService,
  deleteService,
  removeBlock,
  exportCSV
});

renderServices();