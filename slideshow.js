(() => {
  const IMAGE_GREEN = 'https://rankinc.in/wp-content/uploads/2025/09/image-5-1.jpg';
  const IMAGE_PINK = 'https://rankinc.in/wp-content/uploads/2025/09/image-3-1.jpg';
  const IMAGE_GREY = 'https://rankinc.in/wp-content/uploads/2025/09/image-4-1.jpg';
  const STORAGE_KEY = 'rankinc-homepage-slides-v1';
  const DATABASE_NAME = 'rankinc-homepage-slides';
  const DATABASE_STORE = 'settings';

  const DEFAULT_SLIDES = [
    {
      id: 'care-every-day', eyebrow: 'Your health, our priority',
      headline: 'Made for care.', highlight: 'Ready for every day.',
      body: 'Medical apparel and textiles that help care teams feel comfortable, prepared and confident through every shift.',
      visualKicker: 'Thoughtful essentials', visualTitle: 'For the people who care for people.',
      imageAlt: 'Green and pink hospital scrub suits', image1: IMAGE_GREEN, image2: IMAGE_PINK,
      ctaLabel: 'Explore our products', ctaHref: '#products'
    },
    {
      id: 'every-shift', eyebrow: 'Made for healthcare teams',
      headline: 'Comfort that moves', highlight: 'with every shift.',
      body: 'Explore practical apparel and textiles made for the people who keep care moving, day after day.',
      visualKicker: 'Made for your team', visualTitle: 'Everyday wear for people who care.',
      imageAlt: 'Hospital scrub suits in pink and grey', image1: IMAGE_PINK, image2: IMAGE_GREY,
      ctaLabel: 'See our product range', ctaHref: 'products.html'
    },
    {
      id: 'healthcare-essentials', eyebrow: 'A range for care',
      headline: 'The essentials', highlight: 'teams rely on.',
      body: 'From hospital apparel to O.T. and ward linen, find healthcare textiles for your setting in one place.',
      visualKicker: 'Apparel, linen & more', visualTitle: 'Healthcare essentials, thoughtfully selected.',
      imageAlt: 'Green and grey medical scrub suits', image1: IMAGE_GREEN, image2: IMAGE_GREY,
      ctaLabel: 'Browse the collection', ctaHref: 'products.html'
    }
  ];

  const heroGrid = document.getElementById('heroGrid');
  const indicators = document.getElementById('slideIndicators');
  const shouldOpenSlideEditor = new URLSearchParams(window.location.search).get('manage-slides') === '1';
  const dialog = document.getElementById('slideDialog');
  const slideList = document.getElementById('slideList');
  const slideFields = document.getElementById('slideFields');
  const editorPreview = document.getElementById('editorPreview');
  const saveStatus = document.getElementById('slideSaveStatus');

  let slides = clone(DEFAULT_SLIDES);
  let savedSlides = clone(DEFAULT_SLIDES);
  let activeIndex = 0;
  let dbPromise;
  let animationTimeout;
  const objectUrls = new Map();

  function clone(value) {
    return structuredClone(value);
  }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  function safeHref(value) {
    const href = String(value ?? '').trim();
    if (!href || /[\u0000-\u001f"<>]/.test(href)) return 'products.html';
    const scheme = href.match(/^([a-z][a-z0-9+.-]*):/i);
    if (scheme) return ['http', 'https', 'mailto', 'tel'].includes(scheme[1].toLowerCase()) ? href : 'products.html';
    return /^[#/.?A-Za-z0-9_~-][^\s]*$/.test(href) ? href : 'products.html';
  }

  function hrefAttributes(value) {
    let href = safeHref(value);
    if (/^https:\/\/wa\.me\//i.test(href)) {
      const profile = window.RANK_SITE_PROFILE || {};
      try {
        const url = new URL(href);
        url.pathname = `/${String(profile.whatsapp || profile.phone || '+919811641315').replace(/\D/g, '')}`;
        const message = url.searchParams.get('text');
        if (message) url.searchParams.set('text', message.replace(/Rank Inc\./g, profile.brandName || 'Rank Inc.').replace(/RANK INC\./g, profile.brandName || 'Rank Inc.'));
        href = url.href;
      } catch { /* Keep the validated slide link. */ }
    }
    const external = /^https?:\/\//i.test(href);
    return `href="${escapeHTML(href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}`;
  }

  function safeImage(value) {
    if (value instanceof Blob && value.type.startsWith('image/')) return value;
    if (typeof value !== 'string') return '';
    if (/^https?:\/\//i.test(value)) return value;
    if (/^\/api\/media\/[a-f0-9]{24}$/i.test(value)) return value;
    if (/^data:image\/(png|jpeg|jpg|gif|webp|avif);base64,/i.test(value)) return value;
    return '';
  }

  function imageSource(slide, field) {
    const image = safeImage(slide[field]);
    if (image instanceof Blob) {
      const key = `${slide.id}:${field}`;
      const cached = objectUrls.get(key);
      if (cached?.blob === image) return cached.url;
      if (cached) URL.revokeObjectURL(cached.url);
      const url = URL.createObjectURL(image);
      objectUrls.set(key, { blob: image, url });
      return url;
    }
    return image;
  }

  function revokeImage(slide, field) {
    const key = `${slide.id}:${field}`;
    const cached = objectUrls.get(key);
    if (cached) URL.revokeObjectURL(cached.url);
    objectUrls.delete(key);
  }

  function newId() {
    return globalThis.crypto?.randomUUID?.() || `slide-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function makeSlide() {
    return {
      id: newId(), eyebrow: 'Your message here', headline: 'Add a headline',
      highlight: 'and a highlight.', body: 'Write a short description for this slide.',
      visualKicker: 'Featured for your team', visualTitle: 'Add a short image heading.',
      imageAlt: 'Healthcare product', image1: IMAGE_GREEN, image2: '',
      ctaLabel: 'Explore our products', ctaHref: 'products.html'
    };
  }

  function openDatabase() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('Browser storage is unavailable.'));
        return;
      }
      let request;
      try {
        request = indexedDB.open(DATABASE_NAME, 1);
      } catch (error) {
        reject(error);
        return;
      }
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(DATABASE_STORE)) database.createObjectStore(DATABASE_STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not open slide storage.'));
      request.onblocked = () => reject(new Error('Slide storage is busy in another tab.'));
    });
    return dbPromise;
  }

  function dbGetSlides() {
    return openDatabase().then((database) => new Promise((resolve, reject) => {
      const transaction = database.transaction(DATABASE_STORE, 'readonly');
      const request = transaction.objectStore(DATABASE_STORE).get('slides');
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('Could not read saved slides.'));
    }));
  }

  function dbPutSlides(value) {
    return openDatabase().then((database) => new Promise((resolve, reject) => {
      const transaction = database.transaction(DATABASE_STORE, 'readwrite');
      transaction.objectStore(DATABASE_STORE).put(value, 'slides');
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error('Could not save slides.'));
      transaction.onabort = () => reject(transaction.error || new Error('Slide save was cancelled.'));
    }));
  }

  function blobToDataURL(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('Could not read an image.'));
      reader.readAsDataURL(blob);
    });
  }

  async function dataURLToBlob(value) {
    return fetch(value).then((response) => response.blob());
  }

  async function serializableSlides(source) {
    return Promise.all(source.map(async (slide) => {
      const copy = { ...slide };
      for (const field of ['image1', 'image2']) {
        if (copy[field] instanceof Blob) copy[field] = await blobToDataURL(copy[field]);
      }
      return copy;
    }));
  }

  async function restoreImage(value) {
    if (value instanceof Blob) return safeImage(value);
    if (typeof value === 'string' && /^data:image\//i.test(value)) {
      try { return await dataURLToBlob(value); } catch { return ''; }
    }
    return safeImage(value);
  }

  async function normalizeSlides(value) {
    if (!Array.isArray(value) || value.length === 0) throw new Error('The backup does not contain any slides.');
    const stringFields = ['eyebrow', 'headline', 'highlight', 'body', 'visualKicker', 'visualTitle', 'imageAlt', 'ctaLabel', 'ctaHref'];
    const templates = new Map(DEFAULT_SLIDES.map((slide) => [slide.id, slide]));
    const normalized = [];
    for (const item of value) {
      if (!item || typeof item !== 'object') continue;
      const defaults = templates.get(item.id) || makeSlide();
      const slide = { ...defaults, id: typeof item.id === 'string' ? item.id : newId() };
      for (const field of stringFields) {
        if (typeof item[field] === 'string') slide[field] = item[field].slice(0, field === 'body' ? 2400 : 220);
      }
      slide.ctaHref = safeHref(slide.ctaHref);
      slide.image1 = await restoreImage(item.image1);
      slide.image2 = await restoreImage(item.image2);
      normalized.push(slide);
    }
    if (normalized.length === 0) throw new Error('No valid slides were found in that backup.');
    return normalized;
  }

  async function loadSlides() {
    await (window.RANK_SITE_DATA_PROMISE || Promise.resolve(null));
    if (window.RANK_REMOTE_SITE_DATA) {
      const remoteSlides = window.RANK_REMOTE_SITE_DATA.slides;
      if (Array.isArray(remoteSlides) && remoteSlides.length) return normalizeSlides(remoteSlides);
      if (!shouldOpenSlideEditor) return normalizeSlides(DEFAULT_SLIDES);
    }
    try {
      const fromDatabase = await dbGetSlides();
      if (Array.isArray(fromDatabase) && fromDatabase.length) return normalizeSlides(fromDatabase);
    } catch { /* Use the browser's local storage fallback below. */ }
    try {
      const local = localStorage.getItem(STORAGE_KEY);
      if (local) return normalizeSlides(JSON.parse(local));
    } catch { /* A first visit or a restricted browser storage. */ }
    return clone(DEFAULT_SLIDES);
  }

  async function saveSlidesToWebsite(value) {
    const sessionResponse = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
    const session = await sessionResponse.json().catch(() => ({}));
    if (!sessionResponse.ok || !session.authenticated) throw new Error('Your admin session has expired. Sign in again from the admin panel.');
    const serializable = await serializableSlides(value);
    for (const slide of serializable) {
      for (const field of ['image1', 'image2']) {
        if (typeof slide[field] !== 'string' || !/^data:image\//i.test(slide[field])) continue;
        const blob = await dataURLToBlob(slide[field]);
        const form = new FormData();
        form.append('image', blob, `${slide.id}-${field}`);
        const uploaded = await fetch('/api/admin/media', { method: 'POST', body: form, credentials: 'same-origin' });
        const uploadedData = await uploaded.json().catch(() => ({}));
        if (!uploaded.ok) throw new Error(uploadedData.error || 'Could not upload a slide image.');
        slide[field] = uploadedData.url;
      }
    }
    const response = await fetch('/api/admin/site-data', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slides: serializable }),
      credentials: 'same-origin'
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Could not save the slides to the website.');
    window.RANK_REMOTE_SITE_DATA = { ...(window.RANK_REMOTE_SITE_DATA || {}), ...data };
    return serializable;
  }

  function renderHero() {
    if (!slides.length) return;
    activeIndex = Math.max(0, Math.min(activeIndex, slides.length - 1));
    const slide = slides[activeIndex];
    clearTimeout(animationTimeout);
    heroGrid.classList.add('is-changing');
    const firstImage = imageSource(slide, 'image1');
    const secondImage = imageSource(slide, 'image2');
    heroGrid.innerHTML = `
      <div class="hero-copy">
        <span class="eyebrow">${escapeHTML(slide.eyebrow)}</span>
        <h1>${escapeHTML(slide.headline)}<br><em>${escapeHTML(slide.highlight)}</em></h1>
        <p>${escapeHTML(slide.body)}</p>
        <div class="hero-actions">
          <a class="btn btn-primary" ${hrefAttributes(slide.ctaHref)}>${escapeHTML(slide.ctaLabel)} <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
          <a class="btn btn-quiet" ${hrefAttributes('https://wa.me/919811641315?text=Hi%20Rank%20Inc.%2C%20I%27d%20like%20to%20know%20about%20your%20products.')}>Talk to our team</a>
        </div>
        <div class="hero-note"><span class="note-check"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3.5 8 3 3 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Product enquiries, made easy on WhatsApp</div>
      </div>
      <div class="hero-visual" aria-label="${escapeHTML(slide.imageAlt)}">
        <div class="visual-panel">
          <div class="visual-kicker">${escapeHTML(slide.visualKicker)}</div>
          <div class="visual-title">${escapeHTML(slide.visualTitle)}</div>
          ${firstImage ? `<img class="hero-product one" src="${escapeHTML(firstImage)}" alt="${escapeHTML(slide.imageAlt)}" loading="eager">` : ''}
          ${secondImage ? `<img class="hero-product two" src="${escapeHTML(secondImage)}" alt="" loading="eager">` : ''}
        </div>
        <div class="hero-badge"><span class="badge-dot"></span> Healthcare essentials</div>
        <div class="floating-tag"><span class="icon"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3v18M3 12h18" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.5"/></svg></span> Apparel, linen &amp; more</div>
      </div>`;
    renderIndicators();
    requestAnimationFrame(() => {
      heroGrid.classList.remove('is-changing');
    });
  }

  function renderIndicators() {
    indicators.innerHTML = slides.map((slide, index) => `<button class="slide-dot" type="button" data-slide-index="${index}" aria-label="Show slide ${index + 1}: ${escapeHTML(slide.headline)}" aria-current="${index === activeIndex}"></button>`).join('');
  }

  function showSlide(index) {
    if (!slides.length) return;
    activeIndex = (index + slides.length) % slides.length;
    renderHero();
  }

  function fieldMarkup(label, name, value, options = {}) {
    const full = options.full ? ' full' : '';
    if (options.textarea) {
      return `<label class="${full}">${escapeHTML(label)}<textarea data-field="${name}" maxlength="${options.maxlength || 2400}">${escapeHTML(value)}</textarea></label>`;
    }
    return `<label class="${full}">${escapeHTML(label)}<input data-field="${name}" value="${escapeHTML(value)}" maxlength="${options.maxlength || 220}"${options.type === 'url' ? ' inputmode="url"' : ''}></label>`;
  }

  function uploadMarkup(slide, field, title, number) {
    const source = imageSource(slide, field);
    return `<div class="slide-image-upload"><img class="slide-image-preview" data-preview-image="${field}" src="${escapeHTML(source)}" alt="" style="${source ? '' : 'display:none'}"><div class="slide-image-actions"><strong>${title}</strong><input type="file" accept="image/*" data-image-field="${field}" aria-label="Upload image ${number}"><button type="button" class="clear-slide-image" data-clear-image="${field}">Remove image</button></div></div>`;
  }

  function renderEditorList() {
    slideList.innerHTML = slides.map((slide, index) => `
      <div class="slide-list-item${index === activeIndex ? ' selected' : ''}" data-slide-index="${index}">
        <button type="button" class="slide-select" data-action="select" title="Edit ${escapeHTML(slide.headline || 'slide')}">${escapeHTML(slide.headline || 'Untitled slide')}</button>
        <div class="slide-order"><button type="button" data-action="up" aria-label="Move slide ${index + 1} up"${index === 0 ? ' disabled' : ''}>↑</button><button type="button" data-action="down" aria-label="Move slide ${index + 1} down"${index === slides.length - 1 ? ' disabled' : ''}>↓</button></div>
        <span class="slide-number">Slide ${index + 1}</span>
        <button type="button" class="slide-remove" data-action="remove" aria-label="Remove slide ${index + 1}" title="Remove slide">×</button>
      </div>`).join('');
  }

  function renderEditorFields() {
    const slide = slides[activeIndex];
    if (!slide) {
      slideFields.innerHTML = '<p>Add a slide to start editing.</p>';
      return;
    }
    slideFields.innerHTML = `
      <h3 class="editor-fields-title">Edit slide ${activeIndex + 1}</h3>
      <div class="slide-fields-form">
        ${fieldMarkup('Small heading', 'eyebrow', slide.eyebrow)}
        ${fieldMarkup('Image panel heading', 'visualKicker', slide.visualKicker)}
        ${fieldMarkup('Main headline', 'headline', slide.headline)}
        ${fieldMarkup('Highlighted headline', 'highlight', slide.highlight)}
        ${fieldMarkup('Description', 'body', slide.body, { textarea: true, full: true })}
        ${fieldMarkup('Text over the images', 'visualTitle', slide.visualTitle, { full: true })}
        ${fieldMarkup('Image description (alt text)', 'imageAlt', slide.imageAlt, { full: true })}
        <div class="slide-field full"><span class="field-label">Slide images</span><div class="slide-image-fields">${uploadMarkup(slide, 'image1', 'Main image', 1)}${uploadMarkup(slide, 'image2', 'Second image (optional)', 2)}</div></div>
        ${fieldMarkup('Button text', 'ctaLabel', slide.ctaLabel)}
        ${fieldMarkup('Button link', 'ctaHref', slide.ctaHref, { type: 'url' })}
      </div>`;
  }

  function renderEditorPreview() {
    const slide = slides[activeIndex];
    if (!slide) return;
    const firstImage = imageSource(slide, 'image1');
    const secondImage = imageSource(slide, 'image2');
    editorPreview.innerHTML = `<div class="preview-overline">${escapeHTML(slide.eyebrow)}</div><h3>${escapeHTML(slide.headline)}</h3><div class="preview-highlight">${escapeHTML(slide.highlight)}</div><p>${escapeHTML(slide.body)}</p><div class="preview-images">${firstImage ? `<img src="${escapeHTML(firstImage)}" alt="">` : ''}${secondImage ? `<img src="${escapeHTML(secondImage)}" alt="">` : ''}</div>`;
  }

  function renderEditor() {
    renderEditorList();
    renderEditorFields();
    renderEditorPreview();
  }

  function markUnsaved() {
    saveStatus.textContent = 'Unsaved changes';
    saveStatus.dataset.saved = 'false';
  }

  function refreshEditorAfterEdit() {
    renderHero();
    renderEditorPreview();
    const selectedTitle = slideList.querySelector('.slide-list-item.selected .slide-select');
    if (selectedTitle) selectedTitle.textContent = slides[activeIndex].headline || 'Untitled slide';
  }

  function selectSlide(index) {
    activeIndex = index;
    renderEditor();
    renderHero();
  }

  async function closeEditor(discard) {
    if (discard) {
      slides = clone(savedSlides);
      activeIndex = Math.min(activeIndex, slides.length - 1);
      renderHero();
    }
    if (dialog.open) dialog.close();
  }

  async function exportBackup() {
    try {
      const data = await serializableSlides(slides);
      const blob = new Blob([JSON.stringify({ format: 'rankinc-homepage-slides-v1', slides: data }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'rankinc-homepage-slides.json';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      saveStatus.textContent = 'Backup exported';
    } catch {
      saveStatus.textContent = 'Could not export the backup';
    }
  }

  async function importBackup(file) {
    if (!file) return;
    try {
      const contents = JSON.parse(await file.text());
      slides = await normalizeSlides(Array.isArray(contents) ? contents : contents.slides);
      activeIndex = 0;
      renderEditor();
      renderHero();
      markUnsaved();
      saveStatus.textContent = 'Backup loaded — save to keep it';
    } catch (error) {
      saveStatus.textContent = error?.message || 'That backup could not be opened';
    }
  }

  indicators.addEventListener('click', (event) => {
    const button = event.target.closest('[data-slide-index]');
    if (button) showSlide(Number(button.dataset.slideIndex));
  });
  function openSlideEditor() {
    renderEditor();
    dialog.showModal();
  }
  document.getElementById('closeSlideEditor').addEventListener('click', () => closeEditor(true));
  document.getElementById('cancelSlideEdit').addEventListener('click', () => closeEditor(true));
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeEditor(true);
  });

  document.getElementById('saveSlides').addEventListener('click', async () => {
    try {
      saveStatus.textContent = 'Uploading slides to the website…';
      const serialized = await saveSlidesToWebsite(slides);
      slides = await normalizeSlides(serialized);
      savedSlides = clone(slides);
      renderHero();
      saveStatus.textContent = 'Saved to the website';
      saveStatus.dataset.saved = 'true';
      dialog.close();
    } catch (error) {
      saveStatus.textContent = error?.message || 'Could not save slides';
    }
  });

  document.getElementById('addSlide').addEventListener('click', () => {
    slides.push(makeSlide());
    activeIndex = slides.length - 1;
    renderEditor();
    renderHero();
    markUnsaved();
  });

  slideList.addEventListener('click', (event) => {
    const actionButton = event.target.closest('[data-action]');
    if (!actionButton) return;
    const item = actionButton.closest('[data-slide-index]');
    const index = Number(item?.dataset.slideIndex);
    const action = actionButton.dataset.action;
    if (action === 'select') {
      selectSlide(index);
      return;
    }
    if (action === 'remove') {
      if (slides.length <= 1) {
        saveStatus.textContent = 'Keep at least one homepage slide';
        return;
      }
      for (const field of ['image1', 'image2']) revokeImage(slides[index], field);
      slides.splice(index, 1);
      activeIndex = Math.min(activeIndex === index ? index : activeIndex > index ? activeIndex - 1 : activeIndex, slides.length - 1);
    } else if (action === 'up' && index > 0) {
      [slides[index - 1], slides[index]] = [slides[index], slides[index - 1]];
      activeIndex = index - 1;
    } else if (action === 'down' && index < slides.length - 1) {
      [slides[index + 1], slides[index]] = [slides[index], slides[index + 1]];
      activeIndex = index + 1;
    }
    renderEditor();
    renderHero();
    markUnsaved();
  });

  slideFields.addEventListener('input', (event) => {
    const field = event.target.dataset.field;
    if (!field) return;
    slides[activeIndex][field] = event.target.value;
    refreshEditorAfterEdit();
    markUnsaved();
  });

  slideFields.addEventListener('change', async (event) => {
    const field = event.target.dataset.imageField;
    if (!field || !event.target.files?.length) return;
    const file = event.target.files[0];
    if (!file.type.startsWith('image/')) {
      saveStatus.textContent = 'Choose an image file';
      event.target.value = '';
      return;
    }
    revokeImage(slides[activeIndex], field);
    slides[activeIndex][field] = file;
    renderEditorFields();
    refreshEditorAfterEdit();
    markUnsaved();
  });

  slideFields.addEventListener('click', (event) => {
    const button = event.target.closest('[data-clear-image]');
    if (!button) return;
    const field = button.dataset.clearImage;
    revokeImage(slides[activeIndex], field);
    slides[activeIndex][field] = '';
    renderEditorFields();
    refreshEditorAfterEdit();
    markUnsaved();
  });

  document.getElementById('exportSlides').addEventListener('click', exportBackup);
  document.getElementById('importSlides').addEventListener('change', (event) => {
    importBackup(event.target.files?.[0]);
    event.target.value = '';
  });

  async function initialize() {
    slides = await loadSlides();
    if (!slides.length) slides = clone(DEFAULT_SLIDES);
    savedSlides = clone(slides);
    renderHero();
    if (shouldOpenSlideEditor) {
      try {
        const response = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
        const session = await response.json().catch(() => ({}));
        if (response.ok && session.authenticated) openSlideEditor();
        else window.location.replace('admin.html');
      } catch { window.location.replace('admin.html'); }
    }
    window.setInterval(() => {
      if (!dialog.open && document.visibilityState === 'visible' && slides.length > 1) showSlide(activeIndex + 1);
    }, 6200);
  }

  renderHero();
  initialize();
})();
