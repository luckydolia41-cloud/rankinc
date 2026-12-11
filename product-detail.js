 (async () => {
  await (window.RANK_CATALOG_READY || Promise.resolve());
  const htmlEscape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const whatsApp = (name) => {
    const profile = window.RANK_SITE_PROFILE || {};
    const number = String(profile.whatsapp || profile.phone || '+919811641315').replace(/\D/g, '');
    const brand = profile.brandName || 'Rank Inc.';
    return `https://wa.me/${number}?text=${encodeURIComponent(`Hi ${brand}, I’d like to know more about ${name}.`)}`;
  };
  const catalog = window.RANK_PRODUCT_CATALOG || [];
  const icons = window.RANK_PRODUCT_ICONS || {};
  const requestedSlug = new URLSearchParams(window.location.search).get('product');
  const page = document.getElementById('productDetail');
  const category = catalog.find((entry) => entry.items.some((item) => item.slug === requestedSlug));
  const item = category?.items.find((entry) => entry.slug === requestedSlug);

  if (!page) return;
  if (!item || !category) {
    document.title = 'Product not found — Rank Inc.';
    page.innerHTML = `<section class="category-hero"><div class="wrap"><span class="eyebrow">Product details</span><h1>We couldn’t find that product.</h1><p>Return to the product overview to explore all Rank Inc. ranges.</p><a class="btn btn-primary" href="products.html">Browse products</a></div></section>`;
    return;
  }

  document.title = `${item.name} — Rank Inc. Medical Textiles`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', `${item.desc} View product photos and information, then contact Rank Inc. on WhatsApp.`);

  const photos = item.gallery || (item.image ? [{ src: item.image, alt: item.name }] : []);
  const whatsappUrl = whatsApp(item.name);
  const galleryMarkup = photos.length
    ? `<div class="product-photo-main"><img id="mainProductImage" src="${htmlEscape(photos[0].src)}" alt="${htmlEscape(photos[0].alt || item.name)}"></div>${photos.length > 1 ? `<div class="product-photo-thumbs" aria-label="Product photos">${photos.map((photo, index) => `<button class="product-photo-thumb${index === 0 ? ' active' : ''}" type="button" data-photo-index="${index}" aria-label="Show photo ${index + 1}"><img src="${htmlEscape(photo.src)}" alt=""></button>`).join('')}</div>` : '<p class="photo-caption">Product photo</p>'}`
    : `<div class="product-photo-illustration" data-art="${htmlEscape(item.art)}"><span class="range-art-icon">${icons[item.art] || icons.sheet || ''}</span><span class="illustration-label">${htmlEscape(item.name)}</span></div><p class="photo-caption">Product illustration · Ask our team for available product photos.</p>`;

  const highlightsMarkup = (item.features || []).map((feature) => `<li><span class="detail-check" aria-hidden="true">✓</span>${htmlEscape(feature)}</li>`).join('');
  const relatedProducts = category.items.filter((other) => other.slug !== item.slug).slice(0, 3);
  const relatedMarkup = relatedProducts.map((other) => {
    const visual = other.image
      ? `<img src="${htmlEscape(other.image)}" alt="${htmlEscape(other.name)}" loading="lazy">`
      : `<span class="range-art-icon">${icons[other.art] || icons.sheet || ''}</span>`;
    return `<a class="range-card" href="product-detail.html?product=${encodeURIComponent(other.slug)}"><div class="range-art" data-art="${htmlEscape(other.art)}">${visual}</div><div class="range-info"><span class="range-label">${htmlEscape(category.name)}</span><h3>${htmlEscape(other.name)}</h3><span class="text-link">View product details <span aria-hidden="true">→</span></span></div></a>`;
  }).join('');

  const sizeChartSection = `
    <section class="size-chart-section" aria-labelledby="sizeChartTitle"><div class="wrap">
      <div class="section-head"><div><span class="eyebrow">Sizing information</span><h2 id="sizeChartTitle">Size chart &amp; product dimensions</h2></div><p class="section-copy">View sizing information for this product.</p></div>
      <div class="size-chart-widget" id="sizeChartWidget" aria-live="polite"><div class="size-chart-empty"><span class="size-chart-icon" aria-hidden="true">↕</span><div><h3>Size chart coming soon</h3><span class="size-chart-status" id="sizeChartStatus" role="status"></span></div></div></div>
    </div></section>`;

  page.innerHTML = `
    <section class="product-detail-hero"><div class="wrap">
      <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><a href="products.html">Products</a><span aria-hidden="true">/</span><a href="category.html?category=${encodeURIComponent(category.slug)}">${htmlEscape(category.name)}</a><span aria-hidden="true">/</span><span aria-current="page">${htmlEscape(item.name)}</span></nav>
      <div class="product-detail-grid">
        <div class="product-gallery" id="productGallery">${galleryMarkup}</div>
        <div class="product-detail-copy"><span class="eyebrow">${htmlEscape(category.name)}</span><h1>${htmlEscape(item.name)}</h1><p>${htmlEscape(item.details)}</p><div class="detail-highlights"><ul>${highlightsMarkup}</ul></div><div class="product-detail-actions"><a class="btn btn-primary" href="${whatsappUrl}" target="_blank" rel="noopener noreferrer">Ask about this product <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a><a class="btn btn-quiet" href="category.html?category=${encodeURIComponent(category.slug)}">Back to ${htmlEscape(category.name)}</a></div><p class="detail-note">No online purchase. Enquire directly with our team on WhatsApp.</p></div>
      </div>
    </div></section>
    <section class="product-information"><div class="wrap product-information-grid"><div><span class="eyebrow">Product information</span><h2>Let’s find the right option for your team.</h2><p>${htmlEscape(item.desc)} Rank Inc. can discuss product options and custom requirements with your organization.</p></div><div class="information-card"><h3>What would you like to know?</h3><ul><li>Available product options</li><li>Specifications for your requirements</li><li>Custom or bulk enquiries</li></ul><a class="text-link" href="${whatsappUrl}" target="_blank" rel="noopener noreferrer">Send a WhatsApp enquiry <span aria-hidden="true">→</span></a></div></div></section>
    ${sizeChartSection}
    ${relatedProducts.length ? `<section class="related-products"><div class="wrap"><div class="section-head"><div><span class="eyebrow">Related products</span><h2>Explore more in ${htmlEscape(category.name)}.</h2></div><a class="text-link" href="${category.slug}.html">View this category <span aria-hidden="true">→</span></a></div><div class="range-grid">${relatedMarkup}</div></div></section>` : ''}
    <section class="contact"><div class="wrap"><div class="contact-panel"><div class="contact-copy"><span class="eyebrow">Need more information?</span><h2>Our team is ready to help.</h2><p>Ask about ${htmlEscape(item.name)} or tell us what your care setting needs.</p></div><a class="btn" href="${whatsappUrl}" target="_blank" rel="noopener noreferrer">Chat with us on WhatsApp</a></div></div></section>`;

  const mainImage = document.getElementById('mainProductImage');
  if (mainImage) {
    mainImage.addEventListener('error', () => {
      mainImage.alt = 'Product photo unavailable';
      mainImage.classList.add('image-unavailable');
    });
  }
  document.getElementById('productGallery')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-photo-index]');
    if (!button) return;
    const photo = photos[Number(button.dataset.photoIndex)];
    const image = document.getElementById('mainProductImage');
    if (!photo || !image) return;
    image.src = photo.src;
    image.alt = photo.alt || item.name;
    document.querySelectorAll('.product-photo-thumb').forEach((thumb) => thumb.classList.remove('active'));
    button.classList.add('active');
  });

  const chartWidget = document.getElementById('sizeChartWidget');
  const chartId = item.id || item.slug;
  let sizeChart = null;
  let sizeChartObjectUrl = null;

  function chartImageSource() {
    if (sizeChart instanceof Blob) {
      if (!sizeChartObjectUrl) sizeChartObjectUrl = URL.createObjectURL(sizeChart);
      return sizeChartObjectUrl;
    }
    return typeof sizeChart === 'string' ? sizeChart : '';
  }

  function renderSizeChart(statusText = '') {
    if (!chartWidget) return;
    const source = chartImageSource();
    chartWidget.innerHTML = source
      ? `<div class="size-chart-saved"><div class="size-chart-photo-frame"><a href="${source}" target="_blank" rel="noopener noreferrer" aria-label="Open size chart photo full size"><img src="${source}" alt="${htmlEscape(item.name)} size chart photo"></a></div><div class="size-chart-photo-copy"><span class="eyebrow">${htmlEscape(item.name)}</span><h3>Size chart photo</h3><p>Open the image to view it at full size.</p><span class="size-chart-status" id="sizeChartStatus" role="status">${htmlEscape(statusText)}</span></div></div>`
      : `<div class="size-chart-empty"><span class="size-chart-icon" aria-hidden="true">↕</span><div><h3>Size chart coming soon</h3><span class="size-chart-status" id="sizeChartStatus" role="status">${htmlEscape(statusText)}</span></div></div>`;

  }

  async function loadSavedSizeChart() {
    try {
      const response = await fetch(`/api/size-charts/${encodeURIComponent(chartId)}`, { credentials: 'same-origin', cache: 'no-store' });
      if (response.ok) sizeChart = await response.blob();
    } catch { /* A missing API or chart shows the empty state. */ }
    renderSizeChart();
  }

  loadSavedSizeChart();
})();
