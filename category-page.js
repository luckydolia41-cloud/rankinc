window.RANK_CATALOG_READY = (async () => {
  await (window.RANK_SITE_DATA_PROMISE || Promise.resolve(null));
  const imageBase = 'https://rankinc.in/wp-content/uploads/2025/09/';
  let categories = [
    {
      slug: 'hospital-apparels', name: 'Hospital apparels', eyebrow: 'Hospital apparels',
      description: 'Explore scrubs, lab coats, surgeons’ gowns, patient apparel and aprons for healthcare teams.',
      items: [
        { name: 'Scrub suit — Green', desc: 'A featured hospital apparel option for clinical teams.', art: 'apparel', image: `${imageBase}image-5-1.jpg` },
        { name: 'Scrub suit — Pink', desc: 'View another color option from the scrub suit range.', art: 'apparel', image: `${imageBase}image-3-1.jpg` },
        { name: 'Scrub suit — Grey', desc: 'Ask us about this featured scrub suit option.', art: 'apparel', image: `${imageBase}image-4-1.jpg` },
        { name: 'Lab coats', desc: 'Medical and laboratory coat options for professional settings.', art: 'gown' },
        { name: 'Surgeons’ gowns', desc: 'Hospital gown options for surgical teams.', art: 'gown' },
        { name: 'Patient apparel & aprons', desc: 'Apparel options for patients and care environments.', art: 'apparel' }
      ]
    },
    {
      slug: 'ot-ward-linen', name: 'O.T. & ward linen', eyebrow: 'O.T. & ward linen',
      description: 'Explore textile essentials for operating theatres and hospital wards. Contact our team to discuss your requirements.',
      items: [
        { name: 'O.T. linen', desc: 'Linen options for operating theatre settings.', art: 'linen' },
        { name: 'Ward linen', desc: 'Textile essentials for everyday ward use.', art: 'linen' },
        { name: 'Reusable O.T. & ward linen', desc: 'Ask our team about available reusable linen options.', art: 'sheet' }
      ]
    },
    {
      slug: 'hospital-bed-mattresses', name: 'Hospital bed mattresses', eyebrow: 'Hospital bed mattresses',
      description: 'Explore hospital bed mattresses, pads and related accessories for patient care spaces.',
      items: [
        { name: 'Hospital bed mattresses', desc: 'Mattress options for hospital bed settings.', art: 'mattress' },
        { name: 'Mattress pads', desc: 'Ask our team about available pads and configurations.', art: 'sheet' },
        { name: 'Mattress accessories', desc: 'Related accessories for hospital mattress requirements.', art: 'pack' }
      ]
    },
    {
      slug: 'preventive-wear', name: 'Preventive wear', eyebrow: 'Preventive wear',
      description: 'Explore preventive wear for healthcare settings. Ask our team about product options and custom requirements.',
      items: [
        { name: 'Preventive wear', desc: 'Protective apparel options for healthcare teams and care settings.', art: 'shield' }
      ]
    },
    {
      slug: 'disposable-surgical-gowns', name: 'Disposable surgical gowns', eyebrow: 'Disposable surgical gowns',
      description: 'Explore the disposable surgical gown range and contact our team about the specifications your facility needs.',
      items: [
        { name: 'Disposable surgical gowns', desc: 'Single-use gown options for surgical and procedural settings.', art: 'gown' }
      ]
    },
    {
      slug: 'disposable-or-ward-linen', name: 'Disposable O.R. & ward linen', eyebrow: 'Disposable O.R. & ward linen',
      description: 'Browse disposable linen categories for operating rooms and wards, with product enquiries handled directly by our team.',
      items: [
        { name: 'Disposable O.R. linen', desc: 'Single-use linen options for operating room settings.', art: 'linen' },
        { name: 'Disposable ward linen', desc: 'Disposable textile essentials for hospital wards.', art: 'sheet' },
        { name: 'Disposable sheets', desc: 'Ask about disposable sheet options for your setting.', art: 'sheet' }
      ]
    },
    {
      slug: 'procedure-packs', name: 'Procedure packs', eyebrow: 'Procedure packs',
      description: 'Explore procedure pack options and ask us about a configuration tailored to your facility’s requirements.',
      items: [
        { name: 'General surgery packs', desc: 'Procedure pack options for general surgery settings.', art: 'pack' },
        { name: 'Orthopedic surgery packs', desc: 'Ask about packs for orthopedic procedures.', art: 'pack' },
        { name: 'Gynecology & obstetric packs', desc: 'Procedure pack options for gynecological and obstetric care.', art: 'pack' },
        { name: 'Cardiac surgery packs', desc: 'Discuss cardiac procedure pack requirements with our team.', art: 'pack' },
        { name: 'ENT surgery packs', desc: 'Ask about packs for ear, nose and throat procedures.', art: 'pack' }
      ]
    },
    {
      slug: 'surgical-drapes', name: 'Surgical drapes', eyebrow: 'Surgical drapes',
      description: 'Explore surgical drape categories for a range of procedures and ask our team about your requirements.',
      items: [
        { name: 'Gynaecology drapes', desc: 'Drape options for gynecological procedures.', art: 'drape' },
        { name: 'Neurology drapes', desc: 'Drape options for neurological procedures.', art: 'drape' },
        { name: 'Orthopaedic drapes', desc: 'Drape options for orthopedic procedures.', art: 'drape' },
        { name: 'Cardiovascular drapes', desc: 'Drape options for cardiovascular procedures.', art: 'drape' }
      ]
    },
    {
      slug: 'surgical-sheets', name: 'Surgical sheets', eyebrow: 'Surgical sheets',
      description: 'Explore surgical sheet options for clinical and procedural settings. Contact us to discuss product details.',
      items: [
        { name: 'Surgical sheets', desc: 'Sheet options for surgical and clinical settings.', art: 'sheet' },
        { name: 'Disposable sheets', desc: 'Ask our team about disposable sheet requirements.', art: 'sheet' },
        { name: 'Procedure sheets', desc: 'Sheets can also be discussed as part of a procedure pack enquiry.', art: 'sheet' }
      ]
    }
  ];

  try {
    const savedCatalog = JSON.parse(localStorage.getItem('rankinc-product-catalog-v1') || 'null');
    if (Array.isArray(savedCatalog) && savedCatalog.length) categories = savedCatalog;
  } catch { /* Keep the built-in catalog if no saved catalog is available. */ }
  if (Array.isArray(window.RANK_REMOTE_SITE_DATA?.catalog)) categories = window.RANK_REMOTE_SITE_DATA.catalog;

  const iconMarkup = {
    apparel: '<svg viewBox="0 0 48 48" fill="none"><path d="m15 9-8 7 5 7-2 17h28l-2-17 5-7-8-7-9 5-9-5Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="m16 10 8 9 8-9M24 19v21" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    gown: '<svg viewBox="0 0 48 48" fill="none"><path d="m15 8-8 7 5 8-2 17h28l-2-17 5-8-8-7-9 5-9-5Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="m17 10 7 8 7-8M20 24h8M24 20v8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    linen: '<svg viewBox="0 0 48 48" fill="none"><path d="M7 14 24 7l17 7-17 8-17-8Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M7 22 24 30l17-8M7 30l17 8 17-8M24 22v16" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    mattress: '<svg viewBox="0 0 48 48" fill="none"><path d="M7 23h34v15H7zM10 23v-7a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v7M12 38v4m24-4v4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 18h8m8 0h8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    shield: '<svg viewBox="0 0 48 48" fill="none"><path d="m24 5 16 7v11c0 10-6.4 16.9-16 21-9.6-4.1-16-11-16-21V12l16-7Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M24 16v16m-8-8h16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    sheet: '<svg viewBox="0 0 48 48" fill="none"><path d="M9 7h30v34H9zM15 15h18M15 23h18M15 31h18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pack: '<svg viewBox="0 0 48 48" fill="none"><path d="m7 15 17-8 17 8v20l-17 8-17-8V15Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="m8 15 16 8 16-8M24 23v19M17 11l16 8" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    drape: '<svg viewBox="0 0 48 48" fill="none"><path d="M7 9h34v30H7zM16 9v30m16-30v30M7 19h34M7 29h34" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>'
  };

  const htmlEscape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const whatsApp = (product) => {
    const profile = window.RANK_SITE_PROFILE || {};
    const number = String(profile.whatsapp || profile.phone || '+919811641315').replace(/\D/g, '');
    const brand = profile.brandName || 'Rank Inc.';
    return `https://wa.me/${number}?text=${encodeURIComponent(`Hi ${brand}, I’d like to know about ${product}.`)}`;
  };

  const imageUrl = (name) => `https://rankinc.in/wp-content/uploads/${name}`;
  const scrubPhotos = [
    { src: imageUrl('2025/09/image-5-1.jpg'), alt: 'Green scrub suit' },
    { src: imageUrl('2025/09/image-3-1.jpg'), alt: 'Pink scrub suit' },
    { src: imageUrl('2025/09/image-4-1.jpg'), alt: 'Grey scrub suit' },
    { src: imageUrl('2026/03/IMG07694-225x300.webp'), alt: 'Hospital scrubs uniform' },
    { src: imageUrl('2026/03/IMG07691-225x300.webp'), alt: 'Medical scrubs uniform' },
    { src: imageUrl('2026/03/IMG07704-225x300.webp'), alt: 'Healthcare staff scrubs' },
    { src: imageUrl('2026/03/IMG07700-225x300.webp'), alt: 'Hospital scrub uniform' }
  ];
  const labCoatPhotos = [
    { src: imageUrl('2026/07/lab-coat-1-300x169.webp'), alt: 'Lab coat' },
    { src: imageUrl('2026/07/lab-coat-3-300x169.webp'), alt: 'Laboratory coat' },
    { src: imageUrl('2026/07/lab-coat-11-300x169.webp'), alt: 'Medical lab coat' },
    { src: imageUrl('2026/07/lab-coat-4-300x169.webp'), alt: 'Lab coat with pockets' }
  ];
  const packPhotos = [
    { src: imageUrl('2026/07/surgical-2.webp'), alt: 'Surgical procedure pack' },
    { src: imageUrl('2026/07/surgical-3.webp'), alt: 'Medical procedure pack' },
    { src: imageUrl('2026/07/surgical-4.webp'), alt: 'Surgical pack supplies' },
    { src: imageUrl('2026/07/surgical-5.webp'), alt: 'Procedure pack contents' },
    { src: imageUrl('2026/07/srgical-Procedure-Packs.webp'), alt: 'Surgical procedure packs' }
  ];
  const slugify = (value) => String(value).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  for (const category of categories) {
    for (const item of category.items) {
      item.slug = `${category.slug}-${slugify(item.name)}`;
      item.id ||= item.slug;
      if (!item.adminManaged && item.name.startsWith('Scrub suit')) {
        const activePhoto = scrubPhotos.find((photo) => photo.alt.toLowerCase().includes(item.name.split('—')[1].trim().toLowerCase()));
        item.gallery = activePhoto ? [activePhoto, ...scrubPhotos.filter((photo) => photo !== activePhoto)] : scrubPhotos;
        item.image = item.gallery[0].src;
        item.details = `${item.name} is a featured option in Rank Inc.’s hospital apparel range. The scrub range is offered in a variety of styles, sizes, colors and fabric options; ask the team about the choices and customization that fit your team.`;
        item.features = ['Styles, sizes, colors and fabric options', 'Department-specific design enquiries', 'Logo embroidery and name printing enquiries'];
      } else if (!item.adminManaged && item.name === 'Lab coats') {
        item.gallery = labCoatPhotos;
        item.image = labCoatPhotos[0].src;
        item.details = 'Rank Inc. offers lab coats for medical and laboratory settings. Ask about sleeve styles, pocket details, sizes, fabric options and customization for your organization.';
        item.features = ['Medical and laboratory coat options', 'Full and half sleeve options', 'Pocket and logo customization enquiries'];
      } else if (!item.adminManaged && category.slug === 'procedure-packs') {
        item.gallery = packPhotos;
        item.image = packPhotos[0].src;
        item.details = `${item.desc} Procedure pack contents can be discussed to match the requirements of your facility and procedure.`;
        item.features = ['Procedure-specific configurations', 'Discuss components and quantities', 'Ask about custom pack requirements'];
      }
      item.gallery ||= item.image ? [{ src: item.image, alt: item.name }] : [];
      item.details ||= `${item.desc} Contact Rank Inc. to ask about product information, available options and your requirements.`;
      item.features ||= ['Ask about available product options', 'Discuss specifications with our team', 'Custom requirement enquiries welcome'];
    }
  }

  window.RANK_PRODUCT_CATALOG = categories;
  window.RANK_PRODUCT_ICONS = iconMarkup;

  const page = document.getElementById('categoryPage');
  const requestedCategory = new URLSearchParams(window.location.search).get('category') || document.body.dataset.category;
  const currentCategory = categories.find((category) => category.slug === requestedCategory);
  if (!page || !currentCategory) return;

  document.title = `${currentCategory.name} — Rank Inc. Medical Textiles`;
  const summary = `Explore ${currentCategory.name.toLowerCase()} from Rank Inc. Ask our team about product options and custom requirements on WhatsApp.`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', summary);

  const productCards = currentCategory.items.map((item) => {
    const art = item.image
      ? `<img src="${htmlEscape(item.image)}" alt="${htmlEscape(item.name)}" loading="lazy">`
      : `<span class="range-art-icon">${iconMarkup[item.art] || iconMarkup.sheet}</span>`;
    return `<a class="range-card" href="product-detail.html?product=${encodeURIComponent(item.slug)}"><div class="range-art" data-art="${htmlEscape(item.art)}">${art}</div><div class="range-info"><span class="range-label">${htmlEscape(currentCategory.name)}</span><h3>${htmlEscape(item.name)}</h3><p>${htmlEscape(item.desc)}</p><span class="text-link">View product details <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3.5 10h13m-5-5 5 5-5 5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div></a>`;
  }).join('');

  const related = categories.filter((category) => category.slug !== currentCategory.slug).map((category) =>
    `<a href="category.html?category=${encodeURIComponent(category.slug)}">${htmlEscape(category.name)}</a>`
  ).join('');

  page.innerHTML = `
    <section class="category-hero"><div class="wrap">
      <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><a href="products.html">Products</a><span aria-hidden="true">/</span><span aria-current="page">${htmlEscape(currentCategory.name)}</span></nav>
      <span class="eyebrow">Product range</span><h1>${htmlEscape(currentCategory.name)}</h1><p>${htmlEscape(currentCategory.description)}</p>
      <div class="category-hero-actions"><a class="btn btn-primary" href="${whatsApp(currentCategory.name)}" target="_blank" rel="noopener noreferrer">Ask us on WhatsApp <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a><a class="btn btn-quiet" href="products.html">Back to all products</a></div>
    </div></section>
    <section class="category-content"><div class="wrap">
      <div class="section-head"><div><span class="eyebrow">Explore the range</span><h2>Products for your care setting.</h2></div><p class="section-copy">Choose a product to start an enquiry. Our team can help with details and custom requirements.</p></div>
      <div class="range-grid${currentCategory.items.length === 1 ? ' single' : ''}">${productCards}</div>
      <div class="category-note"><div><h3>Looking for a specific product or custom option?</h3><p>Send us your requirements and our team will help you explore this range.</p></div><a class="btn btn-primary" href="${whatsApp(currentCategory.name)}" target="_blank" rel="noopener noreferrer">Chat with our team</a></div>
      <div class="section-head" style="margin:55px 0 0"><div><span class="eyebrow">More to explore</span><h2 style="font-size:1.75rem">Other product ranges</h2></div></div>
      <nav class="related-categories" aria-label="Other product categories">${related}</nav>
    </div></section>`;
})();
