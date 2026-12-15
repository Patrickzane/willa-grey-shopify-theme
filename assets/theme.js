(function () {
  'use strict';

  const cfg = window.WillaGrey || {
    freeShippingThreshold: 25000,
    routes: {
      cart_url: '/cart',
      cart_add_url: '/cart/add.js',
      cart_change_url: '/cart/change.js',
      cart_js_url: '/cart.js'
    },
    strings: {
      addToBag: 'Add to Bag',
      soldOut: 'Sold Out',
      unavailable: 'Unavailable',
      adding: 'Adding...',
      emptyBag: 'Your shopping bag is currently empty.',
      remove: 'Remove'
    }
  };

  function formatMoney(cents) {
    const dollars = Math.round((Number(cents) || 0) / 100);
    return '$' + dollars.toLocaleString('en-US');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Mobile Navigation Drawer
  const mobileNav = document.querySelector('[data-mobile-nav]');
  const mobileBackdrop = document.querySelector('[data-mobile-nav-backdrop]');

  function toggleMobileNav(open) {
    if (!mobileNav || !mobileBackdrop) return;
    mobileNav.classList.toggle('is-open', open);
    mobileBackdrop.classList.toggle('is-open', open);
    mobileNav.setAttribute('aria-hidden', String(!open));
    mobileBackdrop.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  document.querySelectorAll('[data-mobile-nav-open]').forEach((btn) => {
    btn.addEventListener('click', () => toggleMobileNav(true));
  });
  document.querySelectorAll('[data-mobile-nav-close]').forEach((btn) => {
    btn.addEventListener('click', () => toggleMobileNav(false));
  });
  if (mobileBackdrop) {
    mobileBackdrop.addEventListener('click', () => toggleMobileNav(false));
  }

  // Ajax Cart Drawer
  const cartDrawer = document.querySelector('[data-cart-drawer]');
  const cartBackdrop = document.querySelector('[data-cart-backdrop]');

  function toggleCartDrawer(open) {
    if (!cartDrawer || !cartBackdrop) return;
    cartDrawer.classList.toggle('is-open', open);
    cartBackdrop.classList.toggle('is-open', open);
    cartDrawer.setAttribute('aria-hidden', String(!open));
    cartBackdrop.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  document.querySelectorAll('[data-cart-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      refreshCart().then(() => toggleCartDrawer(true));
    });
  });
  document.querySelectorAll('[data-cart-close]').forEach((btn) => {
    btn.addEventListener('click', () => toggleCartDrawer(false));
  });
  if (cartBackdrop) {
    cartBackdrop.addEventListener('click', () => toggleCartDrawer(false));
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      toggleCartDrawer(false);
      toggleMobileNav(false);
    }
  });

  function renderCart(cart) {
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = cart.item_count;
    });

    const subtotalEl = document.querySelector('[data-cart-subtotal]');
    if (subtotalEl) {
      subtotalEl.textContent = formatMoney(cart.total_price);
    }

    const footerEl = document.querySelector('[data-cart-footer]');
    if (footerEl) {
      footerEl.hidden = cart.item_count === 0;
    }

    const threshold = cfg.freeShippingThreshold || 25000;
    const pct = Math.min(100, Math.round((cart.total_price * 100) / threshold));
    const fillEl = document.querySelector('[data-shipping-fill]');
    if (fillEl) fillEl.style.width = pct + '%';

    const shippingTextEl = document.querySelector('[data-shipping-text]');
    if (shippingTextEl) {
      if (cart.total_price >= threshold) {
        shippingTextEl.textContent = cfg.strings.shippingUnlocked || 'You have unlocked complimentary shipping.';
      } else {
        const rem = formatMoney(threshold - cart.total_price);
        shippingTextEl.textContent = (cfg.strings.shippingProgress || 'You are {{ amount }} away from complimentary shipping.').replace('{{ amount }}', rem);
      }
    }

    const itemsContainer = document.querySelector('[data-cart-items]');
    if (!itemsContainer) return;

    if (!cart.items || cart.items.length === 0) {
      itemsContainer.innerHTML =
        '<div class="wg-drawer__empty">' +
        '<p>' + escapeHtml(cfg.strings.emptyBag) + '</p>' +
        '<a href="/collections/dresses" class="wg-btn wg-btn--primary" data-cart-close>Explore New Arrivals</a>' +
        '</div>';
      return;
    }

    itemsContainer.innerHTML = cart.items
      .map((item, idx) => {
        const line = idx + 1;
        const variantLine =
          item.variant_title && item.variant_title !== 'Default Title'
            ? '<p class="wg-cart-item__variant">' + escapeHtml(item.variant_title) + '</p>'
            : '';
        const imgTag = item.image
          ? '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.product_title) + '" width="90" height="120" loading="lazy">'
          : '';
        return (
          '<div class="wg-cart-item" data-line="' + line + '">' +
            '<a href="' + escapeHtml(item.url) + '" class="wg-cart-item__img-wrap">' + imgTag + '</a>' +
            '<div class="wg-cart-item__info">' +
              '<div class="wg-cart-item__top">' +
                '<a href="' + escapeHtml(item.url) + '" class="wg-cart-item__title">' + escapeHtml(item.product_title) + '</a>' +
                '<span class="wg-cart-item__price">' + formatMoney(item.final_line_price) + '</span>' +
              '</div>' +
              variantLine +
              '<div class="wg-cart-item__controls">' +
                '<div class="wg-qty">' +
                  '<button type="button" class="wg-qty__btn" data-cart-qty="' + line + '" data-qty="' + (item.quantity - 1) + '" aria-label="Decrease quantity">&minus;</button>' +
                  '<span class="wg-qty__val">' + item.quantity + '</span>' +
                  '<button type="button" class="wg-qty__btn" data-cart-qty="' + line + '" data-qty="' + (item.quantity + 1) + '" aria-label="Increase quantity">+</button>' +
                '</div>' +
                '<button type="button" class="wg-link-muted" data-cart-qty="' + line + '" data-qty="0">' + escapeHtml(cfg.strings.remove || 'Remove') + '</button>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function refreshCart() {
    return fetch(cfg.routes.cart_js_url)
      .then((res) => res.json())
      .then((cart) => {
        renderCart(cart);
        return cart;
      })
      .catch(() => null);
  }

  if (cartDrawer) {
    cartDrawer.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cart-qty]');
      if (!btn) return;
      const line = Number(btn.getAttribute('data-cart-qty'));
      const quantity = Number(btn.getAttribute('data-qty'));
      fetch(cfg.routes.cart_change_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ line, quantity })
      })
        .then((res) => res.json())
        .then((cart) => renderCart(cart))
        .catch(() => null);
    });
  }

  // Product Detail Page (PDP): Swatches, Variant Lookup, Gallery & Ajax Add-to-Bag
  const pdpSection = document.querySelector('[data-product-section]');
  if (pdpSection) {
    const mainImg = pdpSection.querySelector('[data-pdp-main-img]');
    const thumbs = pdpSection.querySelectorAll('[data-pdp-thumb]');
    const variantsScript = pdpSection.querySelector('[data-product-variants]');
    const variantIdInput = pdpSection.querySelector('[data-variant-id]');
    const priceEl = pdpSection.querySelector('[data-pdp-price-val]');
    const addBtn = pdpSection.querySelector('[data-add-to-bag]');
    const productForm = pdpSection.querySelector('[data-product-form]');

    thumbs.forEach((thumb) => {
      thumb.addEventListener('click', () => {
        const src = thumb.getAttribute('data-pdp-thumb');
        if (mainImg && src) mainImg.src = src;
        thumbs.forEach((t) => t.classList.remove('is-active'));
        thumb.classList.add('is-active');
      });
    });

    let variants = [];
    if (variantsScript) {
      try {
        variants = JSON.parse(variantsScript.textContent);
      } catch (err) {
        variants = [];
      }
    }

    pdpSection.querySelectorAll('[data-option-input]').forEach((input) => {
      input.addEventListener('change', () => {
        const idx = Number(input.getAttribute('data-option-input'));
        const label = pdpSection.querySelector('[data-option-selected-label="' + idx + '"]');
        if (label) label.textContent = input.value;

        const selected = [];
        pdpSection.querySelectorAll('[data-option-index]').forEach((group) => {
          const checked = group.querySelector('input:checked');
          if (checked) selected.push(checked.value);
        });

        const matched = variants.find((v) =>
          selected.every((val, i) => v.options && v.options[i] === val)
        );

        if (!matched) {
          if (addBtn) {
            addBtn.disabled = true;
            addBtn.textContent = cfg.strings.unavailable || 'Unavailable';
          }
          return;
        }

        if (variantIdInput) variantIdInput.value = matched.id;
        if (priceEl) priceEl.textContent = formatMoney(matched.price);

        if (addBtn) {
          addBtn.disabled = !matched.available;
          addBtn.textContent = matched.available
            ? (cfg.strings.addToBag || 'Add to Bag')
            : (cfg.strings.soldOut || 'Sold Out');
        }

        if (matched.featured_image && matched.featured_image.src && mainImg) {
          mainImg.src = matched.featured_image.src;
          const mediaId = matched.featured_media && matched.featured_media.id;
          if (mediaId) {
            thumbs.forEach((t) => {
              t.classList.toggle('is-active', Number(t.getAttribute('data-media-id')) === mediaId);
            });
          }
        }
      });
    });

    if (productForm) {
      productForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!addBtn || addBtn.disabled) return;
        const originalText = addBtn.textContent;
        addBtn.disabled = true;
        addBtn.textContent = cfg.strings.adding || 'Adding...';

        const formData = new FormData(productForm);
        fetch(cfg.routes.cart_add_url, {
          method: 'POST',
          body: formData
        })
          .then((res) => {
            if (!res.ok) throw new Error('Cart add failed');
            return res.json();
          })
          .then(() => refreshCart())
          .then(() => {
            toggleCartDrawer(true);
            addBtn.disabled = false;
            addBtn.textContent = originalText;
          })
          .catch(() => {
            addBtn.disabled = false;
            addBtn.textContent = originalText;
          });
      });
    }
  }

  // Collection Sort & Filter Panel
  const sortSelect = document.querySelector('[data-collection-sort]');
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      const url = new URL(window.location.href);
      url.searchParams.set('sort_by', sortSelect.value);
      window.location.href = url.toString();
    });
  }

  const filterPanel = document.querySelector('[data-filter-panel]');
  document.querySelectorAll('[data-filter-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!filterPanel) return;
      const open = !filterPanel.classList.contains('is-open');
      filterPanel.classList.toggle('is-open', open);
      document.body.style.overflow = open ? 'hidden' : '';
    });
  });
})();
