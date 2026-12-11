 (async () => {
  const gate = document.getElementById('adminAuthGate');
  const adminApp = document.getElementById('adminApp');
  const authStatus = document.getElementById('adminAuthStatus');
  const loginForm = document.getElementById('adminLoginForm');
  const loginButton = document.getElementById('adminLoginButton');

  async function api(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    const response = await fetch(path, { ...options, headers, credentials: 'same-origin', cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
    return data;
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    loginButton.disabled = true;
    authStatus.textContent = 'Signing in…';
    const fields = new FormData(loginForm);
    try {
      await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: fields.get('username'), password: fields.get('password') }) });
      window.location.reload();
    } catch (error) {
      authStatus.textContent = error.message;
    } finally {
      loginButton.disabled = false;
    }
  });

  let authenticated = false;
  try {
    const session = await api('/api/auth/me');
    authenticated = Boolean(session.authenticated);
    authStatus.textContent = authenticated ? '' : 'Enter your admin username and password to continue.';
  } catch {
    authStatus.textContent = 'The secure admin backend is not connected. Deploy this site as a Node web service and configure its MongoDB and admin environment variables.';
  }
  if (!authenticated) return;
  gate.hidden = true;
  adminApp.hidden = false;
  await (window.RANK_CATALOG_READY || Promise.resolve());
  document.getElementById('adminLogoutButton').addEventListener('click', async () => {
    try { await api('/api/auth/logout', { method: 'POST', body: '{}' }); }
    finally { window.location.reload(); }
  });

  const PROFILE_KEY = 'rankinc-site-profile-v1';
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const slugify = (value) => String(value || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'new-range';

  const defaults = window.RANK_DEFAULT_PROFILE || {};
  const catalog = clone(window.RANK_PRODUCT_CATALOG || []);
  let profile;
  try { profile = { ...defaults, ...(window.RANK_REMOTE_SITE_DATA?.profile || JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}')) }; }
  catch { profile = { ...defaults }; }
  if (window.RANK_REMOTE_SITE_DATA && (!Array.isArray(window.RANK_REMOTE_SITE_DATA.catalog) || !window.RANK_REMOTE_SITE_DATA.profile)) {
    const seed = {};
    if (!Array.isArray(window.RANK_REMOTE_SITE_DATA.catalog)) seed.catalog = catalog;
    if (!window.RANK_REMOTE_SITE_DATA.profile) seed.profile = profile;
    try {
      const saved = await api('/api/admin/site-data', { method: 'PUT', body: JSON.stringify(seed) });
      window.RANK_REMOTE_SITE_DATA = { ...window.RANK_REMOTE_SITE_DATA, ...saved };
      window.RANK_PRODUCT_CATALOG = catalog;
      window.RANK_SITE_PROFILE = { ...defaults, ...saved.profile };
    } catch (error) {
      document.getElementById('catalogStatus').textContent = `Could not initialize saved website content: ${error.message}`;
    }
  }
  let selectedCategorySlug = catalog[0]?.slug || '';
  let selectedProductId = '';
  let chartPreviewUrl = '';
  let chartLoadSequence = 0;

  async function saveCatalog(status = 'Catalog saved to the website database.') {
    try {
      const saved = await api('/api/admin/site-data', { method: 'PUT', body: JSON.stringify({ catalog }) });
      window.RANK_REMOTE_SITE_DATA = { ...(window.RANK_REMOTE_SITE_DATA || {}), ...saved };
      window.RANK_PRODUCT_CATALOG = catalog;
      document.getElementById('catalogStatus').textContent = status;
    } catch (error) {
      document.getElementById('catalogStatus').textContent = error.message || 'Could not save the catalog.';
    }
    updateStats();
    renderCategorySelect();
    renderProductList();
  }

  function updateStats() {
    const items = catalog.flatMap((category) => category.items || []);
    document.getElementById('rangeCount').textContent = catalog.length;
    document.getElementById('productCount').textContent = items.length;
    document.getElementById('featuredCount').textContent = items.filter((item) => item.featured).length || Math.min(3, items.filter((item) => item.image).length);
  }

  function switchTab(tabName) {
    document.querySelectorAll('[data-admin-tab]').forEach((button) => button.classList.toggle('active', button.dataset.adminTab === tabName));
    document.querySelectorAll('[data-admin-panel]').forEach((panel) => panel.classList.toggle('active', panel.dataset.adminPanel === tabName));
    const activeButton = document.querySelector(`[data-admin-tab="${tabName}"]`);
    document.getElementById('adminPageTitle').textContent = activeButton?.textContent.trim() || 'Overview';
  }

  document.querySelectorAll('[data-admin-tab]').forEach((button) => button.addEventListener('click', () => switchTab(button.dataset.adminTab)));
  document.querySelectorAll('[data-open-tab]').forEach((button) => button.addEventListener('click', () => switchTab(button.dataset.openTab)));

  const settingsForm = document.getElementById('settingsForm');
  function populateSettingsForm() {
    for (const [key, value] of Object.entries(profile)) {
      const field = settingsForm.elements.namedItem(key);
      if (field && field.type !== 'file') field.value = value || '';
    }
    renderLogoPreview();
  }
  function renderLogoPreview() {
    const preview = document.getElementById('logoPreview');
    preview.replaceChildren();
    if (profile.logoUrl) {
      const image = document.createElement('img');
      image.src = profile.logoUrl;
      image.alt = 'Logo preview';
      image.onerror = () => { preview.textContent = 'Logo preview could not load. Check the image URL.'; };
      preview.append(image);
    } else {
      preview.textContent = 'Current logo: text and brand mark';
    }
  }
  document.getElementById('logoFile').addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 2_000_000) {
      document.getElementById('settingsStatus').textContent = 'Choose an image under 2 MB.';
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      profile.logoUrl = String(reader.result || '');
      settingsForm.elements.namedItem('logoUrl').value = '';
      renderLogoPreview();
    };
    reader.onerror = () => { document.getElementById('settingsStatus').textContent = 'Could not read that logo image.'; };
    reader.readAsDataURL(file);
  });
  settingsForm.elements.namedItem('logoUrl').addEventListener('input', (event) => {
    profile.logoUrl = event.target.value.trim();
    renderLogoPreview();
  });
  settingsForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(settingsForm);
    for (const key of Object.keys(defaults)) {
      if (key !== 'logoUrl') profile[key] = String(formData.get(key) || '').trim();
    }
    const logoField = String(formData.get('logoUrl') || '').trim();
    if (logoField) profile.logoUrl = logoField;
    try {
      const saved = await api('/api/admin/site-data', { method: 'PUT', body: JSON.stringify({ profile }) });
      window.RANK_REMOTE_SITE_DATA = { ...(window.RANK_REMOTE_SITE_DATA || {}), ...saved };
      window.RANK_SITE_PROFILE = { ...defaults, ...saved.profile };
      document.getElementById('settingsStatus').textContent = 'Business details saved to the website database.';
      window.dispatchEvent(new Event('rankinc:profile-saved'));
      renderLogoPreview();
    } catch (error) {
      document.getElementById('settingsStatus').textContent = error.message || 'Could not save these details.';
    }
  });
  populateSettingsForm();

  function getSelectedCategory() {
    return catalog.find((category) => category.slug === selectedCategorySlug) || null;
  }
  function renderCategorySelect() {
    const select = document.getElementById('categorySelect');
    const chartSelect = document.getElementById('chartCategorySelect');
    const options = catalog.map((category) => `<option value="${escapeHTML(category.slug)}">${escapeHTML(category.name)}</option>`).join('');
    select.innerHTML = options || '<option value="">No ranges yet</option>';
    chartSelect.innerHTML = options || '<option value="">No ranges yet</option>';
    if (!catalog.some((category) => category.slug === selectedCategorySlug)) selectedCategorySlug = catalog[0]?.slug || '';
    select.value = selectedCategorySlug;
    if (!chartSelect.value && catalog[0]) chartSelect.value = catalog[0].slug;
    renderChartProductSelect();
  }
  function renderProductList() {
    const category = getSelectedCategory();
    const products = category?.items || [];
    const list = document.getElementById('adminProductList');
    document.getElementById('catalogItemCount').textContent = products.length;
    list.innerHTML = products.map((item) => `<button class="admin-product-choice${item.id === selectedProductId ? ' active' : ''}" type="button" data-product-id="${escapeHTML(item.id || item.slug)}"><strong>${escapeHTML(item.name)}</strong><small>${escapeHTML(category.name)}</small><span aria-hidden="true">›</span></button>`).join('') || '<p class="admin-empty-list">No products yet. Add one to get started.</p>';
    list.querySelectorAll('[data-product-id]').forEach((button) => button.addEventListener('click', () => {
      selectedProductId = button.dataset.productId;
      renderProductList();
      renderProductForm();
    }));
  }
  function selectedProduct() {
    const category = getSelectedCategory();
    return category?.items.find((item) => (item.id || item.slug) === selectedProductId) || null;
  }
  function renderCategoryForm(category) {
    document.getElementById('catalogEditor').innerHTML = `
      <div class="admin-editor-title"><div><span class="admin-overline">RANGE DETAILS</span><h3>Edit product range</h3></div></div>
      <form id="categoryEditForm" class="admin-editor-fields">
        <label>Range name<input name="name" required value="${escapeHTML(category.name)}"></label>
        <label>URL slug<input name="slug" required value="${escapeHTML(category.slug)}"><small>Use lowercase words separated by hyphens.</small></label>
        <label class="wide">Range description<textarea name="description" maxlength="420">${escapeHTML(category.description || '')}</textarea></label>
        <label class="wide">Short category label<input name="eyebrow" value="${escapeHTML(category.eyebrow || category.name)}"></label>
        <div class="admin-editor-actions wide"><button class="admin-primary-button" type="submit">Save range details</button></div>
      </form>`;
    document.getElementById('categoryEditForm').addEventListener('submit', (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const name = String(data.get('name') || '').trim();
      const slug = slugify(data.get('slug'));
      if (catalog.some((other) => other !== category && other.slug === slug)) {
        document.getElementById('catalogStatus').textContent = 'That range URL is already in use.';
        return;
      }
      category.name = name;
      category.slug = slug;
      category.eyebrow = String(data.get('eyebrow') || name).trim();
      category.description = String(data.get('description') || '').trim();
      selectedCategorySlug = slug;
      selectedProductId = '';
      saveCatalog('Range details saved.');
      renderCategoryForm(category);
    });
  }
  function renderProductForm() {
    const category = getSelectedCategory();
    const item = selectedProduct();
    const editor = document.getElementById('catalogEditor');
    if (!category || !item) {
      editor.innerHTML = '<div class="admin-empty-editor"><span>▦</span><h3>Select a product to edit</h3><p>Choose a product from this range or add a new one.</p></div>';
      return;
    }
    const gallery = (item.gallery || []).slice(1).map((photo) => typeof photo === 'string' ? photo : photo.src).filter(Boolean).join('\n');
    const artOptions = ['apparel', 'gown', 'linen', 'mattress', 'shield', 'sheet', 'pack', 'drape'];
    editor.innerHTML = `
      <div class="admin-editor-title"><div><span class="admin-overline">${escapeHTML(category.name)}</span><h3>Edit product details</h3></div><button type="button" class="admin-danger-button" id="deleteProductButton">Delete product</button></div>
      <form id="productEditForm" class="admin-editor-fields">
        <label>Product name<input name="name" required value="${escapeHTML(item.name)}"></label>
        <label>Category<select name="categorySlug">${catalog.map((entry) => `<option value="${escapeHTML(entry.slug)}"${entry.slug === category.slug ? ' selected' : ''}>${escapeHTML(entry.name)}</option>`).join('')}</select></label>
        <label class="wide">Short description<textarea name="desc" maxlength="360">${escapeHTML(item.desc || '')}</textarea></label>
        <label class="wide">Product information<textarea name="details" maxlength="1200">${escapeHTML(item.details || '')}</textarea></label>
        <label>Illustration style<select name="art">${artOptions.map((art) => `<option value="${art}"${item.art === art ? ' selected' : ''}>${art}</option>`).join('')}</select></label>
        <label>Main photo URL<input name="image" type="url" value="${escapeHTML(item.image || '')}" placeholder="https://…"></label>
        <label class="wide">Additional photo URLs<textarea name="gallery" placeholder="One image URL per line">${escapeHTML(gallery)}</textarea></label>
        <label class="wide">Product highlights<textarea name="features" placeholder="One highlight per line">${escapeHTML((item.features || []).join('\n'))}</textarea></label>
        <label class="admin-checkbox wide"><input name="featured" type="checkbox"${item.featured ? ' checked' : ''}> Show this item in homepage featured products</label>
        <div class="admin-editor-actions wide"><button class="admin-primary-button" type="submit">Save product</button></div>
      </form>`;
    document.getElementById('productEditForm').addEventListener('submit', (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const destination = catalog.find((entry) => entry.slug === String(data.get('categorySlug')));
      if (!destination) return;
      const originalCategory = category;
      item.name = String(data.get('name') || '').trim();
      item.desc = String(data.get('desc') || '').trim();
      item.details = String(data.get('details') || '').trim();
      item.art = String(data.get('art') || 'sheet');
      item.image = String(data.get('image') || '').trim();
      const extraPhotos = String(data.get('gallery') || '').split(/\r?\n/).map((src) => src.trim()).filter(Boolean).map((src) => ({ src, alt: item.name }));
      item.gallery = [...(item.image ? [{ src: item.image, alt: item.name }] : []), ...extraPhotos];
      item.features = String(data.get('features') || '').split(/\r?\n/).map((feature) => feature.trim()).filter(Boolean);
      item.featured = data.get('featured') === 'on';
      item.adminManaged = true;
      item.slug = `${destination.slug}-${slugify(item.name)}`;
      if (destination !== originalCategory) {
        originalCategory.items = originalCategory.items.filter((other) => other !== item);
        destination.items.push(item);
        selectedCategorySlug = destination.slug;
      }
      selectedProductId = item.id;
      saveCatalog('Product details saved.');
      renderProductForm();
    });
    document.getElementById('deleteProductButton').addEventListener('click', () => {
      if (!window.confirm(`Delete “${item.name}” from the catalog?`)) return;
      category.items = category.items.filter((other) => other !== item);
      selectedProductId = '';
      saveCatalog('Product deleted.');
      renderProductForm();
    });
  }

  document.getElementById('categorySelect').addEventListener('change', (event) => {
    selectedCategorySlug = event.target.value;
    selectedProductId = '';
    renderProductList();
    renderProductForm();
  });
  document.getElementById('addCategoryButton').addEventListener('click', () => {
    const name = 'New product range';
    const baseSlug = slugify(name);
    const slug = catalog.some((category) => category.slug === baseSlug) ? `${baseSlug}-${catalog.length + 1}` : baseSlug;
    const category = { slug, name, eyebrow: name, description: 'Describe this product range.', items: [] };
    catalog.push(category);
    selectedCategorySlug = slug;
    selectedProductId = '';
    saveCatalog('New range added. Add its products next.');
    renderCategoryForm(category);
  });
  document.getElementById('editCategoryButton').addEventListener('click', () => {
    const category = getSelectedCategory();
    if (category) renderCategoryForm(category);
  });
  document.getElementById('addProductButton').addEventListener('click', () => {
    const category = getSelectedCategory();
    if (!category) return;
    const id = `product-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
    const item = { id, slug: `${category.slug}-new-product`, name: 'New product', desc: '', details: '', art: 'apparel', image: '', gallery: [], features: [], featured: false, adminManaged: true };
    category.items.push(item);
    selectedProductId = id;
    saveCatalog('New product added. Add its details and save.');
    renderProductForm();
  });
  document.getElementById('deleteCategoryButton').addEventListener('click', () => {
    const category = getSelectedCategory();
    if (!category) return;
    if (catalog.length <= 1) {
      document.getElementById('catalogStatus').textContent = 'Keep at least one product range on the site.';
      return;
    }
    if (!window.confirm(`Delete “${category.name}” and all its products?`)) return;
    catalog.splice(catalog.indexOf(category), 1);
    selectedCategorySlug = catalog[0]?.slug || '';
    selectedProductId = '';
    saveCatalog('Product range deleted.');
    renderProductForm();
  });
  renderCategorySelect();
  renderProductList();
  renderProductForm();
  updateStats();

  function renderChartProductSelect() {
    const category = catalog.find((entry) => entry.slug === document.getElementById('chartCategorySelect').value) || catalog[0];
    const select = document.getElementById('chartProductSelect');
    select.innerHTML = (category?.items || []).map((item) => `<option value="${escapeHTML(item.id || item.slug)}">${escapeHTML(item.name)}</option>`).join('') || '<option value="">No products in this range</option>';
    renderChartPreview();
  }
  function getChartProduct() {
    const category = catalog.find((entry) => entry.slug === document.getElementById('chartCategorySelect').value);
    const id = document.getElementById('chartProductSelect').value;
    return category?.items.find((item) => (item.id || item.slug) === id) || null;
  }
  async function renderChartPreview() {
    const sequence = ++chartLoadSequence;
    const item = getChartProduct();
    const preview = document.getElementById('chartPreview');
    const removeButton = document.getElementById('removeChartButton');
    if (!item) {
      preview.innerHTML = '<div class="chart-preview-empty"><span>▤</span><p>Select a product with a size chart.</p></div>';
      removeButton.hidden = true;
      return;
    }
    let chart = null;
    try {
      const response = await fetch(`/api/size-charts/${encodeURIComponent(item.id || item.slug)}`, { credentials: 'same-origin', cache: 'no-store' });
      if (response.ok) chart = await response.blob();
    } catch { /* Show the empty preview when the chart service is unavailable. */ }
    if (sequence !== chartLoadSequence) return;
    if (chartPreviewUrl) URL.revokeObjectURL(chartPreviewUrl);
    chartPreviewUrl = '';
    if (!chart) {
      preview.innerHTML = '<div class="chart-preview-empty"><span>▤</span><p>No size chart photo saved for this product.</p></div>';
      removeButton.hidden = true;
      return;
    }
    const source = chartPreviewUrl = URL.createObjectURL(chart);
    preview.innerHTML = `<img src="${escapeHTML(source)}" alt="${escapeHTML(item.name)} size chart preview">`;
    removeButton.hidden = false;
  }
  document.getElementById('chartCategorySelect').addEventListener('change', renderChartProductSelect);
  document.getElementById('chartProductSelect').addEventListener('change', renderChartPreview);
  document.getElementById('chartFile').addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    const item = getChartProduct();
    if (!file || !item) return;
    if (!file.type.startsWith('image/')) {
      document.getElementById('chartStatus').textContent = 'Choose an image file.';
      event.target.value = '';
      return;
    }
    try {
      const form = new FormData();
      form.append('image', file, file.name);
      await api(`/api/admin/size-charts/${encodeURIComponent(item.id || item.slug)}`, { method: 'PUT', body: form });
      document.getElementById('chartStatus').textContent = 'Size chart saved for this product.';
      await renderChartPreview();
    } catch (error) {
      document.getElementById('chartStatus').textContent = error.message || 'Could not save the chart. Try a smaller image.';
    }
    event.target.value = '';
  });
  document.getElementById('removeChartButton').addEventListener('click', async () => {
    const item = getChartProduct();
    if (!item || !window.confirm(`Remove the size chart for “${item.name}”?`)) return;
    try {
      await api(`/api/admin/size-charts/${encodeURIComponent(item.id || item.slug)}`, { method: 'DELETE' });
      document.getElementById('chartStatus').textContent = 'Size chart removed.';
    } catch (error) {
      document.getElementById('chartStatus').textContent = error.message || 'Could not remove the chart.';
    }
    renderChartPreview();
  });
  renderChartProductSelect();

  document.getElementById('exportBackup').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ format: 'rankinc-site-backup-v1', profile, catalog }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rankinc-site-backup.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  });
  document.getElementById('importBackup').addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const backup = JSON.parse(await file.text());
      if (!Array.isArray(backup.catalog) || !backup.profile) throw new Error('This file is not a Rank Inc. site backup.');
      profile = { ...defaults, ...backup.profile };
      catalog.splice(0, catalog.length, ...backup.catalog);
      const saved = await api('/api/admin/site-data', { method: 'PUT', body: JSON.stringify({ profile, catalog }) });
      window.RANK_REMOTE_SITE_DATA = { ...(window.RANK_REMOTE_SITE_DATA || {}), ...saved };
      window.RANK_SITE_PROFILE = { ...defaults, ...saved.profile };
      window.RANK_PRODUCT_CATALOG = catalog;
      populateSettingsForm();
      window.dispatchEvent(new Event('rankinc:profile-saved'));
      selectedCategorySlug = catalog[0]?.slug || '';
      selectedProductId = '';
      renderCategorySelect();
      renderProductList();
      renderProductForm();
      updateStats();
      document.getElementById('settingsStatus').textContent = 'Backup saved to the website database. Size chart photos are stored separately.';
    } catch (error) {
      document.getElementById('settingsStatus').textContent = error.message || 'Could not import this backup.';
    }
    event.target.value = '';
  });
})();
