import { catalog, icons, whatsapp } from './shared.js';
import { updateExamples, watchPrices } from './live-prices.js';
import { imageLimit, imageTypes, imageHint, phoneHint, validPhone } from './quote-rules.js';
import './quote.css';
import { track } from './analytics.js';

icons();
catalog().then(({ pieces }) => {
  updateExamples(pieces);
  watchPrices(pieces, () => updateExamples(pieces));
}).catch(() => { /* The static links still lead to current product prices. */ });
const form = document.getElementById('quote');
const { name: nameField, phone, design } = form.elements;
const preview = document.getElementById('preview');
const previewImage = document.getElementById('preview-image');
const error = document.getElementById('quote-error');
const fallbackLink = document.getElementById('quote-whatsapp');
fallbackLink.href = whatsapp;
const button = document.getElementById('send');
const controls = form.querySelectorAll('input, button');
const label = button.firstChild;
let previewUrl;
let requestId = crypto.randomUUID();

function updateImage() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  previewImage.removeAttribute('src');
  preview.hidden = true;
  const file = design.files[0];
  design.setCustomValidity('');
  if (!file) return;
  if (!imageTypes.includes(file.type) || !file.size || file.size > imageLimit) {
    design.setCustomValidity(imageHint);
    design.reportValidity();
    return;
  }
  previewUrl = URL.createObjectURL(file);
  previewImage.src = previewUrl;
  preview.hidden = false;
}
design.addEventListener('change', updateImage);
updateImage();
document.getElementById('remove-file').onclick = () => {
  design.value = '';
  updateImage();
  requestId = crypto.randomUUID();
  design.focus();
};
form.addEventListener('input', () => {
  phone.setCustomValidity('');
  nameField.setCustomValidity('');
  error.textContent = '';
  fallbackLink.hidden = true;
  requestId = crypto.randomUUID();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (button.disabled) return;
  nameField.setCustomValidity(nameField.value.trim() ? '' : 'Escribe tu nombre.');
  phone.setCustomValidity(validPhone(phone.value.trim()) ? '' : phoneHint);
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  data.set('requestId', requestId);
  controls.forEach((control) => { control.disabled = true; });
  form.setAttribute('aria-busy', 'true');
  label.textContent = 'Enviando…';
  error.textContent = '';
  fallbackLink.hidden = true;
  try {
    const response = await fetch(form.action, { method: 'POST', body: data });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.received !== true) {
      const fallback = response.status === 413 ? imageHint
        : response.status === 429 ? 'Has enviado varias solicitudes. Intenta de nuevo en unos minutos.'
        : 'No se pudo enviar tu solicitud. Intenta de nuevo o escríbenos por WhatsApp.';
      error.textContent = result.error || fallback;
      fallbackLink.hidden = false;
      return;
    }
    form.reset();
    updateImage();
    form.hidden = true;
    document.getElementById('sent').hidden = false;
    document.getElementById('sent-title').focus();
    track('generate_lead');
  } catch {
    error.textContent = 'No pudimos confirmar el envío. Revisa tu conexión e inténtalo de nuevo.';
    fallbackLink.hidden = false;
  } finally {
    form.removeAttribute('aria-busy');
    controls.forEach((control) => { control.disabled = false; });
    label.textContent = 'Enviar solicitud';
  }
});
button.disabled = false;
