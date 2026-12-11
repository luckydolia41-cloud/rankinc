 (async () => {
  await (window.RANK_CATALOG_READY || Promise.resolve());
  const grid = document.getElementById('productCategoryGrid');
  const categories = window.RANK_PRODUCT_CATALOG || [];
  const icons = window.RANK_PRODUCT_ICONS || {};
  if (!grid) return;
  const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  grid.innerHTML = categories.map((category) => {
    const art = category.items?.[0]?.art || 'sheet';
    const productCount = category.items?.length || 0;
    const description = category.description || `Explore ${category.name} from our product range.`;
    return `<a class="category-card" href="category.html?category=${encodeURIComponent(category.slug)}"><span class="category-icon">${icons[art] || icons.sheet || ''}</span><span class="category-card-copy"><h3>${escapeHTML(category.name)}</h3><p>${escapeHTML(description)}</p><span class="category-count">${productCount} ${productCount === 1 ? 'product' : 'products'}</span></span><span class="category-card-cue" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none"><path d="M3.5 10h13m-5-5 5 5-5 5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></span></a>`;
  }).join('');

  const featuredGrid = document.querySelector('.featured-grid');
  if (featuredGrid) {
    const allProducts = categories.flatMap((category) => (category.items || []).map((item) => ({ ...item, categoryName: category.name })));
    let featured = allProducts.filter((item) => item.featured);
    if (!featured.length) featured = allProducts.filter((item) => item.image);
    if (!featured.length) featured = allProducts;
    featuredGrid.innerHTML = featured.slice(0, 3).map((item) => {
      const visual = item.image
        ? `<img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" loading="lazy">`
        : `<span class="range-art-icon">${icons[item.art] || icons.sheet || ''}</span>`;
      return `<a class="product-card" href="product-detail.html?product=${encodeURIComponent(item.slug)}"><div class="product-img">${visual}</div><div class="product-info"><span><span class="product-label">${escapeHTML(item.categoryName)}</span><h3>${escapeHTML(item.name)}</h3></span><span class="product-arrow" aria-hidden="true">↗</span></div></a>`;
    }).join('');
  }
})();
