(() => {
  const PROFILE_KEY = 'rankinc-site-profile-v1';
  const DEFAULT_PROFILE = {
    brandName: 'RANK INC.',
    brandDescriptor: 'MEDICAL TEXTILES',
    tagline: 'Medical textiles for care teams',
    phone: '+91 98116 41315',
    whatsapp: '+91 98116 41315',
    email: 'rankindia05@gmail.com',
    addressLine1: 'K-214, Sector 5',
    addressLine2: 'Bawana Industrial Area',
    city: 'New Delhi',
    postalCode: '110039',
    country: 'India',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=K-214%20Sector%205%20Bawana%20Industrial%20Area%20New%20Delhi',
    logoUrl: ''
  };

  function readProfile() {
    if (window.RANK_REMOTE_SITE_DATA?.profile) {
      return { ...DEFAULT_PROFILE, ...window.RANK_REMOTE_SITE_DATA.profile };
    }
    try {
      const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
      return { ...DEFAULT_PROFILE, ...(saved && typeof saved === 'object' ? saved : {}) };
    } catch {
      return { ...DEFAULT_PROFILE };
    }
  }

  function digits(value) {
    return String(value || '').replace(/\D/g, '');
  }

  function setAddress(element, profile) {
    if (!element) return;
    const parts = [profile.addressLine1, profile.addressLine2, [profile.city, profile.postalCode].filter(Boolean).join(' — '), profile.country].filter(Boolean);
    element.replaceChildren(...parts.flatMap((part, index) => index ? [document.createElement('br'), document.createTextNode(part)] : [document.createTextNode(part)]));
  }

  function applyProfile() {
    const profile = readProfile();
    const previousName = window.RANK_LAST_APPLIED_BRAND || DEFAULT_PROFILE.brandName;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let textNode;
    while ((textNode = walker.nextNode())) {
      textNode.nodeValue = textNode.nodeValue
        .replace(/Rank Inc\./g, profile.brandName)
        .replace(/RANK INC\./g, profile.brandName)
        .split(previousName).join(profile.brandName);
    }
    document.title = document.title.replace(/Rank Inc\./g, profile.brandName).replace(/RANK INC\./g, profile.brandName).split(previousName).join(profile.brandName);

    document.querySelectorAll('.brand-name').forEach((brand) => {
      const descriptor = brand.querySelector('span');
      brand.childNodes[0].nodeValue = profile.brandName;
      if (descriptor) descriptor.textContent = profile.brandDescriptor;
    });
    document.querySelectorAll('.brand-mark').forEach((mark) => {
      if (!mark.dataset.defaultMarkup) mark.dataset.defaultMarkup = mark.innerHTML;
      if (profile.logoUrl) {
        const image = document.createElement('img');
        image.src = profile.logoUrl;
        image.alt = `${profile.brandName} logo`;
        mark.replaceChildren(image);
      } else {
        mark.innerHTML = mark.dataset.defaultMarkup;
      }
    });

    document.querySelectorAll('.topbar-details span:first-child').forEach((element) => { element.textContent = profile.tagline; });
    document.querySelectorAll('.topbar-inner > span:last-child').forEach((element) => { element.textContent = profile.city; });

    const phone = String(profile.phone || '').trim();
    document.querySelectorAll('a[href^="tel:"]').forEach((link) => {
      link.href = `tel:${digits(phone)}`;
      link.textContent = phone;
    });
    const email = String(profile.email || '').trim();
    document.querySelectorAll('a[href^="mailto:"]').forEach((link) => {
      link.href = `mailto:${email}`;
      link.textContent = email;
    });

    const whatsappNumber = digits(profile.whatsapp || profile.phone);
    document.querySelectorAll('a[href*="wa.me/"]').forEach((link) => {
      let message = `Hi ${profile.brandName}, I’d like to know about your products.`;
      try {
        const previous = new URL(link.href).searchParams.get('text');
        if (previous) message = previous.replace(/Rank Inc\./g, profile.brandName).replace(/RANK INC\./g, profile.brandName);
      } catch { /* Use the default enquiry text. */ }
      link.href = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
    });

    document.querySelectorAll('footer .footer-col').forEach((column) => {
      const heading = column.querySelector('h3');
      if (heading?.textContent.trim().toLowerCase() === 'visit us') setAddress(column.querySelector('p'), profile);
    });
    document.querySelectorAll('.contact-details > div > p').forEach((element) => setAddress(element, profile));
    document.querySelectorAll('a[href*="google.com/maps"]').forEach((link) => { if (profile.mapsUrl) link.href = profile.mapsUrl; });
    window.RANK_SITE_PROFILE = profile;
    window.RANK_LAST_APPLIED_BRAND = profile.brandName;
  }

  window.RANK_DEFAULT_PROFILE = { ...DEFAULT_PROFILE };
  window.RANK_SITE_PROFILE = readProfile();
  window.RANK_APPLY_SITE_PROFILE = applyProfile;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyProfile, { once: true });
  else applyProfile();
  window.addEventListener('rankinc:profile-saved', applyProfile);

  window.RANK_SITE_DATA_PROMISE = fetch('/api/site-data', { credentials: 'same-origin', cache: 'no-store' })
    .then((response) => response.ok ? response.json() : null)
    .then((data) => {
      if (!data || typeof data !== 'object') return null;
      window.RANK_REMOTE_SITE_DATA = data;
      window.RANK_SITE_PROFILE = readProfile();
      if (document.body) applyProfile();
      else document.addEventListener('DOMContentLoaded', applyProfile, { once: true });
      return data;
    })
    .catch(() => null);
})();
