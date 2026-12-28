(function () {
  'use strict';

  // Same rule as the storefront's isHouseProduct() (cart.js).
  function isHouseProductAdmin(p) {
    return !!p && (!p.vendorId || p.vendorId === 'vendor-janedore' || String(p.brand || '').trim().toUpperCase() === 'JANEDORE');
  }
  // Free delivery is the brand's own offer (vendor.freeDeliveryOffer,
  // Admin > Brands): every product of a brand with one qualifies. Same
  // rule as cart.js/server.js; used by the Free Delivery automated
  // collection here and in admin-collections.js.
  window._isFreeDeliveryBrandProduct = function(product) {
    if (!product) return false;
    var house = isHouseProductAdmin(product);
    var v = (window._vendorsData || []).find(function(x) { return x.id === (house ? 'vendor-janedore' : product.vendorId); });
    var o = v && v.freeDeliveryOffer;
    // Brands offering free collection count too.
    return !!(o && Number(o.minimum) > 0) || !!(v && v.collectionOffer && v.collectionOffer.area);
  };

  if (!window._adminDB) return;

  var esc               = window._esc;
  var safeEl            = window._safeEl;
  var safeUrl            = window._safeUrl;
  var fmt               = window._fmt;
  var showToast         = window._showToast;
  var isSuperAdmin      = window._isSuperAdmin;
  var requireSuperAdmin = window._requireSuperAdmin;
  var productsRef       = window._productsRef;
  var vendorsRef        = window._adminDB.collection('vendors');

  // Vendors tab only populates window._vendorsData when visited, which left
  // resolveVendorId() falling through to the stale hardcoded map (or the
  // 'janedore' bug below) on any session where Products was used first.
  // Fetching here too means it's ready by the time a human finishes filling
  // out the product form, regardless of which admin tab was opened first.
  if (!window._vendorsData) {
    vendorsRef.get().then(function(snap) {
      if (!window._vendorsData) {
        window._vendorsData = snap.docs.map(function(d) { return Object.assign({ id: d.id }, d.data()); });
      }
      _backfillVendorIds();
    }).catch(function() {});
  }

  // One-time repair for products whose vendorId doesn't match their own
  // brand field. Covers two distinct cases: an "orphaned" vendorId that
  // doesn't match any real vendor doc (e.g. the old 'janedore' literal
  // bug), and a "mismatched" vendorId that IS a real, valid vendor — just
  // the WRONG one (e.g. a product left pointing at vendor-janedore from
  // before its Brand dropdown was changed to another brand). Always
  // re-derives from the brand field and corrects on any disagreement,
  // same as the save-time logic in _handleProductSubmit below.
  function _backfillVendorIds() {
    var vendors = window._vendorsData || [];
    var products = window._allProducts || [];
    if (!vendors.length || !products.length) return;
    products.forEach(function(p) {
      var correctId = resolveVendorId(p.brand);
      if (correctId && correctId !== p.vendorId) {
        productsRef.doc(p.id).update({ vendorId: correctId }).then(function() {
          p.vendorId = correctId;
        }).catch(function(e) { console.error('Vendor backfill failed for', p.id, e); });
      }
    });
  }
  window._backfillVendorIds = _backfillVendorIds;

  function getProductCategoryRecords() {
    return (window._adminCategoriesData || []).slice().sort(function (a, b) {
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
  }

  function getProductCategorySlugs() {
    var values = getProductCategoryRecords().map(function (category) { return String(category.slug || category.id || '').trim(); }).filter(Boolean);
    (window._allProducts || []).forEach(function (product) { if (product.category && values.indexOf(product.category) === -1) values.push(product.category); });
    return values.sort(function (a, b) { return a.localeCompare(b); });
  }

  // One category per product, from the category tree (taxonomy.js),
  // grouped by department. A category saved before the tree (e.g.
  // Bottoms) stays selected and marked "old" until it's re-picked.
  function renderProductCategoryOptions(product) {
    var T = window.JDTaxonomy;
    var current = product.category || '';
    var known = T.DEPARTMENTS.some(function (d) { return d.categories.some(function (c) { return c.slug === current; }); });
    var old = current && !known ? '<option value="' + esc(current) + '" selected>' + esc(T.label(current)) + ' (old, please re-pick)</option>' : '';
    var none = !current ? '<option value="" selected disabled>Pick a category</option>' : '';
    return none + old + T.DEPARTMENTS.map(function (d) {
      return '<optgroup label="' + esc(d.name) + '">' + d.categories.map(function (c) {
        var parent = c.parent ? T.category(c.parent) : null;
        var label = parent ? parent.name + ' › ' + c.name : c.name;
        return '<option value="' + esc(c.slug) + '"' + (c.slug === current ? ' selected' : '') + '>' + esc(label) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
  }

  function renderProductGenderOptions(product) {
    var current = window.JDTaxonomy.genderOf(product);
    return window.JDTaxonomy.GENDERS.map(function (g) {
      return '<option value="' + g[0] + '"' + (g[0] === current ? ' selected' : '') + '>' + esc(g[1]) + '</option>';
    }).join('');
  }

  var SIZE_UNITS = ['Custom','OS','XS–XXL','UK','EU','US','cm','inches'];

  // Single source of truth for turning the raw "Sizes" text field into
  // the actual size strings the product is saved with (e.g. "3, 4, 5"
  // with unit "UK" becomes ["UK 3","UK 4","UK 5"]). Used both for the
  // live preview/stock-grid editing and the final save, so a variant's
  // stock-by-size keys always match the sizes the product is saved
  // with — building them from two slightly different computations was
  // the exact bug class this whole feature exists to fix.
  function computeSizesList(rawValue, unit) {
    return (rawValue || '').split(',').map(function(s){ return s.trim(); }).filter(Boolean).map(function(s) {
      if (unit === 'OS' || unit === 'XS–XXL' || unit === 'Custom') return s;
      return s.toLowerCase().indexOf(unit.toLowerCase()) === 0 ? s : unit + ' ' + s;
    });
  }

  var SIZE_PRESETS = {
    'clothing':    { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'dresses':     { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'tops':        { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'bottoms':     { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'jackets':     { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'coats':       { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'sets':        { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'jumpsuits':   { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'skirts':      { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'trousers':    { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'shorts':      { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'knitwear':    { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'swimwear':    { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'activewear':  { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'lingerie':    { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    'heels':       { unit: 'UK', sizes: 'UK 3, UK 4, UK 5, UK 6, UK 7, UK 8' },
    'flats':       { unit: 'UK', sizes: 'UK 3, UK 4, UK 5, UK 6, UK 7, UK 8' },
    'boots':       { unit: 'UK', sizes: 'UK 3, UK 4, UK 5, UK 6, UK 7, UK 8' },
    'sneakers':    { unit: 'UK', sizes: 'UK 3, UK 4, UK 5, UK 6, UK 7, UK 8' },
    'sandals':     { unit: 'UK', sizes: 'UK 3, UK 4, UK 5, UK 6, UK 7, UK 8' },
    'mules':       { unit: 'UK', sizes: 'UK 3, UK 4, UK 5, UK 6, UK 7, UK 8' },
    'loafers':     { unit: 'UK', sizes: 'UK 3, UK 4, UK 5, UK 6, UK 7, UK 8' },
    'jewelry':     { unit: 'OS', sizes: '' },
    'sunglasses':  { unit: 'OS', sizes: '' },
    'eyewear':     { unit: 'OS', sizes: '' },
    'scarves':     { unit: 'OS', sizes: '' },
    'belts':       { unit: 'Custom', sizes: 'XS, S, M, L' },
    'hats':        { unit: 'Custom', sizes: 'S/M, M/L, L/XL' },
    'hair-accessories': { unit: 'OS', sizes: '' },
    'gloves':      { unit: 'Custom', sizes: 'S, M, L' },
    'iphone-cases': { unit: 'Custom', sizes: 'iPhone 13, iPhone 14, iPhone 15, iPhone 16' },
    'extensions':  { unit: 'inches', sizes: '16, 18, 20, 22, 24' },
    'clip-ins':    { unit: 'inches', sizes: '16, 18, 20, 22, 24' },
    'hair-pieces': { unit: 'OS', sizes: '' },
    'parfum':      { unit: 'OS', sizes: '' },
    'body-care':   { unit: 'OS', sizes: '' },
    'candles':     { unit: 'OS', sizes: '' },
    'homeware':    { unit: 'OS', sizes: '' },
    'handbags':    { unit: 'OS', sizes: '' },
    'clutches':    { unit: 'OS', sizes: '' },
    'tote-bags':   { unit: 'OS', sizes: '' },
    'shoulder-bags': { unit: 'OS', sizes: '' },
    'crossbody-bags': { unit: 'OS', sizes: '' },
    'backpacks':   { unit: 'OS', sizes: '' },
    'mini-bags':   { unit: 'OS', sizes: '' }
  };

  var BRANDS   = ['JANEDORE','NIRIUS CO','THATO'];
  var STATUSES = ['active', 'draft', 'archived'];

  // New, Sale, and Sold Out are now computed automatically from the
  // product's actual data (date added, sale price, stock) — see
  // getProductBadges() in product-detail.js — so they're no longer
  // offered as manual choices here. Only Pre-order stays staff-set.
  var BADGE_PRESETS = ['pre-order'];
  var RESERVED_BADGE_VALUES = ['new', 'sale', 'sold out', 'sold'];

  // Hardcoded fallback for when window._vendorsData isn't loaded yet
  // (it's only populated after visiting the Vendors tab this session) —
  // these IDs rot the moment a vendor record is deleted/recreated
  // through the admin UI, since that generates a brand-new Firestore
  // doc ID this map never finds out about. resolveVendorId() below
  // always prefers the live vendor list when it's available, and only
  // falls back to this map when it isn't.
  var VENDOR_ID_MAP = {
    'JANEDORE': 'vendor-janedore',
    'NIRIUS CO': 'vendor-nirius',
    'THATO': 'vendor-thato'
  };

  function resolveVendorId(brandName) {
    var needle = (brandName || '').toLowerCase().trim();
    if (!needle) return null;
    var live = (window._vendorsData || []).find(function(v) {
      return (v.brand && v.brand.toLowerCase().trim() === needle) || (v.name && v.name.toLowerCase().trim() === needle);
    });
    if (live) return live.id;
    var mapKey = Object.keys(VENDOR_ID_MAP).find(function(k) { return k.toLowerCase() === needle; });
    return mapKey ? VENDOR_ID_MAP[mapKey] : null;
  }

  function markdownToHtml(text) {
    if (!text) return '';
    // Existing product descriptions are stored as HTML. When an admin opens
    // and saves one without converting it back to plain text, keep that HTML
    // instead of wrapping every existing tag in another paragraph.
    if (/<\/?[a-z][^>]*>/i.test(text)) return text;
    text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    var lines = text.split('\n');
    var output = [];
    var inList = false;
    lines.forEach(function(line) {
      var trimmed = line.trim();
      if (/^[\*\-]\s+/.test(trimmed)) {
        if (!inList) { output.push('<ul>'); inList = true; }
        output.push('<li>' + trimmed.replace(/^[\*\-]\s+/, '') + '</li>');
      } else {
        if (inList) { output.push('</ul>'); inList = false; }
        if (trimmed.length > 0) output.push('<p>' + trimmed + '</p>');
      }
    });
    if (inList) output.push('</ul>');
    return output.join('');
  }

  // ── SLUG HELPERS ─────────────────────────────────────────────
  // New products get a slug generated from their name. Existing products
  // keep whatever slug they already have — it is never regenerated on edit.

  function _slugify(name) {
    return (name || '').toString().toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'product';
  }

  function _uniqueSlug(base, allProducts, excludeId) {
    var taken = {};
    allProducts.forEach(function(p) {
      if (p.slug && p.id !== excludeId) taken[p.slug] = true;
    });
    var slug = base, n = 2;
    while (taken[slug]) { slug = base + '-' + n; n++; }
    return slug;
  }

  // ── DIRECT CLOUDINARY UPLOAD ──────────────────────────────────
  // Skips Cloudinary's upload widget (its own popup UI on top of the
  // device file picker) and instead opens the native file picker
  // directly, then uploads each file straight to Cloudinary's REST
  // endpoint (signed, via window._cloudinaryUpload in admin.js). onSuccess fires once per file, as soon as that file is done,
  // so images appear one by one instead of waiting for a batch to finish.
  // multiple defaults to true (the product media pool's own behavior);
  // pass false for a single-image field like a vendor's logo/hero image.
  window._uploadToCloudinary = function(onSuccess, multiple) {
    if (!window.CLOUDINARY_CLOUD_NAME) { showToast('Cloudinary cloud name not configured.', 'error'); return; }

    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp';
    input.multiple = multiple !== false;
    input.style.display = 'none';
    document.body.appendChild(input);

    input.onchange = function() {
      var files = Array.prototype.slice.call(input.files || []);
      if (input.parentNode) input.parentNode.removeChild(input);
      if (files.length === 0) return;

      files.forEach(function(file) {
        if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
          showToast(file.name + ' is not a supported image type', 'error');
          return;
        }
        if (file.size > 20000000) {
          showToast(file.name + ' is too large (max 20MB)', 'error');
          return;
        }
        // Signed when the server is set up for it (admin.js).
        window._cloudinaryUpload(file, 'image')
          .then(function(result) { onSuccess(result.secure_url); })
          .catch(function(err) {
            showToast('Upload failed: ' + err.message, 'error');
          });
      });
    };

    input.click();
  };

  function notifyPreorderDateChanged(productId, oldDate) {
    if (!window._currentUser || !window._currentUser.getIdToken) return;
    window._currentUser.getIdToken().then(function(token) {
      return fetch('/api/preorder-date-changed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ productId: productId, oldDate: oldDate })
      });
    }).then(function(r) { return r && r.json(); }).then(function(d) {
      if (d && d.sent) showToast('Updated dispatch date emailed to ' + d.sent + ' customer' + (d.sent === 1 ? '' : 's'));
    }).catch(function(e) { console.warn('[PREORDER_DATE]', e.message); });
  }

  function saveProduct(productData, onSaved) {
    if (!window._currentUser || !window._roleResolved) { showToast('Not authenticated', 'error'); return; }
    if (!isSuperAdmin()) {
      if (!window._currentVendorId) { showToast('No vendor scope. Cannot save product.', 'error'); return; }
      productData.vendorId = window._currentVendorId;
    }
    var ref = productData.id ? productsRef.doc(productData.id) : productsRef.doc(productData.sku || ('prod-' + Date.now()));
    productData.id = ref.id;
    ref.set(productData, { merge: true }).then(function() {
      showToast('Product saved');
      if (onSaved) onSaved();
      window._loadProducts();
      window._renderProductsTab();
    }).catch(function(e) { showToast('Error: ' + e.message, 'error'); });
  }

  window.deleteProduct = function(productId) {
    if (!requireSuperAdmin('deleteProduct')) return;
    if (!confirm('Delete this product? This cannot be undone.')) return;
    productsRef.doc(productId).delete().then(function() {
      showToast('Product deleted');
      window._loadProducts();
      window._renderProductsTab();
    }).catch(function(e) { showToast('Error: ' + e.message, 'error'); });
  };

  // Create-product + the "⋯" actions menu render in the dark top bar
  // itself, next to "Products", same as Orders — not as a second row
  // inside the white content area below.
  var PRODUCT_TAB_LABELS = { all: 'All', active: 'Active', draft: 'Draft', archived: 'Archived' };

  // Create-product + the "⋯" actions menu render in the dark top bar
  // itself, next to "Products", same as Orders — not as a second row
  // inside the white content area below.
  var PRODUCT_TAB_LABELS = { all: 'All', active: 'Active', draft: 'Draft', archived: 'Archived' };

  window._renderProductsTab = function() {
    var mc = safeEl('main-content');
    if (!mc) return;
    document.body.classList.remove('product-editor-open');
    _backfillVendorIds();
    var canAdd = isSuperAdmin() || window._currentUserRole === 'VENDOR';

    var topActionsEl = safeEl('top-nav-actions');
    if (topActionsEl) {
      topActionsEl.innerHTML =
        (canAdd
          ? '<button class="orders-create-btn" onclick="window._openProductForm(null)" aria-label="Add product" title="Add product">' +
              '<i class="ph ph-plus-circle"></i>' +
            '</button>'
          : '') +
        // Actions: select products, then delete them (Super Admin only,
        // like deleting one product).
        (isSuperAdmin()
          ? '<div class="admin-bulk-actions-wrap"><button class="orders-actions-btn" type="button" onclick="window._toggleCatalogActions(event,\'products\')" aria-label="Product actions" title="Actions"><i class="ph ph-dots-three"></i></button>' +
              '<div class="admin-catalog-actions" id="products-actions-menu" hidden><div class="admin-catalog-actions-title">Actions</div>' +
                '<button type="button" onclick="window._catalogBulkStart(\'products\')"><i class="ph ph-check-circle"></i> Select products</button>' +
              '</div></div>'
          : '');
    }

    mc.innerHTML =
      (window._currentUserRole === 'VENDOR' ? '<div class="vendor-scope-bar">Showing your brand products only</div>' : '') +
      '<div id="products-toolbar-wrap"></div>' +
      '<div id="products-list-wrap"></div>';

    renderProductsToolbar();
    window._filterProducts();
  };

  function renderProductsToolbar() {
    var toolbarWrap = safeEl('products-toolbar-wrap');
    if (!toolbarWrap) return;
    toolbarWrap.innerHTML =
      '<div class="orders-search-row">' +
        '<div class="orders-search-wrap">' +
          '<i class="ph ph-magnifying-glass"></i>' +
          '<input class="orders-search-input" id="product-search" placeholder="Search products" oninput="window._filterProducts()">' +
        '</div>' +
        '<button class="orders-sort-btn" aria-label="Sort" title="Sort">' +
          '<i class="ph ph-arrows-down-up"></i>' +
        '</button>' +
        '<div class="orders-filter-menu-wrap">' +
          '<button class="orders-filter-btn" id="orders-filter-btn" onclick="window._toggleOrdersFilterPopover(event)" aria-label="Filter">' +
            '<i class="ph ph-funnel-simple"></i>' +
          '</button>' +
          '<div class="orders-filter-popover" id="orders-filter-popover" onclick="event.stopPropagation()">' +
            '<label class="orders-filter-popover-label">Category</label>' +
            '<select class="filter-select" id="product-cat-filter" onchange="window._filterProducts()">' +
              '<option value="">All Categories</option>' +
              getProductCategorySlugs().map(function(c){ return '<option value="'+esc(c)+'">'+esc(c.replace(/-/g,' ').replace(/\b\w/g,function(l){return l.toUpperCase();}))+'</option>'; }).join('') +
            '</select>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="orders-tabs" id="products-tabs"></div>';
    renderProductTabs();
  }

  function renderProductTabs() {
    var tabsEl = safeEl('products-tabs');
    if (!tabsEl) return;
    var active = window._productTab || 'all';
    tabsEl.innerHTML = Object.keys(PRODUCT_TAB_LABELS).map(function (t) {
      return '<button class="orders-tab' + (active === t ? ' active' : '') + '" onclick="window._setProductTab(\'' + t + '\')">' +
        PRODUCT_TAB_LABELS[t] +
      '</button>';
    }).join('');
  }

  window._setProductTab = function (tab) {
    window._productTab = tab;
    renderProductTabs();
    window._filterProducts();
  };

  window._refreshProducts = function() { showToast('Refreshing...'); window._loadProducts(); };

  function renderEmptyState() {
    if (window._currentUserRole === 'ADMIN') {
      return '<div class="orders-empty-state"><div class="orders-empty-icon"><i class="ph-light ph-package"></i></div><div class="orders-empty-title">No products yet</div><div class="orders-empty-sub">Products from all brands will appear here once added.</div></div>';
    }
    return '<div class="orders-empty-state"><div class="orders-empty-icon"><i class="ph-light ph-package"></i></div><div class="orders-empty-title">Add your first product</div><div class="orders-empty-sub">Your products will appear here.</div><button class="orders-empty-btn" onclick="window._openProductForm(null)"><i class="ph-light ph-plus" style="font-size:15px;"></i> Add product</button></div>';
  }

  function renderFilteredProducts(filtered) {
    var listWrap = safeEl('products-list-wrap');
    if (!listWrap) return;
    if (filtered.length === 0) {
      listWrap.innerHTML = (window._allProducts || []).length === 0
        ? renderEmptyState()
        : '<div class="orders-empty-state"><i class="ph ph-magnifying-glass orders-empty-icon"></i><div class="orders-empty-title">No products found</div></div>';
      return;
    }
    listWrap.innerHTML = '<div class="products-list" id="products-list">' + filtered.map(renderProductRow).join('') + '</div>';
  }

  // Active reads like Orders' paid/fulfilled, draft like processing —
  // archived is the one status that stays a flat grey pill.
  var PRODUCT_STATUS_BADGE_STYLE = {
    active:   'background:var(--success-soft);color:var(--success);',
    draft:    'background:var(--accent-soft);color:var(--accent);',
    archived: 'background:var(--surface3);color:var(--muted);',
    // Brand suspended or inactive (Admin > Brands): product is hidden
    // from the storefront, flagged here regardless of its own status.
    inactive: 'background:#fbeaea;color:#c0392b;'
  };

  function brandInactiveForProduct(p) {
    if (isHouseProductAdmin(p)) return false;
    var list = window._vendorsData || [];
    var v = list.find(function (x) { return x.id === p.vendorId; });
    if (!v && p.brand) v = list.find(function (x) { return String(x.name || x.brand || '').trim().toUpperCase() === String(p.brand).trim().toUpperCase(); });
    var st = v ? String(v.status || '').toLowerCase() : '';
    return st === 'suspended' || st === 'inactive';
  }

  function renderProductRow(p) {
    var firstVariant = (p.variants && p.variants[0]) || {};
    var firstImages  = firstVariant.images || { model:[], ghost:[], detail:[] };
    var allImages = p.category === 'jewelry'
      ? [].concat(firstImages.model||[], firstImages.ghost||[], firstImages.detail||[])
      : [].concat(firstImages.ghost||[], firstImages.model||[], firstImages.detail||[]);
    var thumb = safeUrl(allImages[0] || '');
    var stockLabel = esc(String(p.stock)) + ' available';
    var inactive = brandInactiveForProduct(p);
    var status = inactive ? 'inactive' : (p.status || 'draft');
    var badgeStyle = PRODUCT_STATUS_BADGE_STYLE[status] || PRODUCT_STATUS_BADGE_STYLE.draft;
    return '<div class="products-row admin-selectable-row" data-catalog-id="' + esc(p.id) + '" onclick="window._catalogBulkToggle(event,\'products\',\'' + esc(p.id) + '\',function(){window._openProductForm(\'' + esc(p.id) + '\')})">' +
        '<span class="admin-select-check"><i class="ph ph-check"></i></span>' +
        (thumb ? '<img src="'+esc(thumb)+'" class="pi-thumb" onerror="this.style.display=\'none\'" style="width:40px;height:40px;object-fit:cover;border-radius:4px;margin-right:12px;flex-shrink:0;">' : '<div style="width:40px;height:40px;border-radius:4px;background:var(--surface2);margin-right:12px;flex-shrink:0;"></div>') +
        '<div style="flex:1;min-width:0;">' +
          '<div class="pi-name">' + esc(p.name) + '</div>' +
          '<div class="pi-meta">' +
            (p.stock <= 3 ? '<span style="color:var(--danger);font-weight:600;">' + stockLabel + '</span>' : stockLabel) +
            (p.brand ? ' · <span style="font-weight:600;font-size:11px;">' + esc(p.brand) + '</span>' : '') +
          '</div>' +
        '</div>' +
        (isSuperAdmin() && window._sizeGuideNeedsApproval && window._sizeGuideNeedsApproval(p) ? '<span class="badge" style="margin-right:6px;background:#fff4e5;color:#8a5300;">Size guide to approve</span>' : '') +
        '<span class="badge" style="' + badgeStyle + '">' + esc(status) + '</span>' +
    '</div>';
  }
  // Exposed so admin search can show a matched product looking
  // identical to how it looks in the Products list itself.
  window._renderProductRowHTML = renderProductRow;

  window._filterProducts = function() {
    var allProducts = window._allProducts || [];
    var search  = (safeEl('product-search')     || {}).value || '';
    var cat     = (safeEl('product-cat-filter') || {}).value || '';
    var tab     = window._productTab || 'all';
    search = search.toLowerCase();
    var filtered = allProducts.filter(function(p) {
      if (cat && p.category !== cat) return false;
      if (tab !== 'all' && (p.status || 'draft') !== tab) return false;
      if (search && (p.name+p.brand+(p.sku||'')).toLowerCase().indexOf(search) === -1) return false;
      return true;
    });
    renderFilteredProducts(filtered);
  };

  // ── MEDIA POOL ───────────────────────────────────────────────

  var _mediaPool = [];

  // Media is saved as product.media (in its dragged order), so photos
  // not picked for a colour yet are kept too; then any colour photo
  // missing from it (products saved before media was).
  function _poolFromProduct(p) {
    var seen = {}; var pool = [];
    (Array.isArray(p.media) ? p.media : []).forEach(function(u) {
      var s = safeUrl(u);
      if (s && !seen[s]) { seen[s] = true; pool.push(s); }
    });
    (p.variants || []).forEach(function(v) {
      var imgs = v.images || {};
      [].concat(imgs.model||[], imgs.ghost||[], imgs.detail||[]).forEach(function(u) {
        var s = safeUrl(u);
        if (s && !seen[s]) { seen[s] = true; pool.push(s); }
      });
    });
    return pool;
  }

  // Which colour and kind of photo each picture is used as, from the
  // colours' photo pickers; shown on its tile.
  var IMG_TYPE_LABEL = { model: 'Model', ghost: 'Flat lay', detail: 'Detail' };
  function _mediaUses() {
    var uses = {};
    document.querySelectorAll('#variants-container .variant-block').forEach(function(block) {
      var vi = block.getAttribute('data-variant-index');
      var colorEl = block.querySelector('[name="variant-color-' + vi + '"]');
      var colour = (colorEl && colorEl.value.trim()) || 'Colour ' + (Number(vi) + 1);
      ['model', 'ghost', 'detail'].forEach(function(type) {
        var sel = block.querySelector('select[data-img-type="' + type + '"]');
        if (!sel) return;
        Array.from(sel.selectedOptions).forEach(function(o) { (uses[o.value] = uses[o.value] || []).push(colour + ' · ' + IMG_TYPE_LABEL[type]); });
      });
    });
    return uses;
  }

  function _renderMediaPool() {
    var grid = safeEl('media-pool-grid');
    if (!grid) return;
    // Selections first, so the tiles can say what each photo is used as.
    _renderAllVariantImageSelectors();
    var uses = _mediaUses();
    grid.innerHTML = _mediaPool.map(function(url, i) {
      var used = uses[url] || [];
      return '<div class="pe-media-tile" data-index="' + i + '">' +
        '<img src="' + esc(url) + '" alt="" draggable="false" onerror="this.parentElement.style.opacity=\'0.3\'">' +
        '<button type="button" class="pe-media-remove" onclick="window._removeFromPool(' + i + ')" aria-label="Remove photo"><i class="ph ph-x"></i></button>' +
        '<span class="pe-media-tag' + (used.length ? '' : ' unused') + '">' + esc(used.length ? used[0] + (used.length > 1 ? ' +' + (used.length - 1) : '') : 'Not used') + '</span>' +
      '</div>';
    }).join('') +
      '<button type="button" class="pe-media-tile pe-media-add" onclick="window._uploadToPool()" aria-label="Add photos"><i class="ph ph-plus"></i></button>';
    grid.querySelectorAll('.pe-media-tile[data-index]').forEach(function(tile) { _bindMediaDrag(tile, grid); });
    var count = safeEl('pe-media-count');
    if (count) count.textContent = 'Media' + (_mediaPool.length ? ' (' + _mediaPool.length + ')' : '');
  }

  // Drag a photo onto another to move it there. A mouse drags straight
  // away; a finger holds for a moment first, so swiping still scrolls.
  // The order here is the order of each colour's photos in the shop.
  function _bindMediaDrag(tile, grid) {
    var from = Number(tile.getAttribute('data-index'));
    var startX = 0, startY = 0, active = false, timer = null;
    var targetAt = function(x, y) {
      return Array.prototype.find.call(grid.querySelectorAll('.pe-media-tile[data-index]'), function(t) {
        if (t === tile) return false;
        var r = t.getBoundingClientRect();
        return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      });
    };
    var begin = function() { active = true; tile.classList.add('dragging'); if (navigator.vibrate) navigator.vibrate(10); };
    var move = function(x, y) {
      tile.style.transform = 'translate(' + (x - startX) + 'px,' + (y - startY) + 'px)';
      var over = targetAt(x, y);
      grid.querySelectorAll('.pe-media-tile').forEach(function(t) { t.classList.toggle('drop-target', t === over); });
    };
    var finish = function(x, y) {
      clearTimeout(timer);
      if (!active) return;
      active = false;
      var target = targetAt(x, y);
      if (target) {
        var moved = _mediaPool.splice(from, 1)[0];
        _mediaPool.splice(Number(target.getAttribute('data-index')), 0, moved);
        _peMarkDirty();
      }
      _renderMediaPool();
    };
    tile.addEventListener('mousedown', function(e) {
      if (e.button !== 0 || e.target.closest('.pe-media-remove')) return;
      startX = e.clientX; startY = e.clientY;
      var onMove = function(ev) {
        if (!active && Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) > 6) begin();
        if (active) move(ev.clientX, ev.clientY);
      };
      var onUp = function(ev) { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); finish(ev.clientX, ev.clientY); };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
    tile.addEventListener('touchstart', function(e) {
      if (e.target.closest('.pe-media-remove') || e.touches.length !== 1) return;
      startX = e.touches[0].clientX; startY = e.touches[0].clientY;
      timer = setTimeout(begin, 280);
    }, { passive: true });
    tile.addEventListener('touchmove', function(e) {
      var t = e.touches[0];
      if (!active) { if (Math.abs(t.clientX - startX) + Math.abs(t.clientY - startY) > 8) clearTimeout(timer); return; }
      e.preventDefault();
      move(t.clientX, t.clientY);
    }, { passive: false });
    tile.addEventListener('touchend', function(e) { var t = e.changedTouches[0]; finish(t.clientX, t.clientY); });
    tile.addEventListener('touchcancel', function() { clearTimeout(timer); if (active) { active = false; _renderMediaPool(); } });
    tile.addEventListener('contextmenu', function(e) { e.preventDefault(); });
  }

  window._removeFromPool = function(index) {
    var removed = _mediaPool.splice(index, 1)[0];
    var container = safeEl('variants-container');
    if (container) {
      container.querySelectorAll('.variant-block').forEach(function(block) {
        ['model','ghost','detail'].forEach(function(type) {
          var sel = block.querySelector('[data-img-type="' + type + '"]');
          if (!sel) return;
          Array.from(sel.options).forEach(function(opt) { if (opt.value === removed) opt.remove(); });
        });
      });
    }
    _renderMediaPool();
  };

  window._uploadToPool = function() {
    window._uploadToCloudinary(function(url) {
      if (_mediaPool.indexOf(url) === -1) _mediaPool.push(url);
      _peMarkDirty();
      _renderMediaPool();
      showToast('Image added to media');
    });
  };

  // ── VARIANT IMAGE SELECTORS ──────────────────────────────────

  // Each colour picks its photos from Media by tapping them: model
  // shots, flat lays and details. The hidden <select> holds the choice
  // for saving; its order is Media's order.
  function _buildVariantImageSelector(type, variantIndex, selectedUrls) {
    selectedUrls = selectedUrls || [];
    var label = type === 'model' ? 'Model photos' : type === 'ghost' ? 'Flat lay photos' : 'Detail photos';
    var picked = _mediaPool.filter(function(url) { return selectedUrls.indexOf(url) !== -1; });
    var select = '<select multiple hidden data-img-type="' + type + '" data-variant="' + variantIndex + '">' + _mediaPool.map(function(url) {
      return '<option value="' + esc(url) + '"' + (selectedUrls.indexOf(url) !== -1 ? ' selected' : '') + '></option>';
    }).join('') + '</select>';
    return '<div class="pe-pick">' +
      '<div class="pe-pick-head"><span>' + label + '</span><span class="pe-pick-count">' + (picked.length ? picked.length + ' selected' : 'None') + '</span></div>' +
      select +
      (_mediaPool.length
        ? '<div class="pe-pick-grid">' + _mediaPool.map(function(url, i) {
            var n = picked.indexOf(url);
            return '<button type="button" class="pe-pick-tile' + (n !== -1 ? ' on' : '') + '" onclick="window._pfToggleVariantImg(' + variantIndex + ',\'' + type + '\',' + i + ')" aria-pressed="' + (n !== -1) + '">' +
              '<img src="' + esc(url) + '" alt="" draggable="false">' + (n !== -1 ? '<span class="pe-pick-num">' + (n + 1) + '</span>' : '') + '</button>';
          }).join('') + '</div>'
        : '<div class="pe-note">Add photos to Media first.</div>') +
    '</div>';
  }

  window._pfToggleVariantImg = function(variantIndex, type, poolIndex) {
    var block = document.querySelector('[data-variant-index="' + variantIndex + '"]');
    var sel = block && block.querySelector('select[data-img-type="' + type + '"]');
    var url = _mediaPool[poolIndex];
    if (!sel || !url) return;
    var opt = Array.prototype.find.call(sel.options, function(o) { return o.value === url; });
    if (opt) opt.selected = !opt.selected;
    _peMarkDirty();
    _renderMediaPool();
  };

  window._onVariantImgChange = function(variantIndex) { _refreshVariantPreviewStrip(variantIndex); };

  function _refreshVariantPreviewStrip(variantIndex) {
    var strip = document.getElementById('variant-preview-strip-' + variantIndex);
    if (!strip) return;
    var cat = (document.querySelector('[name="category"]') || {}).value || 'dresses';
    var block = document.querySelector('[data-variant-index="' + variantIndex + '"]');
    if (!block) return;
    var modelSel  = block.querySelector('[data-img-type="model"]');
    var ghostSel  = block.querySelector('[data-img-type="ghost"]');
    var detailSel = block.querySelector('[data-img-type="detail"]');
    var modelUrls  = modelSel  ? Array.from(modelSel.selectedOptions).map(function(o){ return o.value; })  : [];
    var ghostUrls  = ghostSel  ? Array.from(ghostSel.selectedOptions).map(function(o){ return o.value; })  : [];
    var detailUrls = detailSel ? Array.from(detailSel.selectedOptions).map(function(o){ return o.value; }) : [];
    var combined = cat === 'jewelry' ? [].concat(modelUrls, ghostUrls, detailUrls) : [].concat(ghostUrls, modelUrls, detailUrls);
    if (combined.length === 0) { strip.innerHTML = '<div style="font-size:10.5px;color:var(--muted);">No images assigned</div>'; return; }
    // Tap a photo to make it this colour's swatch in the shop; until one
    // is picked (or if the picked one is unassigned), the first is used.
    var swatchEl = block.querySelector('[name="variant-swatchimg-' + variantIndex + '"]');
    var picked = swatchEl && combined.indexOf(swatchEl.value) !== -1 ? swatchEl.value : combined[0];
    strip.innerHTML = '<div style="display:flex;gap:6px;flex-wrap:wrap;">' + combined.map(function(url, i) {
      var on = url === picked;
      return '<img src="' + esc(url) + '" data-swatch-pick="' + i + '" title="' + (on ? 'Swatch photo' : 'Use as swatch photo') + '" style="width:44px;height:58px;object-fit:cover;border-radius:4px;cursor:pointer;border:' + (on ? '2px solid var(--text, #111)' : '0.5px solid var(--border-light)') + ';" onerror="this.style.display=\'none\'">';
    }).join('') + '</div><div class="pe-note">Tap a photo to show it as this colour\'s swatch in the shop.</div>';
    strip.querySelectorAll('[data-swatch-pick]').forEach(function(img) {
      img.addEventListener('click', function() {
        if (swatchEl) swatchEl.value = combined[parseInt(img.getAttribute('data-swatch-pick'), 10)];
        _refreshVariantPreviewStrip(variantIndex);
      });
    });
  }

  function _renderAllVariantImageSelectors() {
    var container = safeEl('variants-container');
    if (!container) return;
    container.querySelectorAll('.variant-block').forEach(function(block) {
      var vi = parseInt(block.getAttribute('data-variant-index'), 10);
      var getSelected = function(type) {
        var sel = block.querySelector('[data-img-type="' + type + '"]');
        return sel ? Array.from(sel.selectedOptions).map(function(o){ return o.value; }) : [];
      };
      var imgSelWrap = block.querySelector('.variant-img-selectors');
      if (imgSelWrap) {
        imgSelWrap.innerHTML =
          _buildVariantImageSelector('model',  vi, getSelected('model'))  +
          _buildVariantImageSelector('ghost',  vi, getSelected('ghost'))  +
          _buildVariantImageSelector('detail', vi, getSelected('detail'));
      }
      // The swatch photo strip shows what's assigned, from the start.
      _refreshVariantPreviewStrip(vi);
    });
  }

  // ── SIZE PRESET HELPER ───────────────────────────────────────

  window._applySizePreset = function() {
    var catEl  = document.querySelector('[name="category"]');
    var unitEl = safeEl('pf-size-unit');
    var sizesEl = safeEl('pf-sizes-input');
    if (!catEl || !unitEl || !sizesEl) return;
    var cat = catEl.value;
    // The category tree's kind of sizes (taxonomy.js) first; the old
    // per-category list covers slugs saved before it.
    var preset = window.JDTaxonomy.category(cat) ? window.JDTaxonomy.sizePreset(cat) : SIZE_PRESETS[cat];
    if (preset) {
      unitEl.value  = preset.unit;
      sizesEl.value = preset.sizes;
    }
    _updateSizePreview();
  };

  window._updateSizePreview = function() {
    var unitEl  = safeEl('pf-size-unit');
    var sizesEl = safeEl('pf-sizes-input');
    var preview = safeEl('pf-size-preview');
    if (!unitEl || !sizesEl || !preview) return;
    var sizes = computeSizesList(sizesEl.value, unitEl.value);
    if (sizes.length === 0) {
      preview.innerHTML = '<span style="color:var(--muted);font-size:11px;">No sizes yet</span>';
    } else {
      preview.innerHTML = sizes.map(function(label) {
        return '<span style="display:inline-block;border:0.8px solid #111;padding:6px 10px;font-size:10px;letter-spacing:0.05em;margin:3px;">' + esc(label) + '</span>';
      }).join('');
    }
    window._rebuildAllVariantStockGrids(sizes);
  };

  // ── SEO PREVIEW HELPER ───────────────────────────────────────

  window._updateSeoPreview = function() {
    var preview = safeEl('pf-seo-preview');
    if (!preview) return;
    var titleEl = document.querySelector('[name="seoTitle"]');
    var descEl  = document.querySelector('[name="metaDescription"]');
    var nameEl  = document.querySelector('[name="name"]');
    var handleEl = safeEl('pf-url-handle');
    var title = (titleEl && titleEl.value) || (nameEl && nameEl.value) || 'Untitled product';
    var desc  = (descEl && descEl.value) || '';
    var handle = (handleEl && handleEl.textContent) || 'product';
    preview.innerHTML =
      '<div style="font-size:13px;color:#1a0dab;line-height:1.3;">' + esc(title) + '</div>' +
      '<div style="font-size:11px;color:#006621;margin:2px 0;">janedore.com › products › ' + esc(handle) + '</div>' +
      '<div style="font-size:11.5px;color:var(--muted);line-height:1.4;">' + esc(desc || 'Add a meta description to control how this product appears in search results.') + '</div>';
  };

  function productCollectionValues(product) {
    return Array.isArray(product && product.collections) ? product.collections.slice() :
      String(product && product.collections || '').split(',').map(function (value) { return value.trim(); }).filter(Boolean);
  }

  function renderProductCollectionOptions(product) {
    var items = window._adminCollectionsData || [];
    var values = productCollectionValues(product);
    var keys = {};
    items.forEach(function (item) {
      keys[String(item.handle || item.slug || item.id).toLowerCase()] = true;
      keys[String(item.title || item.name || '').toLowerCase()] = true;
    });
    var legacy = values.filter(function (value) { return !keys[String(value).trim().toLowerCase()]; });
    var checks = items.slice().sort(function (a, b) {
      return Number(a.sortOrder || 0) - Number(b.sortOrder || 0) ||
        String(a.title || a.name || '').localeCompare(String(b.title || b.name || ''));
    }).map(function (item) {
      var handle = String(item.handle || item.slug || item.id);
      var title = String(item.title || item.name || handle);
      var checked = values.some(function (value) {
        value = String(value).trim().toLowerCase();
        return value === handle.toLowerCase() || value === title.toLowerCase();
      });
      return '<label style="display:flex;align-items:center;gap:8px;padding:7px 2px;font-size:12px;"><input type="checkbox" name="collectionHandles" value="' + esc(handle) + '"' + (checked ? ' checked' : '') + '><span style="flex:1;">' + esc(title) + '</span><span style="color:var(--muted);font-size:10px;">' + (item.status === 'active' ? 'Published' : 'Draft') + '</span></label>';
    }).join('');
    return '<div class="form-group" style="padding:0;"><label>Collections</label><input type="hidden" name="legacyCollections" value="' + esc(JSON.stringify(legacy)) + '"><div style="border:1px solid var(--border);border-radius:8px;padding:8px 12px;max-height:190px;overflow:auto;">' +
      (checks || '<div style="font-size:12px;color:var(--muted);padding:6px 0;">No collections created yet.</div>') +
      '</div><small style="font-size:10px;color:var(--muted);">Choose from the shared Collections manager. Categories remain separate.</small>' +
      (legacy.length ? '<small style="display:block;font-size:10px;color:var(--muted);margin-top:5px;">' + legacy.length + ' existing unlinked collection value(s) will be preserved.</small>' : '') + '</div>';
  }

  // ── OPEN PRODUCT FORM ────────────────────────────────────────

  window._openNewProductModal = function() { window._openProductForm(null); };
  window._openProductModal    = function(id) { window._openProductForm(id); };

  window._openProductForm = function(productOrId) {
    if (!window._adminCollectionsData || !window._adminCategoriesData) {
      if (!window._adminCollectionsLoadPromise) {
        var collectionQuery = window._adminDB.collection('collections');
        if (window._currentUserRole === 'VENDOR' && window._currentVendorId) {
          collectionQuery = collectionQuery.where('vendorId', '==', window._currentVendorId);
        }
        window._adminCollectionsLoadPromise = Promise.all([
          collectionQuery.get(),
          window._adminDB.collection('categories').get()
        ]).then(function (snapshots) {
          window._adminCollectionsData = snapshots[0].docs.map(function (doc) { return Object.assign({id:doc.id}, doc.data()); });
          window._adminCategoriesData = snapshots[1].docs.map(function (doc) { return Object.assign({id:doc.id}, doc.data()); });
          return window._adminCollectionsData;
        }).catch(function (error) {
          window._adminCollectionsLoadPromise = null;
          showToast('Could not load product organization data: ' + (error.message || 'Please try again.'), 'error');
          window._adminCollectionsData = window._adminCollectionsData || [];
          window._adminCategoriesData = window._adminCategoriesData || [];
          return [];
        });
      }
      window._adminCollectionsLoadPromise.then(function () { window._openProductForm(productOrId); });
      return;
    }
    var allProducts = window._allProducts || [];
    var p;
    if (typeof productOrId === 'string') {
      p = allProducts.find(function(x){ return x.id === productOrId; });
      if (!p) { showToast('Product not found', 'error'); return; }
    } else { p = productOrId; }

    p = p || {
      id:'', sku:'', name:'', brand:'JANEDORE', vendorId:'vendor-janedore',
      category:'', price:0, salePrice:null, badge:'', sizes:[], sizeUnit:'XS–XXL', stock:0,
      status:'draft', featured:false, description:'', productFeatures:'',
      compositionCare:'', shippingReturns:'', measurements:'', tags:[], collections:[],
      shippingWeight:'', internationalShipping:false, noReturns:false, onlineStore:true, seoTitle:'', metaDescription:'',
      variants:[{ color:'', swatch:'#111', images:{ model:[], ghost:[], detail:[] } }]
    };

    if (p.variants && Array.isArray(p.variants)) {
      p.variants = p.variants.map(function(v) {
        if (!v.images || typeof v.images !== 'object') v.images = { model:[], ghost:[], detail:[] };
        else { v.images.model = Array.isArray(v.images.model) ? v.images.model : []; v.images.ghost = Array.isArray(v.images.ghost) ? v.images.ghost : []; v.images.detail = Array.isArray(v.images.detail) ? v.images.detail : []; }
        return v;
      });
    }

    _mediaPool = _poolFromProduct(p);
    var mc = safeEl('main-content');
    if (!mc) return;
    var isNew = !p.id;

    // Categories come from the shared Firestore Categories manager.
    var catOptions = renderProductCategoryOptions(p);

    var currentSizes = (p.sizes || []).join(', ');
    var currentUnit  = p.sizeUnit || 'XS–XXL';

    // The URL handle is always the existing slug for saved products, or the
    // slug that will be generated on save for a brand-new product. It is
    // display-only here — slug generation/preservation logic is untouched.
    var displaySlug = p.slug || (p.name ? _uniqueSlug(_slugify(p.name), allProducts, p.id || null) : 'product');

    // Badge: figure out whether the saved value matches one of the presets,
    // or whether it's a custom typed value that needs the free-text field.
    var isPresetBadge = p.badge && BADGE_PRESETS.indexOf(p.badge) !== -1;
    // A product saved before New/Sale/Sold Out became automatic may still
    // have one of those words stored in badge — treat it as if nothing
    // were manually set, since it no longer means anything as a choice.
    var isReservedBadge = p.badge && RESERVED_BADGE_VALUES.indexOf(String(p.badge).toLowerCase()) !== -1;
    var badgeSelectValue = isPresetBadge ? p.badge : ((p.badge && !isReservedBadge) ? '__custom__' : '');
    var badgeCustomValue = (isPresetBadge || isReservedBadge) ? '' : (p.badge || '');

    // Laid out like Shopify's product page: a header of round buttons,
    // white sections on grey, and rows that open a sheet (window._peOpen)
    // for their fields. Every field stays inside #product-form, so
    // _handleProductSubmit reads them all as before.
    var peRow = function(key, icon, label, opts) {
      opts = opts || {};
      return '<button type="button" class="pe-row' + (opts.plain ? ' pe-row-plain' : '') + '" onclick="window._peOpen(\'' + key + '\')">' +
        (icon ? '<i class="ph ph-' + icon + ' pe-row-icon" id="pe-icon-' + key + '"></i>' : '') +
        '<span class="pe-row-text"><span class="pe-row-label" id="pe-label-' + key + '">' + label + '</span><span class="pe-row-sub" id="pe-sub-' + key + '"></span></span>' +
        '<i class="ph ph-caret-right pe-row-chev" aria-hidden="true"></i></button>';
    };
    var peSheet = function(key, title, body) {
      return '<div class="pe-sheet" id="pe-sheet-' + key + '" role="dialog" aria-modal="true" aria-label="' + title + '">' +
        '<div class="pe-sheet-head"><button type="button" class="pe-circle" onclick="window._peClose()" aria-label="Back"><i class="ph ph-caret-left"></i></button>' +
        '<div class="pe-sheet-title">' + title + '</div><button type="button" class="pe-done" onclick="window._peClose()">Done</button></div>' +
        '<div class="pe-sheet-body">' + body + '</div></div>';
    };
    var field = function(label, control, note) {
      return '<div class="form-group" style="padding:0;"><label>' + label + '</label>' + control + (note ? '<div class="pe-note">' + note + '</div>' : '') + '</div>';
    };

    document.body.classList.add('product-editor-open');
    mc.innerHTML =
      '<form id="product-form" class="pe" novalidate onsubmit="window._handleProductSubmit(event,\'' + esc(p.id) + '\')">' +
      '<div class="pe-header" id="pe-header">' +
        '<button type="button" class="pe-circle" onclick="window._peBack()" aria-label="Back to products"><i class="ph ph-caret-left"></i></button>' +
        '<div class="pe-header-title" id="pe-header-title">' + esc(p.name || '') + '</div>' +
        '<div class="pe-header-actions product-editor-actions">' +
          // A new product has nothing to share yet: just Back and Save.
          (p.id
            ? '<button type="button" class="pe-circle" onclick="window._shareAdminProduct(\'' + esc(p.id) + '\')" aria-label="Share product" title="Share product"><i class="ph ph-export"></i></button>' +
              '<button type="button" class="pe-circle" onclick="window._toggleProductEditorMenu(event)" aria-label="More product actions" title="More actions"><i class="ph ph-dots-three"></i></button>' +
              '<div class="product-editor-menu admin-catalog-actions" id="product-editor-menu" hidden><div class="admin-catalog-actions-title">Actions</div>' +
                '<button type="button" onclick="window._duplicateProduct(\'' + esc(p.id) + '\')"><i class="ph ph-copy"></i> Duplicate</button>' +
                (p.status !== 'archived' ? '<button type="button" onclick="window._archiveProduct(\'' + esc(p.id) + '\')"><i class="ph ph-archive"></i> Archive</button>' : '') +
                (isSuperAdmin() ? '<button type="button" class="pe-menu-danger" onclick="window.deleteProduct(\'' + esc(p.id) + '\')"><i class="ph ph-trash"></i> Delete</button>' : '') +
              '</div>'
            : '') +
          '<button type="submit" class="pe-save" id="pe-save">Save</button>' +
        '</div>' +
      '</div>' +

      // Product status
      '<section class="pe-section"><button type="button" class="pe-row pe-row-plain pe-status-row" onclick="window._peOpen(\'status\')">' +
        '<span class="pe-row-text"><span class="pe-row-label pe-strong">Product status</span></span>' +
        '<span class="badge pe-status-pill" id="pe-status-pill"></span><i class="ph ph-caret-right pe-row-chev" aria-hidden="true"></i></button></section>' +

      // Media, title, description, category, price
      '<section class="pe-section">' +
        '<div class="pe-section-head"><span class="pe-strong" id="pe-media-count">Media</span></div>' +
        '<div class="pe-note pe-pad">Hold and drag a photo to change the order.</div>' +
        '<div id="media-pool-grid" class="pe-media-grid"></div>' +
        '<input class="pe-title" name="name" id="pe-title" value="' + esc(p.name) + '" placeholder="Title" autocomplete="off" oninput="window._updateSeoPreview();window._peTitle()">' +
        peRow('description', 'plus-circle', 'Add description') +
        peRow('category', 'plus-circle', 'Select category') +
        peRow('price', '', 'R 0,00', { plain: true }) +
      '</section>' +

      // Sales channels
      '<section class="pe-section">' +
        '<div class="pe-section-head"><span class="pe-strong">Sales channels</span><button type="button" class="pe-link" onclick="window._peOpen(\'channels\')">Edit</button></div>' +
        '<div class="pe-line"><i class="ph ph-storefront pe-row-icon"></i><span id="pe-sub-channels"></span></div>' +
      '</section>' +

      // Variants
      '<section class="pe-section">' +
        '<div class="pe-section-head"><span class="pe-strong">Variants</span></div>' +
        peRow('variants', 'plus-circle', 'Add options (colour, size, etc.)') +
      '</section>' +

      // Inventory
      '<section class="pe-section">' +
        '<div class="pe-section-head"><span class="pe-strong">Inventory</span><button type="button" class="pe-link" onclick="window._peOpen(\'inventory\')">Edit</button></div>' +
        '<div class="pe-line pe-line-between"><span>Available</span><span class="pe-count" id="pf-stock-total">' + esc(String(p.stock||0)) + '</span></div>' +
      '</section>' +

      // Everything else, one row each
      '<section class="pe-section pe-list">' +
        peRow('sizeguide', 'ruler', 'Size guide') +
        peRow('shipping', 'truck', 'Shipping') +
        peRow('gender', 'users', 'Gender') +
        peRow('brand', 'storefront', 'Brand') +
        peRow('collections', 'tag', 'Collections') +
        peRow('tags', 'hash', 'Tags') +
        peRow('seo', 'magnifying-glass', 'SEO') +
      '</section>' +

      // ---- Sheets ----
      peSheet('status', 'Product status',
        '<div class="pe-options">' + STATUSES.map(function(s){
          return '<label class="pe-option"><input type="radio" name="status" value="' + s + '"' + ((p.status || 'draft') === s ? ' checked' : '') + ' onchange="window._peRefresh()"><span>' + s.charAt(0).toUpperCase() + s.slice(1) + '</span><i class="ph ph-check pe-option-check"></i></label>';
        }).join('') + '</div>' +
        '<div class="pe-note">Active products show in the shop. Brands save as Draft; a Super Admin publishes.</div>' +
        field('Badge', '<select name="badge" id="pf-badge-select" style="width:100%;" onchange="window._pfToggleCustomBadge()">' +
            '<option value=""' + (badgeSelectValue === '' ? ' selected' : '') + '>None</option>' +
            BADGE_PRESETS.map(function(b){ var label = b.replace(/\b\w/g,function(l){return l.toUpperCase();}); return '<option value="'+esc(b)+'"'+(badgeSelectValue===b?' selected':'')+'>'+label+'</option>'; }).join('') +
            '<option value="__custom__"' + (badgeSelectValue === '__custom__' ? ' selected' : '') + '>Custom...</option>' +
          '</select>' +
          '<input name="badgeCustom" id="pf-badge-custom" value="' + esc(badgeCustomValue) + '" placeholder="Type your own badge text" style="width:100%;margin-top:6px;display:' + (badgeSelectValue === '__custom__' ? 'block' : 'none') + ';">',
          'New, Sale and Sold out show automatically from the date added, sale price and stock. Use this only for Pre-order or a custom label.') +
        // Pre-order: when it's expected to ship. Stock is how many
        // pre-orders the brand will take.
        '<div class="form-group" id="pf-preorder-group" style="padding:0;display:' + (badgeSelectValue === 'pre-order' ? 'block' : 'none') + ';">' +
          '<label>Estimated dispatch date</label><input type="date" name="preorderShipDate" value="' + esc(p.preorderShipDate || '') + '" style="width:100%;">' +
          '<div class="pe-note">Shown on the product, bag, checkout, emails and tracking page. Changing it emails every customer awaiting this pre-order. Stock is the number of pre-orders you will accept.</div>' +
        '</div>' +
        field('Featured on homepage', '<select name="featured" style="width:100%;"><option value="false"'+(p.featured?'':' selected')+'>No</option><option value="true"'+(p.featured?' selected':'')+'>Yes</option></select>')) +

      peSheet('description', 'Description',
        field('Description', '<textarea name="description" style="min-height:140px;">' + esc(p.description||'') + '</textarea>', 'Supports * bullets and **bold**.') +
        field('Product features', '<textarea name="productFeatures" style="min-height:80px;">' + esc(p.productFeatures||'') + '</textarea>') +
        field('Composition &amp; care', '<textarea name="compositionCare" style="min-height:80px;">' + esc(p.compositionCare||'') + '</textarea>') +
        field('Measurements', '<input name="measurements" value="' + esc(p.measurements||'') + '" placeholder="e.g. Model wears size S. Length: 98cm.">')) +

      peSheet('category', 'Category',
        field('Category', '<select name="category" style="width:100%;">' + catOptions + '</select>')) +

      peSheet('price', 'Price',
        field('Price (R)', '<input name="price" type="number" min="0" step="0.01" inputmode="decimal" value="' + esc(String(p.price||0)) + '" oninput="window._pfUpdateMargin()">') +
        field('Sale price (R)', '<input name="salePrice" type="number" min="0" step="0.01" inputmode="decimal" value="' + esc(String(p.salePrice||'')) + '" oninput="window._pfUpdateMargin()">', 'Leave blank if it isn’t on sale.') +
        '<div id="pf-margin-display" class="pe-summary" style="display:none;"></div>') +

      peSheet('channels', 'Sales channels',
        field('Online Store', '<select name="onlineStore" style="width:100%;"><option value="true"'+(p.onlineStore===false?'':' selected')+'>Enabled</option><option value="false"'+(p.onlineStore===false?' selected':'')+'>Disabled</option></select>')) +

      peSheet('variants', 'Variants',
        '<div class="pe-sheet-section">' +
          '<div class="pe-section-head pe-flush"><span class="pe-strong">Sizes</span><button type="button" class="pe-link" onclick="window._applySizePreset()">Auto-fill from category</button></div>' +
          field('Size unit', '<select id="pf-size-unit" name="sizeUnit" style="width:100%;" onchange="window._updateSizePreview()">' +
            SIZE_UNITS.map(function(u){ return '<option value="'+u+'"'+(currentUnit===u?' selected':'')+'>'+u+'</option>'; }).join('') + '</select>') +
          field('Sizes', '<input id="pf-sizes-input" name="sizes" value="' + esc(currentSizes) + '" placeholder="e.g. UK 3, UK 4, UK 5 or XS, S, M, L" oninput="window._updateSizePreview()">', 'Comma separated.') +
          '<div id="pf-size-preview" style="padding:4px 0;min-height:36px;"></div>' +
        '</div>' +
        '<div class="pe-sheet-section">' +
          '<div class="pe-section-head pe-flush"><span class="pe-strong">Colours</span><button type="button" class="pe-link" onclick="window._addVariant()">Add colour</button></div>' +
          '<div class="pe-note">For each colour, tap its photos. Stock is set per colour and size.</div>' +
          '<div id="variants-container">' +
            (p.variants||[]).map(function(v, i){ return buildVariantBlock(v, i, p.category, p.sizes||[], (p.stockByVariant && p.stockByVariant[i]) || {}); }).join('') +
          '</div>' +
        '</div>') +

      peSheet('inventory', 'Inventory',
        field('SKU', '<input name="sku" value="' + esc(p.sku||'') + '" placeholder="e.g. DRS-RBB-001">') +
        '<div class="form-group" style="padding:0;"><label>Total stock</label><div class="pe-summary"><span id="pf-stock-label"></span></div>' +
          '<div class="pe-note">Set per colour and size in Variants. <button type="button" class="pe-link" onclick="window._peOpen(\'variants\')">Open variants</button></div></div>' +
        // Restocking (stored as product.waitlist): when a size or the
        // whole product sells out, Add to bag becomes Add to waitlist.
        field('When it sells out', '<select name="waitlist" style="width:100%;"><option value="false"' + (p.waitlist ? '' : ' selected') + '>Not restocking</option><option value="true"' + (p.waitlist ? ' selected' : '') + '>Restocking (waitlist)</option></select>',
          'Restocking: sold-out sizes and colours show Add to waitlist, and customers are emailed once when you add stock. For a pre-order, selling out means the pre-order limit is reached: choose Restocking to take a waitlist for the next batch.')) +

      peSheet('sizeguide', 'Size guide', window._sizeGuideCardHtml ? window._sizeGuideCardHtml(p) : '') +

      peSheet('shipping', 'Shipping',
        // Weight and parcel size, packed and ready to ship: what delivery
        // prices and courier bookings (Bob Go) are worked out from.
        field('Weight (kg)', '<input name="shippingWeight" type="number" min="0" step="0.01" inputmode="decimal" value="' + esc(String(p.shippingWeight||'')) + '" placeholder="e.g. 0.5">', 'Packed, in its Janedore box.') +
        '<div class="form-group" style="padding:0;"><label>Parcel size (cm): length × width × height</label><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;">' +
          ['Length', 'Width', 'Height'].map(function(d) {
            var v = p.parcel && p.parcel[d.toLowerCase() + 'Cm'];
            return '<input name="parcel' + d + '" type="number" min="0" step="0.1" inputmode="decimal" value="' + esc(v ? String(v) : '') + '" placeholder="' + d + '" aria-label="' + d + ' in cm">';
          }).join('') +
        '</div><div class="pe-note">The box it ships in. Couriers charge on the bigger of the weight and the size, so measure the box, not the item.</div></div>' +
        field('Shipping &amp; returns note', '<input name="shippingReturns" value="' + esc(p.shippingReturns||'') + '" placeholder="e.g. Free shipping over R1000">') +
        field('International shipping', '<select name="internationalShipping" style="width:100%;"><option value="false"'+(p.internationalShipping?'':' selected')+'>No</option><option value="true"'+(p.internationalShipping?' selected':'')+'>Yes</option></select>',
          'Free delivery is set per brand, in its brand details.') +
        // A final-sale product can't be returned or exchanged: the bag and
        // product page say so, and the returns and exchanges forms block it.
        field('Returns and exchanges', '<select name="noReturns" style="width:100%;"><option value="false"'+(p.noReturns?'':' selected')+'>14-day returns and exchanges</option><option value="true"'+(p.noReturns?' selected':'')+'>No returns or exchanges (final sale)</option></select>',
          'Use No returns for hygiene items such as swimwear, underwear and pierced earrings.')) +

      peSheet('gender', 'Gender', field('Gender', '<select name="gender" style="width:100%;">' + renderProductGenderOptions(p) + '</select>')) +

      peSheet('brand', 'Brand', field('Brand', '<select name="brand" style="width:100%;">' + BRANDS.map(function(b){ return '<option value="'+b+'"'+(p.brand===b?' selected':'')+'>'+b+'</option>'; }).join('') + '</select>')) +

      peSheet('collections', 'Collections', renderProductCollectionOptions(p)) +

      peSheet('tags', 'Tags', field('Tags', '<input name="tags" value="' + esc((p.tags||[]).join(', ')) + '" placeholder="e.g. summer, linen, sale">', 'Comma separated.')) +

      peSheet('seo', 'SEO',
        field('SEO title', '<input name="seoTitle" value="' + esc(p.seoTitle||'') + '" placeholder="Defaults to product title" oninput="window._updateSeoPreview()">') +
        field('Meta description', '<textarea name="metaDescription" style="min-height:80px;" oninput="window._updateSeoPreview()">' + esc(p.metaDescription||'') + '</textarea>') +
        field('URL handle', '<div id="pf-url-handle" class="pe-summary">' + esc(displaySlug) + '</div>') +
        field('Preview', '<div id="pf-seo-preview" class="pe-summary"></div>')) +

      '</form>';

    // Runs once the form is on the page: fills the media library, each
    // colour's photo lists and swatch photo strip.
    _renderMediaPool();
    window._pfUpdateMargin();
    window._updateSizePreview();
    window._updateSeoPreview();
    if (window._initSizeGuideCard) window._initSizeGuideCard(p);
    _peInit();
  };

  // ── PRODUCT EDITOR: SHEETS, SUMMARIES, HEADER ─────────────────
  // Each row opens its sheet; Done or the back arrow closes it and
  // refreshes the row summaries. Save lights up once something changes.

  var _peDirty = false;
  function _peMarkDirty() {
    _peDirty = true;
    var btn = safeEl('pe-save');
    if (btn) btn.classList.add('ready');
  }

  window._peOpen = function(key) {
    window._peClose(true);
    var sheet = safeEl('pe-sheet-' + key);
    if (!sheet) return;
    sheet.classList.add('open');
    var body = sheet.querySelector('.pe-sheet-body');
    if (body) body.scrollTop = 0;
  };

  window._peClose = function(silent) {
    document.querySelectorAll('#product-form .pe-sheet.open').forEach(function(el) { el.classList.remove('open'); });
    if (!silent) window._peRefresh();
  };

  window._peBack = function() {
    if (_peDirty && !confirm('Discard unsaved changes?')) return;
    window._renderProductsTab();
  };

  // The product's name shows in the header once its title field has
  // scrolled out of view.
  window._peTitle = function() {
    var title = safeEl('pe-header-title');
    var input = safeEl('pe-title');
    var header = safeEl('pe-header');
    if (!title || !input || !header) return;
    title.textContent = input.value;
    title.classList.toggle('shown', input.getBoundingClientRect().bottom < header.getBoundingClientRect().bottom);
  };

  function _peSet(key, label, sub, filled) {
    var labelEl = safeEl('pe-label-' + key), subEl = safeEl('pe-sub-' + key), iconEl = safeEl('pe-icon-' + key);
    if (labelEl) labelEl.textContent = label;
    if (subEl) { subEl.textContent = sub || ''; subEl.style.display = sub ? '' : 'none'; }
    if (iconEl && iconEl.classList.contains('ph-plus-circle')) iconEl.style.display = filled ? 'none' : '';
  }

  window._peRefresh = function() {
    var form = safeEl('product-form');
    if (!form) return;
    var val = function(name) { var el = form.elements[name]; return el ? String(el.value || '').trim() : ''; };
    var selText = function(name) { var el = form.elements[name]; return el && el.selectedIndex >= 0 ? el.options[el.selectedIndex].text : ''; };

    var status = val('status') || 'draft';
    var pill = safeEl('pe-status-pill');
    if (pill) { pill.textContent = status.charAt(0).toUpperCase() + status.slice(1); pill.setAttribute('style', PRODUCT_STATUS_BADGE_STYLE[status] || PRODUCT_STATUS_BADGE_STYLE.draft); }

    var desc = val('description').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    _peSet('description', desc ? desc.slice(0, 90) + (desc.length > 90 ? '…' : '') : 'Add description', '', !!desc);
    var cat = val('category');
    _peSet('category', cat ? window.JDTaxonomy.label(cat) : 'Select category', cat ? 'Category' : '', !!cat);

    var price = parseFloat(val('price')) || 0, sale = val('salePrice') ? parseFloat(val('salePrice')) : null;
    var money = function(n) { return 'R ' + n.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
    _peSet('price', sale !== null ? money(sale) : money(price), sale !== null ? 'Was ' + money(price) : '', true);

    var ch = safeEl('pe-sub-channels');
    if (ch) ch.textContent = val('onlineStore') === 'false' ? 'Not on the Online Store' : 'Online Store';

    var sizes = val('sizes');
    var colours = Array.prototype.slice.call(form.querySelectorAll('[name^="variant-color-"]')).map(function(i) { return i.value.trim(); }).filter(Boolean);
    var hasOptions = !!sizes || colours.length > 1 || (colours.length === 1 && colours[0].toLowerCase() !== 'default');
    _peSet('variants', hasOptions ? [colours.length ? colours.length + (colours.length === 1 ? ' colour' : ' colours') : '', sizes ? 'Sizes ' + sizes : ''].filter(Boolean).join(' · ') : 'Add options (colour, size, etc.)',
      hasOptions && colours.length ? colours.join(', ') : '', hasOptions);

    var guide = [];
    if (val('sizeGuideId')) guide.push('Size chart');
    if (val('sizeGuideImage')) guide.push(val('sizeGuideApproved') === 'true' ? 'Photo approved' : 'Photo waiting for approval');
    _peSet('sizeguide', 'Size guide', guide.join(' · '));
    var weight = val('shippingWeight');
    var dims = ['parcelLength', 'parcelWidth', 'parcelHeight'].map(val);
    _peSet('shipping', 'Shipping', [weight ? weight + ' kg' : '', dims.every(Boolean) ? dims.join(' × ') + ' cm' : ''].filter(Boolean).join(' · '));
    _peSet('gender', 'Gender', selText('gender'));
    _peSet('brand', 'Brand', val('brand'));
    var colCount = form.querySelectorAll('input[name="collectionHandles"]:checked').length;
    _peSet('collections', 'Collections', colCount ? colCount + (colCount === 1 ? ' collection' : ' collections') : '');
    _peSet('tags', 'Tags', val('tags'));
    _peSet('seo', 'SEO', val('seoTitle') || val('name'));

    var count = safeEl('pe-media-count');
    if (count) count.textContent = 'Media' + (_mediaPool.length ? ' (' + _mediaPool.length + ')' : '');
    _renderMediaPool();
    window._peTitle();
  };

  function _peInit() {
    var form = safeEl('product-form');
    _peDirty = false;
    if (form) {
      form.addEventListener('input', _peMarkDirty);
      form.addEventListener('change', _peMarkDirty);
    }
    var body = safeEl('app-body');
    if (body && !body._peScroll) { body._peScroll = true; body.addEventListener('scroll', function() { if (window._peTitle) window._peTitle(); }, { passive: true }); }
    if (body) body.scrollTop = 0;
    window._peRefresh();
  }

  window._shareAdminProduct = function(productId) {
    var product = (window._allProducts || []).find(function(item) { return item.id === productId; });
    if (!product || !product.slug) { showToast('Save the product first to create its shareable link.', 'info'); return; }
    var url = window.location.origin + '/products/' + product.slug;
    if (navigator.share) navigator.share({ title: product.name || 'JANEDORE product', url: url }).catch(function() {});
    else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function() { showToast('Product link copied'); }).catch(function() { showToast(url, 'info'); });
    else showToast(url, 'info');
  };
  // Duplicate: a new, unsaved draft with everything copied but its own
  // link and SKU (made on save). Nothing is created until Save.
  window._duplicateProduct = function(productId) {
    var product = (window._allProducts || []).find(function(item) { return item.id === productId; });
    if (!product) return;
    var copy = JSON.parse(JSON.stringify(product));
    ['id', 'slug', 'sku', 'createdAt', 'updatedAt', 'rating', 'reviewCount', 'sold'].forEach(function(k) { delete copy[k]; });
    copy.id = '';
    copy.name = 'Copy of ' + (product.name || 'product');
    copy.status = 'draft';
    window._openProductForm(copy);
    showToast('Duplicated as a draft. Save to create it.');
  };
  // Archive: hidden from the shop, kept in admin (Archived tab).
  window._archiveProduct = function(productId) {
    var menu = document.getElementById('product-editor-menu');
    if (menu) menu.hidden = true;
    if (!confirm('Archive this product? It will be hidden from your store. You can make it active again at any time.')) return;
    productsRef.doc(productId).update({ status: 'archived', updatedAt: new Date().toISOString() }).then(function() {
      showToast('Product archived');
      window._loadProducts();
      window._renderProductsTab();
    }).catch(function(e) { showToast('Could not archive: ' + e.message, 'error'); });
  };
  window._toggleProductEditorMenu = function(event) {
    if (event) event.stopPropagation();
    var menu = document.getElementById('product-editor-menu');
    if (menu) menu.hidden = !menu.hidden;
  };
  document.addEventListener('click', function(event) {
    var menu = document.getElementById('product-editor-menu');
    if (menu && !event.target.closest('.product-editor-actions')) menu.hidden = true;
  });

  // ── BADGE HELPER ─────────────────────────────────────────────

  window._pfToggleCustomBadge = function() {
    var sel = safeEl('pf-badge-select');
    var custom = safeEl('pf-badge-custom');
    if (!sel || !custom) return;
    custom.style.display = sel.value === '__custom__' ? 'block' : 'none';
    var pre = safeEl('pf-preorder-group');
    if (pre) pre.style.display = sel.value === 'pre-order' ? 'block' : 'none';
  };

  // ── VARIANT BLOCK ─────────────────────────────────────────────

  function buildVariantBlock(v, index, category, sizes, stockForVariant) {
    v = v || {};
    var images     = v.images || { model:[], ghost:[], detail:[] };
    var modelUrls  = Array.isArray(images.model)  ? images.model  : [];
    var ghostUrls  = Array.isArray(images.ghost)  ? images.ghost  : [];
    var detailUrls = Array.isArray(images.detail) ? images.detail : [];

    return '<div class="variant-block pe-variant" data-variant-index="' + index + '">' +
      '<div class="pe-variant-head">' +
        '<span class="pe-strong">Colour ' + (index+1) + '</span>' +
        '<button type="button" class="pe-link pe-danger" onclick="window._removeVariant('+index+')">Remove</button>' +
      '</div>' +
      '<div class="form-group" style="padding:0;margin-bottom:14px;"><label>Colour name</label><input name="variant-color-'+index+'" value="'+esc(v.color||'')+'" placeholder="e.g. Black"></div>' +
      // The shop shows a photo as each colour's swatch, picked below
      // (the strip of this colour's photos). The old flat colour is kept
      // for products whose colours have no photos.
      '<input type="hidden" name="variant-swatch-'+index+'" value="'+esc(v.swatch||'#111')+'">' +
      '<input type="hidden" name="variant-swatchimg-'+index+'" value="'+esc(v.swatchImage||'')+'">' +
      '<div class="variant-img-selectors">' +
        _buildVariantImageSelector('model',  index, modelUrls)  +
        _buildVariantImageSelector('ghost',  index, ghostUrls)  +
        _buildVariantImageSelector('detail', index, detailUrls) +
      '</div>' +
      '<div class="pe-pick-head" style="margin-top:4px;"><span>Swatch photo</span></div>' +
      '<div id="variant-preview-strip-' + index + '" style="margin-top:4px;"><div style="font-size:10.5px;color:var(--muted);">No images assigned</div></div>' +
      buildVariantStockGrid(index, sizes, stockForVariant) +
    '</div>';
  }

  // Stock is entered per size, per color — a customer picks one exact
  // (color, size) combination, so that's the only level at which "is
  // this in stock" is actually true or false. Sizes with no size option
  // at all (accessories etc.) fall back to a single "OS" bucket.
  function buildVariantStockGrid(index, sizes, stock) {
    stock = stock || {};
    var keys = (sizes && sizes.length) ? sizes : ['OS'];
    var cells = keys.map(function(s, i) {
      var val = typeof stock[s] === 'number' ? stock[s] : 0;
      return '<div style="display:flex;flex-direction:column;gap:3px;">' +
        '<label style="font-size:12px;color:var(--muted);">' + esc(s) + '</label>' +
        '<input type="number" min="0" name="variant-stock-' + index + '-' + i + '" data-stock-size="' + esc(s) + '" value="' + val + '" style="width:100%;text-align:center;padding:6px 4px;" oninput="window._refreshVariantStockTotal(' + index + ')">' +
      '</div>';
    }).join('');
    var total = keys.reduce(function(sum, s){ return sum + (typeof stock[s] === 'number' ? stock[s] : 0); }, 0);
    return '<div class="variant-stock-grid" data-variant-stock-index="' + index + '" style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border);">' +
      '<div class="pe-pick-head"><span>Stock by size</span></div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(56px,1fr));gap:8px;">' + cells + '</div>' +
      '<div class="variant-stock-total" id="variant-stock-total-' + index + '" style="font-size:10.5px;color:var(--muted);margin-top:8px;">' + total + ' total for this colour</div>' +
    '</div>';
  }

  window._refreshVariantStockTotal = function(index) {
    var block = document.querySelector('[data-variant-stock-index="' + index + '"]');
    var totalEl = safeEl('variant-stock-total-' + index);
    if (!block || !totalEl) return;
    var total = 0;
    block.querySelectorAll('input[data-stock-size]').forEach(function(inp) { total += parseInt(inp.value, 10) || 0; });
    totalEl.textContent = total + ' total for this colour';
    window._refreshGrandStockTotal();
  };

  window._refreshGrandStockTotal = function() {
    var grandEl = safeEl('pf-stock-total');
    var labelEl = safeEl('pf-stock-label');
    if (!grandEl) return;
    var total = 0;
    document.querySelectorAll('.variant-stock-grid input[data-stock-size]').forEach(function(inp) { total += parseInt(inp.value, 10) || 0; });
    grandEl.textContent = total;
    if (!labelEl) return;
    if (total === 0)     labelEl.textContent = 'Out of stock';
    else if (total <= 3) labelEl.textContent = total + ' left, low stock';
    else                  labelEl.textContent = total + ' in stock';
  };

  // Rebuilds every variant's stock grid to match a new size list (the
  // Sizes field changed), carrying forward whatever was already typed
  // for any size that still exists.
  window._rebuildAllVariantStockGrids = function(sizes) {
    document.querySelectorAll('.variant-block').forEach(function(block) {
      var index = parseInt(block.getAttribute('data-variant-index'), 10);
      var gridEl = block.querySelector('.variant-stock-grid');
      if (!gridEl) return;
      var existingStock = {};
      gridEl.querySelectorAll('input[data-stock-size]').forEach(function(inp) {
        existingStock[inp.getAttribute('data-stock-size')] = parseInt(inp.value, 10) || 0;
      });
      gridEl.outerHTML = buildVariantStockGrid(index, sizes, existingStock);
    });
    window._refreshGrandStockTotal();
  };

  // ── PRICING / STOCK HELPERS ───────────────────────────────────

  window._pfUpdateMargin = function() {
    var priceEl     = document.querySelector('[name="price"]');
    var salePriceEl = document.querySelector('[name="salePrice"]');
    var displayEl   = safeEl('pf-margin-display');
    if (!priceEl || !displayEl) return;
    var price     = parseFloat(priceEl.value) || 0;
    var salePrice = salePriceEl && salePriceEl.value ? parseFloat(salePriceEl.value) : null;
    var effective = salePrice !== null ? salePrice : price;
    if (price <= 0) { displayEl.style.display = 'none'; return; }
    var discount = salePrice !== null ? Math.round((1 - salePrice / price) * 100) : 0;
    displayEl.style.display = 'block';
    displayEl.innerHTML =
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="color:var(--muted);">Selling price</span><span>R' + effective.toLocaleString('en-ZA') + '</span></div>' +
      (salePrice !== null ? '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="color:var(--muted);">Discount</span><span style="color:var(--danger);">-' + discount + '%</span></div>' : '') +
      '<div style="display:flex;justify-content:space-between;"><span style="color:var(--muted);">Original price</span><span>R' + price.toLocaleString('en-ZA') + '</span></div>';
  };

  // ── VARIANT ADD / REMOVE ──────────────────────────────────────

  window._addVariant = function() {
    var c = safeEl('variants-container');
    if (!c) return;
    var cat = (document.querySelector('[name="category"]') || {}).value || 'dresses';
    var sizesEl = safeEl('pf-sizes-input');
    var unitEl  = safeEl('pf-size-unit');
    var sizes = sizesEl ? computeSizesList(sizesEl.value, unitEl ? unitEl.value : 'Custom') : [];
    c.insertAdjacentHTML('beforeend', buildVariantBlock({ images:{ model:[], ghost:[], detail:[] } }, c.children.length, cat, sizes, {}));
  };

  window._removeVariant = function(index) {
    var container = safeEl('variants-container');
    if (!container) return;
    var blocks = container.querySelectorAll('.variant-block');
    if (blocks.length <= 1) { showToast('Need at least one variant', 'info'); return; }
    var cat = (document.querySelector('[name="category"]') || {}).value || 'dresses';
    var sizesEl = safeEl('pf-sizes-input');
    var unitEl  = safeEl('pf-size-unit');
    var sizes = sizesEl ? computeSizesList(sizesEl.value, unitEl ? unitEl.value : 'Custom') : [];

    // Read every surviving block's current values, then rebuild them
    // from scratch at their new index via buildVariantBlock(), rather
    // than renumbering data-variant-index in place. Renumbering alone
    // left each block's <input name="variant-color-N"> (baked in once
    // at build time) pointing at its old index, and
    // _handleProductSubmit reads variants by name sequentially from
    // variant-color-0 — removing any variant but the last one created
    // a gap there that silently dropped it and every variant after it
    // on save. Rebuilding keeps every generated attribute (name, id,
    // onchange index) consistent with each block's new position.
    var remaining = [];
    blocks.forEach(function(b) {
      if (parseInt(b.getAttribute('data-variant-index'), 10) === index) return;
      var vi = b.getAttribute('data-variant-index');
      var colorEl  = b.querySelector('[name="variant-color-'  + vi + '"]');
      var swatchEl = b.querySelector('[name="variant-swatch-' + vi + '"]');
      var swatchImgEl = b.querySelector('[name="variant-swatchimg-' + vi + '"]');
      var getUrls = function(type) {
        var sel = b.querySelector('[data-img-type="' + type + '"]');
        return sel ? Array.from(sel.selectedOptions).map(function(o){ return o.value; }) : [];
      };
      var stock = {};
      b.querySelectorAll('input[data-stock-size]').forEach(function(inp) {
        stock[inp.getAttribute('data-stock-size')] = parseInt(inp.value, 10) || 0;
      });
      remaining.push({
        color:  colorEl  ? colorEl.value  : '',
        swatch: swatchEl ? swatchEl.value : '#111',
        swatchImage: swatchImgEl ? swatchImgEl.value : '',
        images: { model: getUrls('model'), ghost: getUrls('ghost'), detail: getUrls('detail') },
        stock:  stock
      });
    });

    container.innerHTML = remaining.map(function(v, i) { return buildVariantBlock(v, i, cat, sizes, v.stock); }).join('');
    remaining.forEach(function(v, i) { _refreshVariantPreviewStrip(i); });
    window._refreshGrandStockTotal();
  };

  // ── SUBMIT ────────────────────────────────────────────────────

  window._handleProductSubmit = function(e, existingId) {
    e.preventDefault();
    var form            = e.target;
    var allProducts     = window._allProducts || [];
    var existingProduct = existingId ? allProducts.find(function(p){ return p.id === existingId; }) : null;

    var price     = parseFloat(form.price.value);
    var salePrice = form.salePrice.value ? parseFloat(form.salePrice.value) : null;

    if (!String(form.name.value || '').trim()) { showToast('Add a title', 'error'); return; }
    if (!form.category.value) { showToast('Choose a category', 'error'); window._peOpen('category'); return; }
    if (isNaN(price) || price < 0) { showToast('Invalid price', 'error'); return; }

    var unitEl  = safeEl('pf-size-unit');
    var sizesEl = safeEl('pf-sizes-input');
    var unit    = unitEl  ? unitEl.value  : 'Custom';
    var rawSizes = sizesEl ? sizesEl.value : (form.sizes ? form.sizes.value : '');
    var sizes = computeSizesList(rawSizes, unit);

    // Stock is entered per size within each color variant; the product's
    // total is just the sum of those, computed here rather than trusted
    // from a separate manual field that could drift out of sync with the
    // real per-size numbers.
    var stockByVariant = {};
    var stock = 0;
    document.querySelectorAll('.variant-stock-grid').forEach(function(grid) {
      var vi = grid.getAttribute('data-variant-stock-index');
      var sizeStock = {};
      grid.querySelectorAll('input[data-stock-size]').forEach(function(inp) {
        var qty = parseInt(inp.value, 10);
        if (isNaN(qty) || qty < 0) qty = 0;
        sizeStock[inp.getAttribute('data-stock-size')] = qty;
        stock += qty;
      });
      stockByVariant[vi] = sizeStock;
    });

    // Slug: keep the existing one untouched on edit. Only generate a new
    // one if this product genuinely has none yet (new product, or an old
    // product that predates slugs and hasn't been backfilled).
    var slug = (existingProduct && existingProduct.slug)
      ? existingProduct.slug
      : _uniqueSlug(_slugify(form.name.value), allProducts, existingId || null);

    // Badge: if "Custom..." was selected, use the typed text; otherwise
    // use the preset value directly (already stored exactly as it should
    // display, e.g. "sold out").
    var badgeSelectVal = form.badge.value;
    var badgeValue = badgeSelectVal === '__custom__'
      ? (form.badgeCustom ? form.badgeCustom.value.trim() : '')
      : badgeSelectVal;

    var data = {
      id:                   existingId || form.sku.value || ('prod-' + Date.now()),
      slug:                 slug,
      sku:                  form.sku.value,
      name:                 form.name.value,
      brand:                form.brand.value,
      // Re-derived from the current Brand selection on every save, not
      // just at creation — previously, editing an existing product and
      // changing its Brand dropdown left vendorId silently pointing at
      // whatever brand the product was originally created with, so the
      // product would show up when filtering by brand name (which reads
      // the `brand` field) but never match its real vendor by vendorId
      // (brand pages, admin's vendor product counts/lists).
      // No 'janedore' fallback here on purpose: that string isn't a real
      // vendor doc id, but it happens to match the house brand's slug, so
      // an unresolved brand used to silently send the product's brand
      // link to the Janedore page instead of leaving it unset.
      vendorId:             window._currentVendorId || resolveVendorId(form.brand.value) || (existingProduct ? existingProduct.vendorId : null) || null,
      category:             form.category.value,
      gender:               form.gender ? form.gender.value : window.JDTaxonomy.genderOf(existingProduct),
      price:                price,
      salePrice:            salePrice,
      badge:                badgeValue || null,
      sizes:                sizes,
      sizeUnit:             unit,
      stock:                stock,
      stockByVariant:       stockByVariant,
      status:               form.status.value,
      featured:             form.featured.value === 'true',
      description:          markdownToHtml(form.description.value),
      productFeatures:      form.productFeatures.value,
      compositionCare:      form.compositionCare.value,
      measurements:         form.measurements ? form.measurements.value : '',
      shippingReturns:      form.shippingReturns.value,
      shippingWeight:       parseFloat(form.shippingWeight.value) || 0,
      parcel:               (function() {
        var dims = { lengthCm: parseFloat(form.parcelLength.value) || 0, widthCm: parseFloat(form.parcelWidth.value) || 0, heightCm: parseFloat(form.parcelHeight.value) || 0 };
        return dims.lengthCm && dims.widthCm && dims.heightCm ? dims : null;
      })(),
      internationalShipping: form.internationalShipping.value === 'true',
      noReturns:            !!(form.noReturns && form.noReturns.value === 'true'),
      onlineStore:          form.onlineStore ? form.onlineStore.value === 'true' : true,
      seoTitle:             form.seoTitle ? form.seoTitle.value : '',
      metaDescription:      form.metaDescription ? form.metaDescription.value : '',
      collections:          (function() {
        var selected = Array.prototype.slice.call(form.querySelectorAll('input[name="collectionHandles"]:checked')).map(function(input) { return input.value; });
        var legacy = [];
        try { legacy = JSON.parse((form.elements.legacyCollections || {}).value || '[]'); } catch (_) {}
        return legacy.concat(selected.filter(function(value) { return legacy.indexOf(value) === -1; }));
      })(),
      tags:                 form.tags.value.split(',').map(function(s){ return s.trim(); }).filter(Boolean),
      createdAt:            existingProduct ? (existingProduct.createdAt || new Date().toISOString()) : new Date().toISOString(),
      updatedAt:            new Date().toISOString(),
      variants:             [],
      media:                _mediaPool.slice()
    };

    var vi = 0;
    while (form['variant-color-' + vi] !== undefined) {
      var block = document.querySelector('[data-variant-index="' + vi + '"]');
      var getSelected = function(type) {
        if (!block) return [];
        var sel = block.querySelector('[data-img-type="' + type + '"]');
        return sel ? Array.from(sel.selectedOptions).map(function(o){ return o.value; }) : [];
      };
      var vImages = { model: getSelected('model'), ghost: getSelected('ghost'), detail: getSelected('detail') };
      // Saved only while that photo is still one of this colour's.
      var swatchImage = form['variant-swatchimg-' + vi] ? form['variant-swatchimg-' + vi].value : '';
      if ([].concat(vImages.model, vImages.ghost, vImages.detail).indexOf(swatchImage) === -1) swatchImage = '';
      data.variants.push({
        color:  form['variant-color-'  + vi].value.trim(),
        swatch: form['variant-swatch-' + vi].value.trim() || '#111',
        swatchImage: swatchImage,
        images: vImages
      });
      vi++;
    }

    if (data.variants.length === 0) {
      data.variants.push({ color:'Default', swatch:'#111', images:{ model:[], ghost:[], detail:[] } });
    }

    if (form.waitlist) data.waitlist = form.waitlist.value === 'true';

    if (!data.parcel && (form.parcelLength.value || form.parcelWidth.value || form.parcelHeight.value)) {
      showToast('Add all three parcel measurements: length, width and height.', 'error'); window._peOpen('shipping'); return;
    }
    // Size guide: a photo must be approved by a Super Admin before the
    // product is published (firestore.rules checks this too).
    if (window._sizeGuideFormData) Object.assign(data, window._sizeGuideFormData(form));
    if (data.status === 'active' && data.sizeGuideImage && !data.sizeGuideApproved) {
      showToast('The size guide photo needs Super Admin approval before this product can be published.', 'error');
      return;
    }

    var isPreorder = badgeValue === 'pre-order';
    data.preorderShipDate = isPreorder && form.preorderShipDate ? (form.preorderShipDate.value || null) : null;
    if (isPreorder && !data.preorderShipDate) { showToast('Add the estimated dispatch date for this pre-order.', 'error'); return; }
    var oldShipDate = existingProduct && String(existingProduct.badge || '').toLowerCase() === 'pre-order' ? (existingProduct.preorderShipDate || '') : '';

    if (!data.vendorId) {
      showToast('No vendor found for brand "' + data.brand + '". Product saved without a brand link.', 'error');
    }

    saveProduct(data, function() {
      // A pre-order's ship date moved: tell everyone who has paid for it.
      if (isPreorder && oldShipDate && oldShipDate !== data.preorderShipDate) notifyPreorderDateChanged(data.id, oldShipDate);
    });
  };


  // Categories manager: categories are stored in Firestore and assigned through
  // the existing product.category field so category browsing stays compatible.
  var categoriesRef = window._adminDB.collection('categories');
  window._renderCategoriesTab = function() {
    var mc = safeEl('main-content'); if (!mc) return;
    if (window._currentUserRole !== 'SUPER_ADMIN') { mc.innerHTML = '<div class="empty-state"><p>Only Super Admins can manage categories.</p></div>'; return; }
    var topActions = safeEl('top-nav-actions');
    if (topActions) {
      topActions.innerHTML =
        '<button class="orders-create-btn" type="button" onclick="window._showCategoryForm()" aria-label="Add category" title="Add category"><i class="ph ph-plus-circle"></i></button>' +
        '<div class="admin-bulk-actions-wrap"><button class="orders-actions-btn" type="button" onclick="window._toggleCatalogActions(event,\'categories\')" aria-label="Category actions" title="Actions"><i class="ph ph-dots-three"></i></button><div class="admin-catalog-actions" id="categories-actions-menu" hidden><div class="admin-catalog-actions-title">Actions</div><button type="button" onclick="window._catalogBulkStart(\'categories\')"><i class="ph ph-check-circle"></i> Select items</button><button type="button" onclick="window._loadAdminCategories()"><i class="ph ph-arrow-clockwise"></i> Refresh categories</button></div></div>';
    }
    mc.innerHTML = '<div id="categories-admin-form-wrap"></div><div id="categories-admin-list"></div>';
    window._loadAdminCategories();
  };
  window._loadAdminCategories = function() {
    var list = safeEl('categories-admin-list'); if (list) list.innerHTML = '<div class="catalog-loading">Loading categories…</div>';

    // Categories are independently public-readable. A denied collections query
    // must not make the entire Categories screen look like its own read failed.
    categoriesRef.get().then(function(snapshot) {
      var categories = snapshot.docs.map(function(doc) { return Object.assign({id:doc.id}, doc.data()); });
      categories.sort(function(a,b) { return String(a.name || '').localeCompare(String(b.name || '')); });
      window._adminCategoriesData = categories;

      return window._adminDB.collection('collections').get().then(function(collectionSnapshot) {
        window._adminCollectionsData = collectionSnapshot.docs.map(function(doc) { return Object.assign({id:doc.id}, doc.data()); });
      }).catch(function(err) {
        window._adminCollectionsData = [];
        console.error('[JANEDORE CATEGORIES] Could not load collection counts:', err);
      }).then(function() {
        renderAdminCategoriesList(categories);
      });
    }).catch(function(err) {
      if (list) list.innerHTML = '<div class="catalog-empty"><p>Could not load categories</p><span>' + esc(err.message || 'Please try again.') + '</span><button class="btn btn-ghost" type="button" onclick="window._loadAdminCategories()">Retry</button></div>';
    });
  };

  var _catalogBulk = { type: '', ids: [] };
  window._catalogBulkStart = function(type) {
    _catalogBulk = {type:type,ids:[]};
    document.querySelectorAll('.admin-catalog-actions').forEach(function(m){m.hidden=true;});
    document.body.classList.add('admin-catalog-selecting');
    window._catalogBulkBar();
  };
  window._catalogBulkToggle = function(event,type,id,open) {
    if (!document.body.classList.contains('admin-catalog-selecting')) { if(open) open(); return; }
    event.preventDefault(); event.stopPropagation();
    if (_catalogBulk.type !== type) return;
    var i=_catalogBulk.ids.indexOf(id);
    if(i<0)_catalogBulk.ids.push(id);else _catalogBulk.ids.splice(i,1);
    var row=document.querySelector('[data-catalog-id="'+CSS.escape(id)+'"]');
    if(row)row.classList.toggle('is-catalog-selected',i<0);
    window._catalogBulkBar();
  };
  window._catalogBulkBar = function() {
    var old=document.getElementById('admin-catalog-selection-bar');if(old)old.remove();
    if(!document.body.classList.contains('admin-catalog-selecting'))return;
    var bar=document.createElement('div');bar.id='admin-catalog-selection-bar';bar.className='admin-catalog-selection-bar';
    bar.innerHTML='<button type="button" class="admin-selection-count" onclick="window._catalogBulkCancel()"><i class="ph ph-x-circle"></i> '+_catalogBulk.ids.length+'</button><button type="button" class="admin-selection-delete" '+(!_catalogBulk.ids.length?'disabled':'')+' onclick="window._catalogBulkDelete()">Delete</button>';
    document.body.appendChild(bar);
  };
  window._catalogBulkCancel = function() {
    document.body.classList.remove('admin-catalog-selecting');
    document.querySelectorAll('.is-catalog-selected').forEach(function(r){r.classList.remove('is-catalog-selected');});
    var bar=document.getElementById('admin-catalog-selection-bar');if(bar)bar.remove();
    _catalogBulk={type:'',ids:[]};
  };
  window._catalogBulkDelete = function() {
    var ids=_catalogBulk.ids.slice(),type=_catalogBulk.type;
    if(!ids.length)return;
    if(type==='categories') {
      if(window._currentUserRole!=='SUPER_ADMIN'){showToast('Only Super Admins can delete categories.','error');return;}
      var items=(window._adminCategoriesData||[]).filter(function(x){return ids.indexOf(x.id)>=0;});
      if(!confirm('Delete '+items.length+' selected tile'+(items.length===1?'':'s')+'? Their products keep their category. This cannot be undone.'))return;
      var batch=window._adminDB.batch();
      items.forEach(function(item){batch.delete(categoriesRef.doc(item.id));});
      batch.commit().then(function(){showToast('Selected tiles deleted');window._catalogBulkCancel();window._loadAdminCategories();}).catch(function(e){showToast('Could not delete tiles: '+e.message,'error');});
    } else if(type==='collections') {
      var items=(window._adminCollectionsData||[]).filter(function(x){return ids.indexOf(x.id)>=0;});
      if(!confirm('Delete '+items.length+' selected collection'+(items.length===1?'':'s')+'? This cannot be undone.'))return;
      Promise.all(items.map(function(item){return window._deleteAdminCollection(item.id,true);})).then(function(){showToast('Selected collections deleted');window._catalogBulkCancel();window._loadProducts();window._loadAdminCollections();}).catch(function(e){showToast('Could not delete collections: '+(e.message||'Please try again.'),'error');});
    } else if(type==='products') {
      if(!isSuperAdmin()){showToast('Only Super Admin can delete products.','error');return;}
      if(!confirm('Delete '+ids.length+' selected product'+(ids.length===1?'':'s')+'? This cannot be undone.'))return;
      var pbatch=window._adminDB.batch();
      ids.forEach(function(id){pbatch.delete(productsRef.doc(id));});
      pbatch.commit().then(function(){showToast(ids.length===1?'Product deleted':ids.length+' products deleted');window._catalogBulkCancel();window._loadProducts();window._renderProductsTab();}).catch(function(e){showToast('Could not delete products: '+e.message,'error');});
    } else if(type==='brands') {
      if(window._currentUserRole!=='SUPER_ADMIN'){showToast('Only Super Admin can delete brands.','error');return;}
      var items=(window._vendorsData||[]).filter(function(x){return ids.indexOf(x.id)>=0;});
      if(!confirm('Delete '+items.length+' selected brand'+(items.length===1?'':'s')+'? This cannot be undone.'))return;
      Promise.all(items.map(function(item){
        var tombstone = window._adminDB.collection('vendorDeletionTombstones').doc(item.id);
        return tombstone.set({vendorId:item.id,deletedAt:new Date().toISOString()})
          .then(function(){return window._adminDB.collection('vendors').doc(item.id).delete();});
      })).then(function(){showToast('Selected brands deleted');window._catalogBulkCancel();window._renderVendorsTab();}).catch(function(e){showToast('Could not delete brands: '+e.message,'error');});
    }
  };
  window._toggleCatalogActions = function(event,type){event.stopPropagation();var menu=document.getElementById(type+'-actions-menu');if(menu)menu.hidden=!menu.hidden;};
  document.addEventListener('click',function(event){if(!event.target.closest('.admin-bulk-actions-wrap'))document.querySelectorAll('.admin-catalog-actions').forEach(function(m){m.hidden=true;});});

  function renderAdminCategoriesList(categories) {
    var target = safeEl('categories-admin-list'); if (!target) return;
    var products = window._allProducts || [];
    var collections = window._adminCollectionsData || [];
    var stats = function(category) {
      var dept = window.JDTaxonomy.department(category.slug);
      var categoryProducts = products.filter(function(p) { return p.status !== 'archived' && (dept ? window.JDTaxonomy.departmentOf(p.category) === dept.slug : p.category === category.slug); });
      var brands = {};
      categoryProducts.forEach(function(p) { var brand = String(p.brand || p.vendorName || '').trim(); if (brand) brands[brand.toLowerCase()] = true; });
      var linkedCollections = collections.filter(function(collection) {
        if (collection.status === 'archived') return false;
        return categoryProducts.some(function(product) {
          if (collection.collectionType === 'automated') {
            if (collection.automatedRule === 'sale') return typeof window._hasSalePrice === 'function' ? window._hasSalePrice(product) : Number(product.salePrice) > 0 && Number(product.salePrice) < Number(product.price || 0);
            if (collection.automatedRule === 'newin') return false;
            if (collection.automatedRule === 'freedelivery') return window._isFreeDeliveryBrandProduct(product);
          }
          var values = Array.isArray(product.collections) ? product.collections : String(product.collections || '').split(',');
          var handle = String(collection.handle || collection.slug || collection.id).toLowerCase();
          var title = String(collection.title || collection.name || '').toLowerCase();
          return values.some(function(value) { value = String(value || '').trim().toLowerCase(); return value && (value === handle || value === title); });
        });
      });
      return { products:categoryProducts.length, brands:Object.keys(brands).length, collections:linkedCollections.length };
    };
    var toolbar = '<div class="orders-search-row"><div class="orders-search-wrap"><i class="ph ph-magnifying-glass"></i><input class="orders-search-input" id="categories-admin-search" placeholder="Search categories" oninput="window._filterAdminCategories()"></div></div>';
    if (!categories.length) {
      target.innerHTML = toolbar + '<div class="orders-empty-state"><div class="orders-empty-icon"><i class="ph-light ph-squares-four"></i></div><div class="orders-empty-title">No categories yet</div><div class="orders-empty-sub">Add your first department when you are ready.</div></div>';
      return;
    }
    target.innerHTML = toolbar + '<div class="products-list" role="list">' + categories.map(function(category) {
      var count = stats(category);
      var title = category.name || '';
      var search = String(title + ' ' + (category.slug || '')).toLowerCase();
      var image = category.imageUrl ? '<img src="' + esc(category.imageUrl) + '" alt="" loading="lazy" class="pi-thumb" style="width:40px;height:40px;object-fit:cover;border-radius:4px;flex-shrink:0;">' : '<div style="width:40px;height:40px;border-radius:4px;background:var(--surface2);margin-right:12px;flex-shrink:0;display:flex;align-items:center;justify-content:center;color:var(--muted);"><i class="ph ph-image"></i></div>';
      return '<div class="products-row admin-selectable-row" role="listitem" data-catalog-id="' + esc(category.id) + '" data-category-search="' + esc(search) + '" onclick="window._catalogBulkToggle(event,\'categories\',\'' + esc(category.id) + '\',function(){window._showCategoryForm(\'' + esc(category.id) + '\')})"><span class="admin-select-check"><i class="ph ph-check"></i></span>' + image +
        '<div style="flex:1;min-width:0;"><div class="pi-name">' + esc(title) + '</div><div class="pi-meta">' + count.collections + ' collections · ' + count.brands + ' brands</div>' +
        '<div class="pi-meta">' + count.products + ' products' + (category.featuredOnHomepage ? ' · Featured on homepage' : '') + '</div></div><i class="ph ph-caret-right" style="color:var(--muted);"></i></div>';
    }).join('') + '<div class="orders-empty-sub" id="categories-admin-no-results" style="display:none;padding:18px 0;">No categories match your search.</div></div>';
  }
  window._filterAdminCategories = function() {
    var input = safeEl('categories-admin-search');
    var query = input ? input.value.toLowerCase().trim() : '';
    var rows = Array.prototype.slice.call(document.querySelectorAll('[data-category-search]'));
    var visible = 0;
    rows.forEach(function(row) {
      var match = (row.getAttribute('data-category-search') || '').indexOf(query) !== -1;
      row.style.display = match ? 'flex' : 'none';
      if (match) visible++;
    });
    var total = safeEl('categories-admin-total');
    if (total) total.textContent = visible + ' categor' + (visible === 1 ? 'y' : 'ies');
    var empty = safeEl('categories-admin-no-results');
    if (empty) empty.style.display = visible ? 'none' : 'block';
  };
  // A tile on the homepage's "Shop by categories" and the Categories page:
  // a name, an image, and the department or category (taxonomy.js) it
  // opens. Which category a product is in is set on the product itself.
  function categoryTreeOptions(selected) {
    return window.JDTaxonomy.DEPARTMENTS.map(function(d) {
      return '<optgroup label="' + esc(d.name) + '">' +
        '<option value="' + esc(d.slug) + '"' + (selected === d.slug ? ' selected' : '') + '>All ' + esc(d.name) + '</option>' +
        d.categories.map(function(c) { return '<option value="' + esc(c.slug) + '"' + (selected === c.slug ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') +
        '</optgroup>';
    }).join('');
  }
  window._showCategoryForm = function(categoryId) {
    var wrap = safeEl('categories-admin-form-wrap'); if (!wrap) return;
    var category = (window._adminCategoriesData || []).find(function(c) { return c.id === categoryId; }) || {name:'',imageUrl:'',slug:''};
    var dept = window.JDTaxonomy.department(category.slug);
    var target = dept ? dept.slug : category.slug;
    wrap.innerHTML = '<form id="admin-category-form" style="border:1px solid var(--border);border-radius:12px;padding:18px;margin-bottom:20px;background:var(--surface);" onsubmit="window._saveAdminCategory(event,\'' + esc(categoryId || '') + '\')"><div style="font-weight:600;margin-bottom:16px;">' + (categoryId ? 'Edit category tile' : 'New category tile') + '</div>' +
      '<div class="form-group"><label for="admin-category-name">Name on the tile</label><input id="admin-category-name" name="name" required maxlength="80" value="' + esc(category.name || '') + '" placeholder="e.g. Clothing"></div>' +
      '<div class="form-group"><label for="admin-category-slug">Opens</label><select id="admin-category-slug" name="slug" required style="width:100%;">' + (target && !window.JDTaxonomy.department(target) && !window.JDTaxonomy.category(target) ? '<option value="" selected>Pick a department or category</option>' : '') + categoryTreeOptions(target) + '</select><div style="font-size:11px;color:var(--muted);margin-top:5px;">The department or category page this tile opens. Products are put in a category on the product itself (Products &gt; Category).</div></div>' +
      '<div class="form-group"><label for="admin-category-image">Image</label><div style="display:flex;gap:8px;flex-wrap:wrap;"><input id="admin-category-image" name="imageUrl" value="' + esc(category.imageUrl || '') + '" placeholder="Image URL" style="flex:1;min-width:180px;"><button class="btn btn-sm btn-ghost" type="button" onclick="window._uploadCategoryImage()"><i class="ph-light ph-cloud-arrow-up"></i> Upload image</button></div><div id="admin-category-image-preview" style="margin-top:10px;">' + (category.imageUrl ? '<img src="' + esc(category.imageUrl) + '" alt="" style="max-width:180px;max-height:130px;object-fit:cover;border-radius:8px;">' : '') + '</div></div>' +
      '<div class="form-group"><label style="display:flex;align-items:center;gap:9px;"><input type="checkbox" name="featuredOnHomepage"' + (category.featuredOnHomepage ? ' checked' : '') + '> Feature this tile on the homepage</label><div style="font-size:11px;color:var(--muted);margin-top:5px;">Featured tiles show on the homepage. All tiles remain listed on the Categories page.</div></div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px;"><button type="button" class="btn btn-ghost" onclick="window._cancelCategoryForm()">Cancel</button><button type="submit" class="btn btn-primary">Save tile</button></div></form>';
  };
  window._uploadCategoryImage = function() {
    if (typeof window._uploadToCloudinary !== 'function') { showToast('Image upload is not ready yet. Please try again.', 'error'); return; }
    window._uploadToCloudinary(function(url) { var input = safeEl('admin-category-image'), preview = safeEl('admin-category-image-preview'); if (input) input.value = url; if (preview) preview.innerHTML = '<img src="' + esc(url) + '" alt="" style="max-width:180px;max-height:130px;object-fit:cover;border-radius:8px;">'; }, false);
  };
  window._cancelCategoryForm = function() { var wrap = safeEl('categories-admin-form-wrap'); if (wrap) wrap.innerHTML = ''; };
  window._saveAdminCategory = function(event, categoryId) {
    event.preventDefault();
    if (!window._currentUser || !window._roleResolved || window._currentUserRole !== 'SUPER_ADMIN') { showToast('Only an authenticated Super Admin can save categories.', 'error'); return; }
    var form = safeEl('admin-category-form'); if (!form) return;
    var name = (form.elements.name.value || '').trim(), imageUrl = (form.elements.imageUrl.value || '').trim(), slug = form.elements.slug.value;
    if (!name) { showToast('Enter a name for the tile.', 'error'); return; }
    if (!slug) { showToast('Pick the department or category this tile opens.', 'error'); return; }
    if ((window._adminCategoriesData || []).some(function(c) { return c.slug === slug && c.id !== categoryId; })) { showToast('There is already a tile for that department or category.', 'error'); return; }
    var ref = categoryId ? categoriesRef.doc(categoryId) : categoriesRef.doc(slug);
    var data = {name:name,slug:slug,imageUrl:imageUrl,featuredOnHomepage:!!form.elements.featuredOnHomepage.checked,updatedAt:firebase.firestore.FieldValue.serverTimestamp()};
    if (!categoryId) data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
    ref.set(data,{merge:true}).then(function() {
      showToast('Tile saved'); window._loadAdminCategories(); window._cancelCategoryForm();
    }).catch(function(err) { showToast('Could not save tile: ' + (err.message || 'Unknown error'), 'error'); });
  };
  window._deleteCategory = function(categoryId) {
    if (window._currentUserRole !== 'SUPER_ADMIN') { showToast('Only Super Admins can delete categories.', 'error'); return; }
    var category = (window._adminCategoriesData || []).find(function(c) { return c.id === categoryId; });
    if (!category || !confirm('Delete the tile "' + category.name + '"? Its products keep their category.')) return;
    categoriesRef.doc(categoryId).delete().then(function() { showToast('Tile deleted'); window._loadAdminCategories(); }).catch(function(err) { showToast('Could not delete tile: ' + (err.message || 'Unknown error'), 'error'); });
  };

})();
