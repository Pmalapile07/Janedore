(function () {
  'use strict';

  if (!window._adminDB) return;

  var db                = window._adminDB;
  var esc               = window._esc;
  var safeUrl           = window._safeUrl;
  var safeEl            = window._safeEl;
  var fmt               = window._fmt;
  var fmtDate           = window._fmtDate;
  var fmtTime           = window._fmtTime;
  var showToast         = window._showToast;
  var statusBadge       = window._statusBadge;
  var mountPanel        = window._mountPanel;
  var closePanel        = window._closePanel;
  var ordersRef         = window._ordersRef;
  var productsRef       = window._productsRef;
  var ORDER_STATUSES    = window._ORDER_STATUSES;

  var draftsRef = db.collection('order_drafts');

  var COURIERS = [
    'The Courier Guy',
    'Fastway',
    'DHL',
    'Aramex',
    'DSV',
    'Internet Express',
    'MDS Collivery',
    'Rhenus',
    'Other'
  ];

  var ABANDONED_THRESHOLD_MS = 60 * 60 * 1000;

  window._selectedOrders = {};
  window._bulkMode = false;

  // "Abandoned" means we genuinely don't know what happened — payment
  // never resolved either way. An explicit outcome (paid, cancelled at
  // PayFast, or failed per PayFast's own ITN) is a known result, not an
  // abandonment, even though none of those is 'paid' either.
  function isAbandoned(o) {
    if ((o.status || 'pending') !== 'pending') return false;
    if ((o.paymentStatus || 'unpaid') !== 'unpaid') return false;
    if (!o.createdAt) return true;
    var ts = o.createdAt.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
    return (Date.now() - ts.getTime()) > ABANDONED_THRESHOLD_MS;
  }
  window._isAbandonedOrder = isAbandoned;

  // Fulfilled means "someone added a tracking number" — for this
  // multi-vendor marketplace, each brand ships its own items from its
  // own warehouse, so there's no single "we packed it" event the way a
  // single-seller store has. o.fulfillmentStatus is never stored
  // directly (nothing writes it any more) — it's always derived here
  // from the real tracking data, so it can never drift out of sync with
  // what vendors have actually done:
  //   - an order with vendorIds (the normal, checkout-created case):
  //     'fulfilled' once every vendor on the order has added tracking
  //     in o.vendorTracking, 'partial' once some have, else 'unfulfilled'.
  //   - a manually-created order with no vendor split (admin's own "New
  //     Order" form): falls back to the single legacy trackingNumber
  //     field, same as before this existed.
  //   - pre-order lines are their own package per brand (they ship later),
  //     tracked at o.vendorTracking[vid].preorder; see server.js
  //     orderShipments(), which this mirrors.
  function groupTracking(o, group) {
    if (!group.vendorId) return o.trackingNumber ? { trackingNumber: o.trackingNumber, courier: o.courier } : null;
    var entry = (o.vendorTracking && o.vendorTracking[group.vendorId]) || null;
    if (group.preorder) return (entry && entry.preorder) || null;
    return entry;
  }

  // Collected by the customer from the brand (o.collectFrom, server.js
  // priceOrder): no courier. o.collection[key] { readyAt, collectedAt }
  // (collection-api.js). Ready for collection counts as sent.
  function groupCollection(o, group) {
    var vid = group.vendorId || 'vendor-janedore';
    if ((o.collectFrom || []).indexOf(vid) === -1) return null;
    return (o.collection || {})[vid + (group.preorder ? '__preorder' : '')] || {};
  }

  function computeFulfillmentStatus(o) {
    var vendorIds = Array.isArray(o.vendorIds) ? o.vendorIds : [];
    if (!vendorIds.length) {
      return o.trackingNumber ? 'fulfilled' : 'unfulfilled';
    }
    var groups = groupOrderItemsByVendor(o.items || []).filter(function (g) { return g.vendorId && vendorIds.indexOf(g.vendorId) !== -1; });
    if (!groups.length) return 'unfulfilled';
    var shipped = groups.filter(function (g) { var c = groupCollection(o, g); if (c) return !!c.readyAt; var t = groupTracking(o, g); if (t && t.bobgoShipmentId) return ['collected','in-transit','out-for-delivery','ready-for-pickup','delivered','finalised'].indexOf(String(t.bobgoStatus || '').toLowerCase()) !== -1; return t && t.trackingNumber; });
    if (shipped.length === 0) return 'unfulfilled';
    if (shipped.length === groups.length) return 'fulfilled';
    return 'partial';
  }

  // Splits an order's items into one group per vendor (preserving each
  // item's original index, which the image/SKU resolver keys off of) —
  // an item with no vendorId at all (shouldn't happen for a real
  // checkout-created order, but defensively handled) falls into its own
  // group with vendorId: null, which renderOrderDetailContent treats as
  // the legacy single-tracking case.
  function groupOrderItemsByVendor(items) {
    var groups = [];
    var byVendor = {};
    items.forEach(function (item, idx) {
      var pre = !!item.preorder;
      var key = (item.vendorId || '__none__') + (pre ? '__preorder' : '');
      if (!byVendor[key]) {
        byVendor[key] = { vendorId: item.vendorId || null, preorder: pre, shipBy: null, brand: item.brand || 'Items', items: [] };
        groups.push(byVendor[key]);
      }
      if (pre && item.preorderShipDate && (!byVendor[key].shipBy || item.preorderShipDate > byVendor[key].shipBy)) byVendor[key].shipBy = item.preorderShipDate;
      byVendor[key].items.push({ item: item, idx: idx });
    });
    return groups;
  }

  // Appends one entry to the order's real activity log (o.timeline) —
  // Firestore write plus an optimistic local update so the detail panel
  // (if open) reflects it immediately rather than waiting on a refetch.
  // FieldValue.serverTimestamp() can't be used inside an array element,
  // so this uses a plain ISO string instead, same as every other
  // timestamp this file already writes by hand (updatedAt, etc).
  function logOrderTimelineEvent(orderId, text) {
    var entry = { text: text, at: new Date().toISOString() };
    ordersRef.doc(orderId).update({
      timeline: firebase.firestore.FieldValue.arrayUnion(entry)
    }).catch(function (e) { console.warn('[ORDER_TIMELINE]', e.message); });
    if (window._ordersData) {
      var o = window._ordersData.filter(function (x) { return x.id === orderId; })[0];
      if (o) o.timeline = (o.timeline || []).concat([entry]);
    }
    return entry;
  }

  // ─── RENDER ORDERS TAB ───────────────────────────────────────

  window._renderOrdersTab = function () {
    var mc = safeEl('main-content');
    if (!mc) return;

    window._selectedOrders = {};
    window._bulkMode = false;

    var canUpdate = window._can('orders', 'update');
    var canDelete = window._can('orders', 'delete');

    // Create Order + the order-actions (⋯) menu render in the dark top
    // bar itself, next to "Orders", same as Shopify — not as a second
    // row inside the white content area below (that row used to be
    // nothing but these two buttons, which is the "huge empty gap
    // above search" this was causing).
    var topActionsEl = safeEl('top-nav-actions');
    if (topActionsEl) {
      topActionsEl.innerHTML =
        (window._can('orders', 'create')
          ? '<button class="orders-create-btn" onclick="window._openNewOrderForm()" aria-label="Create Order" title="Create Order">' +
              '<i class="ph ph-plus-circle"></i>' +
            '</button>'
          : '') +
        '<div class="orders-actions-menu-wrap">' +
          '<button class="orders-actions-btn" onclick="window._toggleOrdersActionsMenu(event)" aria-label="Order actions">' +
            '<i class="ph ph-dots-three"></i>' +
          '</button>' +
          '<div class="orders-actions-popover" id="orders-actions-popover" onclick="event.stopPropagation()">' +
            '<button class="orders-actions-item" onclick="window._toggleOrdersActionsMenu();window._refreshOrders()">' +
              '<i class="ph-light ph-arrows-clockwise"></i> Refresh' +
            '</button>' +
            (canUpdate
              ? '<button class="orders-actions-item" id="bulk-toggle-btn" onclick="window._toggleOrdersActionsMenu();window._toggleBulkMode()">' +
                  '<i class="ph-light ph-check-square"></i> Select Orders' +
                '</button>'
              : '') +
          '</div>' +
        '</div>';
    }

    mc.innerHTML =
      '<div id="bulk-actions" class="orders-bulk-bar" style="display:none;">' +
        '<select class="filter-select" id="bulk-status-select" style="padding:6px 24px 6px 9px;font-size:11px;">' +
          '<option value="">Bulk status...</option>' +
          ORDER_STATUSES.map(function (s) {
            return '<option value="' + s + '">' + s.charAt(0).toUpperCase() + s.slice(1) + '</option>';
          }).join('') +
        '</select>' +
        '<button class="btn btn-xs btn-primary" onclick="window._applyBulkStatus()">Apply</button>' +
        (canDelete
          ? '<button class="btn btn-xs btn-danger" onclick="window._applyBulkDelete()">Delete Selected</button>'
          : '') +
        '<button class="btn btn-xs btn-ghost" onclick="window._toggleBulkMode()">Cancel</button>' +
      '</div>' +
      '<div id="orders-toolbar-wrap"></div>' +
      '<div id="orders-table-wrap"></div>';

    renderOrdersUI([], true);
    loadOrders();
  };

  // ─── LOAD ────────────────────────────────────────────────────

  function loadOrders() {
    if (!window._can('orders', 'read')) {
      var wrap = safeEl('orders-table-wrap');
      if (wrap) wrap.innerHTML = '<p style="padding:16px;color:var(--danger);font-size:12px;">Access denied.</p>';
      return;
    }
    if (window._currentUserRole === 'VENDOR' && !window._currentVendorId) {
      var wrap0 = safeEl('orders-table-wrap');
      if (wrap0) wrap0.innerHTML = '<p style="padding:16px;color:var(--danger);font-size:12px;">No vendor account linked. Contact support.</p>';
      return;
    }

    var wrap = safeEl('orders-table-wrap');

    function finishLoad(orders) {
      window._ordersData = orders;
      window._selectedOrders = {};
      renderOrdersUI(window._ordersData);
    }

    function failLoad(e) {
      console.error('[ORDERS_LOAD]', e);
      if (wrap) {
        wrap.innerHTML =
          '<p style="color:var(--danger);font-size:12px;padding:16px;">Error: ' + esc(e.message) + '</p>';
      }
    }

    if (window._currentUserRole === 'VENDOR') {
      // A vendor's order list goes through the server instead of a direct
      // Firestore query: Firestore can't authorize a *list* request using a
      // rule that needs its own lookup, only request.auth.token claims, so
      // this is served by /api/vendor/orders (Firebase Admin SDK, bypasses
      // security rules entirely) rather than depending on that to be set up
      // exactly right on every account.
      window._currentUser.getIdToken().then(function (token) {
        return fetch('/api/vendor/orders', { headers: { Authorization: 'Bearer ' + token } });
      }).then(function (res) {
        return res.json().then(function (body) {
          if (!res.ok) throw new Error(body.error || 'Could not load orders');
          return body;
        });
      }).then(function (body) {
        finishLoad(body.orders || []);
      }).catch(failLoad);
    } else {
      ordersRef.orderBy('createdAt', 'desc').limit(200).get().then(function (snap) {
        finishLoad(snap.docs.map(function (d) {
          return Object.assign({ id: d.id }, d.data());
        }));
      }).catch(failLoad);
    }
  }

  window._refreshOrders = function () {
    showToast('Refreshing...');
    loadOrders();
  };

  // ─── BULK MODE ───────────────────────────────────────────────

  window._toggleBulkMode = function (forceValue) {
    window._bulkMode = (typeof forceValue === 'boolean') ? forceValue : !window._bulkMode;
    window._selectedOrders = {};

    var toggleBtn = safeEl('bulk-toggle-btn');
    var bulkActions = safeEl('bulk-actions');

    if (toggleBtn) toggleBtn.style.display = window._bulkMode ? 'none' : '';
    if (bulkActions) bulkActions.style.display = window._bulkMode ? 'flex' : 'none';

    if (window._ordersData) renderOrdersTable(window._ordersData);
  };

  window._toggleOrderSelection = function (orderId, checked) {
    if (checked) {
      window._selectedOrders[orderId] = true;
    } else {
      delete window._selectedOrders[orderId];
    }
    updateBulkCount();
  };

  window._toggleAllOrders = function (checked) {
    if (checked && window._ordersData) {
      window._ordersData.forEach(function (o) {
        window._selectedOrders[o.id] = true;
      });
    } else {
      window._selectedOrders = {};
    }
    if (window._ordersData) renderOrdersTable(window._ordersData);
    updateBulkCount();
  };

  function updateBulkCount() {
    var count = Object.keys(window._selectedOrders).length;
    var bulkActions = safeEl('bulk-actions');
    if (bulkActions) {
      var select = bulkActions.querySelector('select');
      if (select && count > 0) {
        select.options[0].textContent = count + ' order' + (count !== 1 ? 's' : '') + ' selected';
      } else if (select) {
        select.options[0].textContent = 'Bulk status...';
      }
    }
  }

  window._applyBulkStatus = function () {
    var status = (safeEl('bulk-status-select') || {}).value;
    if (!status) { showToast('Select a status first', 'error'); return; }
    if (ORDER_STATUSES.indexOf(status) === -1) { showToast('Invalid status', 'error'); return; }

    var ids = Object.keys(window._selectedOrders);
    if (ids.length === 0) { showToast('No orders selected', 'error'); return; }

    if (!confirm('Update ' + ids.length + ' order' + (ids.length !== 1 ? 's' : '') + ' to "' + status + '"?')) return;

    var batch = db.batch();
    var now = new Date().toISOString();
    ids.forEach(function (id) {
      batch.update(ordersRef.doc(id), { status: status, updatedAt: now });
    });

    batch.commit().then(function () {
      showToast(ids.length + ' order' + (ids.length !== 1 ? 's' : '') + ' updated to ' + status);
      ids.forEach(function (id) {
        logOrderTimelineEvent(id, 'You changed the order status to ' + status.charAt(0).toUpperCase() + status.slice(1) + '.');
        notifyStatus(id, status);
        var o = (window._ordersData || []).find(function (x) { return x.id === id; });
        if (o) o.status = status;
      });
      window._toggleBulkMode(false);
    }).catch(function (e) {
      showToast('Error: ' + e.message, 'error');
    });
  };

  window._applyBulkDelete = function () {
    if (!window._guard('orders', 'delete')) return;

    var ids = Object.keys(window._selectedOrders);
    if (ids.length === 0) { showToast('No orders selected', 'error'); return; }

    if (!confirm('Permanently delete ' + ids.length + ' order' + (ids.length !== 1 ? 's' : '') + '? This cannot be undone.')) return;

    var batch = db.batch();
    ids.forEach(function (id) {
      batch.delete(ordersRef.doc(id));
    });

    batch.commit().then(function () {
      showToast(ids.length + ' order' + (ids.length !== 1 ? 's' : '') + ' deleted');
      window._ordersData = (window._ordersData || []).filter(function (o) { return ids.indexOf(o.id) === -1; });
      window._toggleBulkMode(false);
    }).catch(function (e) {
      showToast('Error: ' + e.message, 'error');
    });
  };

  // ─── RENDER UI ───────────────────────────────────────────────

  function renderOrdersUI(orders, isLoading) {
    var toolbarWrap = safeEl('orders-toolbar-wrap');
    var tableWrap   = safeEl('orders-table-wrap');
    if (!toolbarWrap || !tableWrap) return;

    var toggleBtn = safeEl('bulk-toggle-btn');
    if (toggleBtn) toggleBtn.style.display = orders.length > 0 && !window._bulkMode ? '' : 'none';

    toolbarWrap.innerHTML =
      '<div class="orders-search-row">' +
        '<div class="orders-search-wrap">' +
          '<i class="ph ph-magnifying-glass"></i>' +
          '<input class="orders-search-input" id="order-search"' +
            ' placeholder="Search orders"' +
            ' oninput="window._filterOrders()">' +
        '</div>' +
        '<button class="orders-sort-btn" aria-label="Sort" title="Sort">' +
          '<i class="ph ph-arrows-down-up"></i>' +
        '</button>' +
        '<div class="orders-actions-menu-wrap">' +
          '<button class="orders-filter-btn" onclick="window._toggleOrdersPrintMenu(event)" aria-label="Print" title="Print">' +
            '<i class="ph ph-printer"></i>' +
          '</button>' +
          '<div class="orders-actions-popover" id="orders-print-popover" onclick="event.stopPropagation()">' +
            '<button class="orders-actions-item" onclick="window._printOrders(\'list\')"><i class="ph ph-list-bullets"></i> Print order list</button>' +
            '<button class="orders-actions-item" onclick="window._printOrders(\'slips\')"><i class="ph ph-package"></i> Print packing slips</button>' +
          '</div>' +
        '</div>' +
        '<div class="orders-filter-menu-wrap">' +
          '<button class="orders-filter-btn" id="orders-filter-btn" onclick="window._toggleOrdersFilterPopover(event)" aria-label="Filter">' +
            '<i class="ph ph-funnel-simple"></i>' +
          '</button>' +
          '<div class="orders-filter-popover" id="orders-filter-popover" onclick="event.stopPropagation()">' +
            '<label class="orders-filter-popover-label">Status</label>' +
            '<select class="filter-select" id="order-status-filter" onchange="window._filterOrders()">' +
              '<option value="">Any status</option>' +
              ORDER_STATUSES.map(function (s) {
                return '<option value="' + s + '">' + s.charAt(0).toUpperCase() + s.slice(1) + '</option>';
              }).join('') +
            '</select>' +
            '<label class="orders-filter-popover-label">Payment</label>' +
            '<select class="filter-select" id="order-payment-filter" onchange="window._filterOrders()">' +
              '<option value="">Any payment</option>' +
              '<option value="paid">Paid</option>' +
              '<option value="unpaid">Unpaid</option>' +
              '<option value="cancelled">Cancelled</option>' +
              '<option value="failed">Failed</option>' +
              '<option value="refund_pending">Refund in progress</option>' +
              '<option value="refunded">Refunded</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="orders-tabs" id="orders-tabs"></div>';

    renderOrderTabs();
    renderOrdersTable(orders, isLoading);
  }

  var ORDER_TAB_LABELS = {
    all: 'All', draft: 'Draft', unfulfilled: 'Unfulfilled', unpaid: 'Unpaid', open: 'Open',
    abandoned: 'Abandoned', returns: 'Returns', archived: 'Archived'
  };

  function renderOrderTabs() {
    var tabsEl = safeEl('orders-tabs');
    if (!tabsEl) return;
    var active = window._orderTab || 'all';
    tabsEl.innerHTML = Object.keys(ORDER_TAB_LABELS).map(function (t) {
      return '<button class="orders-tab' + (active === t ? ' active' : '') + '" onclick="window._setOrderTab(\'' + t + '\')">' +
        ORDER_TAB_LABELS[t] +
      '</button>';
    }).join('');
  }

  window._setOrderTab = function (tab) {
    window._orderTab = tab;
    renderOrderTabs();
    if (window._ordersData) renderOrdersTable(window._ordersData);
  };

  window._toggleOrdersActionsMenu = function (e) {
    if (e) e.stopPropagation();
    var pop = safeEl('orders-actions-popover');
    if (!pop) return;
    var isOpen = pop.classList.contains('open');
    closeAllOrderPopovers();
    if (!isOpen) pop.classList.add('open');
  };

  window._toggleOrdersPrintMenu = function (e) {
    if (e) e.stopPropagation();
    var pop = safeEl('orders-print-popover');
    if (!pop) return;
    var isOpen = pop.classList.contains('open');
    closeAllOrderPopovers();
    if (!isOpen) pop.classList.add('open');
  };

  window._toggleOrdersFilterPopover = function (e) {
    if (e) e.stopPropagation();
    var pop = safeEl('orders-filter-popover');
    if (!pop) return;
    var isOpen = pop.classList.contains('open');
    closeAllOrderPopovers();
    if (!isOpen) pop.classList.add('open');
  };

  function closeAllOrderPopovers() {
    document.querySelectorAll('.orders-actions-popover.open, .orders-filter-popover.open').forEach(function (p) {
      p.classList.remove('open');
    });
  }
  document.addEventListener('click', closeAllOrderPopovers);

  // ─── RENDER TABLE ────────────────────────────────────────────

  function renderOrdersTable(orders, isLoading) {
    var statusFilterEl  = safeEl('order-status-filter');
    var paymentFilterEl = safeEl('order-payment-filter');
    var searchEl        = safeEl('order-search');

    var statusFilter  = statusFilterEl  ? statusFilterEl.value  : '';
    var paymentFilter = paymentFilterEl ? paymentFilterEl.value : '';
    var search        = searchEl ? (searchEl.value || '').toLowerCase().replace(/^#/, '') : '';

    var tab = window._orderTab || 'all';

    var filtered = orders.filter(function (o) {
      if (statusFilter && (o.status || 'pending') !== statusFilter) return false;
      if (paymentFilter && (o.paymentStatus || 'unpaid') !== paymentFilter) return false;
      // Tabs are a second, independent filter dimension on top of the
      // status/payment dropdowns above — both apply together. "All"
      // still means literally everything, archived orders included —
      // every other tab hides archived orders, same as Shopify.
      if (tab !== 'all' && tab !== 'archived' && o.archived) return false;
      if (tab === 'draft' && o.status !== 'draft') return false;
      if (tab === 'unfulfilled' && computeFulfillmentStatus(o) === 'fulfilled') return false;
      if (tab === 'unpaid' && (o.paymentStatus || 'unpaid') !== 'unpaid') return false;
      if (tab === 'open' && o.status === 'cancelled') return false;
      if (tab === 'abandoned' && !isAbandoned(o)) return false;
      if (tab === 'returns' && !o.returnRequested) return false;
      if (tab === 'archived' && !o.archived) return false;
      if (search) {
        var hay = (
          o.id +
          (o.customerEmail  || '') +
          (o.customerName   || '') +
          (o.orderNumber    || '')
        ).toLowerCase();
        if (hay.indexOf(search) === -1) return false;
      }
      return true;
    });

    window._ordersVisible = filtered;

    var wrap = safeEl('orders-table-wrap');
    if (!wrap) return;

    if (isLoading) {
      wrap.innerHTML = '<div class="empty-state"><div class="empty-state-text">Loading orders...</div></div>';
      return;
    }

    if (filtered.length === 0) {
      wrap.innerHTML = renderEmptyState();
      return;
    }

    var allSelected = filtered.length > 0 && filtered.every(function (o) { return window._selectedOrders[o.id]; });

    // Orders are already newest-first (Firestore query is orderBy
    // createdAt desc), so a plain "did the day change since the last
    // row" check is enough to group them under a date heading, same
    // as Shopify — no separate sort/grouping pass needed.
    var lastDateKey = undefined;

    wrap.innerHTML =
      (window._bulkMode
        ? '<label class="orders-select-all"><input type="checkbox" onchange="window._toggleAllOrders(this.checked)"' + (allSelected ? ' checked' : '') + '> Select all</label>'
        : '') +
      '<div class="orders-list">' +
        filtered.map(function (o) {
          var createdDate = o.createdAt ? (o.createdAt.toDate ? o.createdAt.toDate() : new Date(o.createdAt)) : null;
          var dateKey = createdDate ? createdDate.toDateString() : null;
          var dateGroupHtml = '';
          if (dateKey !== lastDateKey) {
            lastDateKey = dateKey;
            var dateLabel = createdDate
              ? createdDate.toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })
              : 'No date';
            dateGroupHtml = '<div class="orders-date-group">' + esc(dateLabel) + '</div>';
          }

          return dateGroupHtml + renderOrderRowHTML(o);
        }).join('') +
      '</div>';
  }

  // The exact order row (badges included) — pulled out so admin search
  // can show a matched order looking identical to how it looks in the
  // Orders list itself, instead of its own simplified version.
  function renderOrderRowHTML(o) {
    var abandoned = isAbandoned(o);
    var isSelected = !!window._selectedOrders[o.id];
    var rowClick = window._bulkMode
      ? 'window._toggleOrderSelection(\'' + esc(o.id) + '\',' + !isSelected + ')'
      : 'window._openOrderDetail(\'' + esc(o.id) + '\')';
    return '<div class="order-row' + (isSelected ? ' selected' : '') + '" onclick="' + rowClick + '">' +
      (window._bulkMode
        ? '<input type="checkbox" class="order-row-checkbox" onclick="event.stopPropagation()"' + (isSelected ? ' checked' : '') +
          ' onchange="window._toggleOrderSelection(\'' + esc(o.id) + '\',this.checked)">'
        : '') +
      '<div class="order-row-main">' +
        '<div class="order-row-top">' +
          '<span class="order-row-number">#' + esc(o.orderNumber || o.id) + '</span>' +
          '<span class="order-row-total">' + fmt(o.total || o.subtotal || 0) + '</span>' +
        '</div>' +
        '<div class="order-row-meta">' +
          esc(o.customerName || 'Guest') + ' · ' +
          esc(String(o.itemCount || 0)) + ' item' + (o.itemCount === 1 ? '' : 's') + ' · ' +
          fmtTime(o.createdAt) +
        '</div>' +
        '<div class="order-row-badges">' +
          (abandoned ? '<span class="badge badge-warning">Abandoned</span>' : '') +
          statusBadge(computeFulfillmentStatus(o)) +
          statusBadge(o.paymentStatus || 'unpaid') +
        '</div>' +
      '</div>' +
      // Archive/delete icon buttons used to render here, per row.
      // Removed from view per request — window._toggleOrderArchived
      // and window._deleteOrder (plus their permission checks and
      // Firestore logic, below) are untouched; these actions just
      // aren't rendered beside each order right now. They'll get a
      // new home (bulk bar / order detail / elsewhere) later.
    '</div>';
  }
  window._renderOrderRowHTML = renderOrderRowHTML;

  window._filterOrders = function () {
    if (window._ordersData) renderOrdersTable(window._ordersData);
  };

  // ─── EMPTY STATE ─────────────────────────────────────────────

  function renderEmptyState() {
    return '<div class="orders-empty-state">' +
      '<i class="ph ph-magnifying-glass orders-empty-icon"></i>' +
      '<div class="orders-empty-title">No orders found</div>' +
    '</div>';
  }

  window._clearOrderFilters = function () {
    var s = safeEl('order-status-filter');
    var p = safeEl('order-payment-filter');
    var q = safeEl('order-search');
    if (s) s.value = ''; if (p) p.value = ''; if (q) q.value = '';
    window._filterOrders();
  };

  // ─── NEW ORDER FORM ──────────────────────────────────────────

  window._openNewOrderForm = function (draftId, draftData) {
    if (!window._guard('orders', 'create')) return;

    productsRef.get().then(function (snap) {
      var products = snap.docs.map(function (d) {
        return Object.assign({ id: d.id }, d.data());
      });
      renderNewOrderForm(products, draftId || null, draftData || null);
    }).catch(function (e) {
      showToast('Could not load products: ' + e.message, 'error');
    });
  };

  function renderNewOrderForm(products, draftId, draftData) {
    var mc = safeEl('main-content');
    if (!mc) return;

    var d = draftData || {};
    window._newOrderItems = d.items ? d.items.slice() : [];

    mc.innerHTML =
      '<button class="back-link" onclick="window._renderOrdersTab()">' +
        '<i class="ph-light ph-arrow-left"></i> Orders' +
      '</button>' +
      '<div class="section-header" style="margin-bottom:16px;">' +
        '<div class="section-title">' + (draftId ? 'Edit Draft' : 'New Order') + '</div>' +
        '<div class="section-actions">' +
          '<button class="btn btn-sm btn-ghost" onclick="window._saveOrderDraft(\'' + esc(draftId || '') + '\')">' +
            '<i class="ph-light ph-floppy-disk"></i> Save Draft' +
          '</button>' +
          '<button class="btn btn-sm btn-primary" onclick="window._submitNewOrder(\'' + esc(draftId || '') + '\')">' +
            '<i class="ph-light ph-check"></i> Place Order' +
          '</button>' +
        '</div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:10px;">' +
        '<div class="card-header"><span class="card-title">Customer</span></div>' +
        '<div class="form-group">' +
          '<label>Full Name</label>' +
          '<input id="no-customer-name" placeholder="e.g. Lerato Dlamini" value="' + esc(d.customerName || '') + '">' +
        '</div>' +
        '<div class="form-row">' +
          '<div class="form-group" style="padding:0;">' +
            '<label>Email</label>' +
            '<input id="no-customer-email" type="email" placeholder="email@example.com" value="' + esc(d.customerEmail || '') + '">' +
          '</div>' +
          '<div class="form-group" style="padding:0;">' +
            '<label>Phone</label>' +
            '<input id="no-customer-phone" type="tel" placeholder="+27 ..." value="' + esc(d.customerPhone || '') + '">' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:10px;">' +
        '<div class="card-header"><span class="card-title">Products</span></div>' +
        '<div style="padding:12px 16px;">' +
          '<select id="no-product-picker" class="filter-select" style="width:100%;margin-bottom:10px;" onchange="window._noPickProduct(this)">' +
            '<option value="">Select a product to add...</option>' +
            products.map(function (p) {
              var price = p.price || (p.variants && p.variants[0] && p.variants[0].price) || 0;
              return '<option value="' + esc(p.id) + '"' +
                ' data-name="'     + esc(p.name     || '') + '"' +
                ' data-price="'    + price                 + '"' +
                ' data-brand="'    + esc(p.brand    || '') + '"' +
                ' data-vendor-id="' + esc(p.vendorId || '') + '">' +
                esc(p.name || 'Unnamed') + ', ' + fmt(price) +
              '</option>';
            }).join('') +
          '</select>' +
          '<div id="no-items-list"></div>' +
        '</div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:10px;">' +
        '<div class="card-header"><span class="card-title">Shipping Address</span></div>' +
        '<div class="form-group">' +
          '<label>Street Address</label>' +
          '<input id="no-address" placeholder="123 Example Street" value="' + esc(d.shippingAddress || '') + '">' +
        '</div>' +
        '<div class="form-group">' +
          '<label>Suburb / local area</label>' +
          '<input id="no-suburb" placeholder="e.g. Hatfield" value="' + esc(d.suburb || '') + '">' +
        '</div>' +
        '<div class="form-row">' +
          '<div class="form-group" style="padding:0;">' +
            '<label>City</label>' +
            '<input id="no-city" placeholder="Johannesburg" value="' + esc(d.city || '') + '">' +
          '</div>' +
          '<div class="form-group" style="padding:0;">' +
            '<label>Province</label>' +
            '<input id="no-province" placeholder="Gauteng" value="' + esc(d.province || '') + '">' +
          '</div>' +
        '</div>' +
        '<div class="form-row">' +
          '<div class="form-group" style="padding:0;">' +
            '<label>Postal Code</label>' +
            '<input id="no-postal" placeholder="2000" value="' + esc(d.postalCode || '') + '">' +
          '</div>' +
          '<div class="form-group" style="padding:0;">' +
            '<label>Country</label>' +
            '<input id="no-country" placeholder="South Africa" value="' + esc(d.country || 'South Africa') + '">' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:10px;">' +
        '<div class="card-header"><span class="card-title">Payment</span></div>' +
        '<div class="form-row">' +
          '<div class="form-group" style="padding:0 16px;">' +
            '<label>Payment Status</label>' +
            '<select id="no-payment-status">' +
              '<option value="unpaid"'   + ((!d.paymentStatus || d.paymentStatus === 'unpaid')   ? ' selected' : '') + '>Unpaid</option>' +
              '<option value="paid"'     + (d.paymentStatus === 'paid'     ? ' selected' : '') + '>Paid</option>' +
              '<option value="refunded"' + (d.paymentStatus === 'refunded' ? ' selected' : '') + '>Refunded</option>' +
            '</select>' +
          '</div>' +
          '<div class="form-group" style="padding:0 16px;">' +
            '<label>Payment Method</label>' +
            '<select id="no-payment-method">' +
              '<option value="eft"'   + ((!d.paymentMethod || d.paymentMethod === 'eft')   ? ' selected' : '') + '>EFT / Bank Transfer</option>' +
              '<option value="card"'  + (d.paymentMethod === 'card'  ? ' selected' : '') + '>Card</option>' +
              '<option value="cash"'  + (d.paymentMethod === 'cash'  ? ' selected' : '') + '>Cash</option>' +
              '<option value="yoco"'  + (d.paymentMethod === 'yoco'  ? ' selected' : '') + '>Yoco</option>' +
              '<option value="other"' + (d.paymentMethod === 'other' ? ' selected' : '') + '>Other</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="form-row" style="margin-top:0;">' +
          '<div class="form-group" style="padding:0 16px;">' +
            '<label>Shipping Fee (R)</label>' +
            '<input id="no-shipping" type="number" min="0" placeholder="0.00"' +
              ' value="' + esc(String(d.shippingFee || '0')) + '"' +
              ' oninput="window._noRecalcTotal()">' +
          '</div>' +
          '<div class="form-group" style="padding:0 16px;">' +
            '<label>Discount (R)</label>' +
            '<input id="no-discount" type="number" min="0" placeholder="0.00"' +
              ' value="' + esc(String(d.discount || '0')) + '"' +
              ' oninput="window._noRecalcTotal()">' +
          '</div>' +
        '</div>' +
        '<div id="no-totals" style="margin:4px 16px 14px;background:var(--surface2);border:0.5px solid var(--border);border-radius:var(--r-sm);overflow:hidden;"></div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:80px;">' +
        '<div class="card-header"><span class="card-title">Internal Notes</span></div>' +
        '<div class="form-group">' +
          '<label>Notes</label>' +
          '<textarea id="no-notes" placeholder="Internal notes, not visible to the customer...">' +
            esc(d.internalNotes || '') +
          '</textarea>' +
        '</div>' +
      '</div>' +

      '<div class="no-action-bar">' +
        '<button class="btn btn-ghost" onclick="window._renderOrdersTab()">' +
          '<i class="ph-light ph-x"></i> Cancel' +
        '</button>' +
        '<button class="btn btn-ghost" onclick="window._saveOrderDraft(\'' + esc(draftId || '') + '\')">' +
          '<i class="ph-light ph-floppy-disk"></i> Save Draft' +
        '</button>' +
        '<button class="btn btn-primary" onclick="window._submitNewOrder(\'' + esc(draftId || '') + '\')">' +
          '<i class="ph-light ph-check"></i> Place Order' +
        '</button>' +
      '</div>';

    renderOrderItems();
    window._noRecalcTotal();
  }

  // ─── PRODUCT PICKER ──────────────────────────────────────────

  window._noPickProduct = function (select) {
    var opt = select.options[select.selectedIndex];
    if (!opt || !opt.value) return;

    var id       = opt.value;
    var name     = opt.getAttribute('data-name')      || '';
    var price    = parseFloat(opt.getAttribute('data-price'))  || 0;
    var brand    = opt.getAttribute('data-brand')     || '';
    var vendorId = opt.getAttribute('data-vendor-id') || '';

    var existing = (window._newOrderItems || []).filter(function (i) { return i.productId === id; })[0];
    if (existing) {
      existing.qty++;
    } else {
      window._newOrderItems.push({
        productId: id, name: name, price: price, brand: brand, vendorId: vendorId, qty: 1
      });
    }

    select.value = '';
    renderOrderItems();
    window._noRecalcTotal();
  };

  function renderOrderItems() {
    var listEl = safeEl('no-items-list');
    if (!listEl) return;

    var items = window._newOrderItems || [];
    if (items.length === 0) {
      listEl.innerHTML =
        '<div style="text-align:center;padding:20px 0;color:var(--muted2);font-size:12px;">No products added yet</div>';
      return;
    }

    listEl.innerHTML = items.map(function (item, idx) {
      return '<div class="no-item-row">' +
        '<div style="flex:1;min-width:0;">' +
          '<div style="font-size:13px;font-weight:400;">' + esc(item.name) + '</div>' +
          '<div style="font-size:11px;color:var(--muted);margin-top:2px;">' +
            fmt(item.price) + ' each' +
            (item.brand ? ' · ' + esc(item.brand) : '') +
          '</div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">' +
          '<button class="no-qty-btn" onclick="window._noChangeQty(' + idx + ',-1)"><i class="ph-light ph-minus"></i></button>' +
          '<span style="font-size:13px;font-weight:500;min-width:18px;text-align:center;">' + item.qty + '</span>' +
          '<button class="no-qty-btn" onclick="window._noChangeQty(' + idx + ',1)"><i class="ph-light ph-plus"></i></button>' +
          '<span style="font-size:13px;font-weight:500;min-width:52px;text-align:right;">' + fmt(item.price * item.qty) + '</span>' +
          '<button class="no-qty-btn no-qty-remove" onclick="window._noRemoveItem(' + idx + ')"><i class="ph-light ph-x"></i></button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  window._noChangeQty = function (idx, delta) {
    var items = window._newOrderItems || [];
    if (!items[idx]) return;
    items[idx].qty = Math.max(1, items[idx].qty + delta);
    renderOrderItems();
    window._noRecalcTotal();
  };

  window._noRemoveItem = function (idx) {
    (window._newOrderItems || []).splice(idx, 1);
    renderOrderItems();
    window._noRecalcTotal();
  };

  // ─── TOTALS ──────────────────────────────────────────────────

  window._noRecalcTotal = function () {
    var totalsEl = safeEl('no-totals');
    if (!totalsEl) return;

    var items    = window._newOrderItems || [];
    var subtotal = items.reduce(function (s, i) { return s + (i.price * i.qty); }, 0);
    var shipping = parseFloat((safeEl('no-shipping') || {}).value) || 0;
    var discount = parseFloat((safeEl('no-discount') || {}).value) || 0;
    var total    = Math.max(0, subtotal + shipping - discount);

    totalsEl.innerHTML =
      '<div class="info-row"><span class="label">Subtotal</span><span>' + fmt(subtotal) + '</span></div>' +
      '<div class="info-row"><span class="label">Shipping</span><span>' + fmt(shipping) + '</span></div>' +
      (discount > 0
        ? '<div class="info-row"><span class="label">Discount</span><span style="color:var(--success);">- ' + fmt(discount) + '</span></div>'
        : '') +
      '<div class="info-row" style="border-top:0.5px solid var(--border);">' +
        '<span class="label" style="color:var(--text);font-weight:600;">Total</span>' +
        '<span style="font-size:15px;font-weight:600;">' + fmt(total) + '</span>' +
      '</div>';
  };

  // ─── BUILD PAYLOAD ───────────────────────────────────────────

  function buildOrderPayload(status) {
    var items    = window._newOrderItems || [];
    var subtotal = items.reduce(function (s, i) { return s + (i.price * i.qty); }, 0);
    var shipping = parseFloat((safeEl('no-shipping') || {}).value) || 0;
    var discount = parseFloat((safeEl('no-discount') || {}).value) || 0;
    var total    = Math.max(0, subtotal + shipping - discount);

    var vendorIds = [];
    items.forEach(function (item) {
      if (item.vendorId && vendorIds.indexOf(item.vendorId) === -1) {
        vendorIds.push(item.vendorId);
      }
    });

    return {
      customerName:      (safeEl('no-customer-name')  || {}).value || '',
      customerEmail:     (safeEl('no-customer-email') || {}).value || '',
      customerPhone:     (safeEl('no-customer-phone') || {}).value || '',
      shippingAddress:   (safeEl('no-address')        || {}).value || '',
      suburb:            (safeEl('no-suburb')          || {}).value || '',
      city:              (safeEl('no-city')            || {}).value || '',
      province:          (safeEl('no-province')        || {}).value || '',
      postalCode:        (safeEl('no-postal')          || {}).value || '',
      country:           (safeEl('no-country')         || {}).value || 'South Africa',
      paymentStatus:     (safeEl('no-payment-status')  || {}).value || 'unpaid',
      paymentMethod:     (safeEl('no-payment-method')  || {}).value || 'eft',
      shippingFee:       shipping,
      discount:          discount,
      subtotal:          subtotal,
      total:             total,
      itemCount:         items.reduce(function (s, i) { return s + i.qty; }, 0),
      items:             items,
      vendorIds:         vendorIds,
      internalNotes:     (safeEl('no-notes') || {}).value || '',
      status:            status || 'pending',
      payoutStatus:      'pending',
      source:            'manual',
      createdBy:         (window._currentUser && window._currentUser.uid) || null
    };
  }

  // ─── SAVE DRAFT ──────────────────────────────────────────────

  window._saveOrderDraft = function (existingDraftId) {
    if (!window._guard('orders', 'create')) return;
    var payload = buildOrderPayload('draft');
    payload.updatedAt = firebase.firestore.FieldValue.serverTimestamp();

    var promise = existingDraftId
      ? draftsRef.doc(existingDraftId).set(payload)
      : draftsRef.add(payload);

    promise.then(function () {
      showToast('Draft saved');
      window._renderOrdersTab();
    }).catch(function (e) {
      console.error('[SAVE_DRAFT]', e);
      showToast('Error saving draft: ' + e.message, 'error');
    });
  };

  // ─── SUBMIT ORDER ────────────────────────────────────────────

  window._submitNewOrder = function (draftId) {
    if (!window._guard('orders', 'create')) return;

    var name = (safeEl('no-customer-name') || {}).value || '';
    if (!name.trim()) { showToast('Please enter a customer name', 'error'); return; }
    if (!window._newOrderItems || window._newOrderItems.length === 0) {
      showToast('Please add at least one product', 'error'); return;
    }

    var payload = buildOrderPayload('pending');
    payload.createdAt   = firebase.firestore.FieldValue.serverTimestamp();
    payload.orderNumber = 'ORD-' + Date.now();

    ordersRef.add(payload).then(function (ref) {
      if (draftId) draftsRef.doc(draftId).delete().catch(function () {});
      showToast('Order #' + payload.orderNumber + ' created');
      window._renderOrdersTab();
    }).catch(function (e) {
      console.error('[SUBMIT_ORDER]', e);
      showToast('Error: ' + e.message, 'error');
    });
  };

  // ─── ORDER DETAIL PANEL ──────────────────────────────────────

  window._openOrderDetail = function (orderId) {
    if (!orderId || typeof orderId !== 'string') return;
    if (!window._can('orders', 'read')) return;

    var o = (window._ordersData || []).filter(function (x) { return x.id === orderId; })[0];

    var panelHTML =
      '<div class="order-detail-fullscreen">' +
        '<div class="order-detail-fullscreen-header">' +
          '<button class="order-detail-back-btn" onclick="window._closePanel()" aria-label="Back to orders"><i class="ph-light ph-arrow-left"></i></button>' +
          '<span id="order-detail-heading">#' + esc((o && o.orderNumber) || orderId) + '</span>' +
          '<div class="order-detail-header-actions">' +
            '<button class="order-detail-back-btn" onclick="window._printPackingSlip(\'' + esc(orderId) + '\')" aria-label="Print packing slip" title="Print packing slip"><i class="ph-light ph-printer"></i></button>' +
            renderOrderDetailMenu(o, orderId) +
          '</div>' +
        '</div>' +
        '<div class="order-detail-fullscreen-body" id="order-detail-body">' +
          (o
            ? renderOrderDetailContent(o, orderId)
            : '<div id="order-detail-loading" style="color:var(--muted);font-size:13px;padding:var(--space-4) 0;">Loading...</div>') +
        '</div>' +
      '</div>';

    mountPanel(panelHTML);

    if (o) {
      loadOrderItemImages(o);
    } else {
      ordersRef.doc(orderId).get().then(function (doc) {
        if (!doc.exists) return;
        var data  = Object.assign({ id: doc.id }, doc.data());
        var headingEl = safeEl('order-detail-heading');
        // A fresh order the admin's cached list doesn't have yet (exactly
        // what happens right after a customer checks out) used to leave
        // this showing the raw Firestore doc ID forever — this fetch is
        // what finally has the real orderNumber, so update it here too,
        // not just the body below it.
        if (headingEl) headingEl.textContent = '#' + (data.orderNumber || orderId);
        var bodyEl = safeEl('order-detail-body');
        if (bodyEl) bodyEl.innerHTML = renderOrderDetailContent(data, orderId);
        loadOrderItemImages(data);
      }).catch(function (e) { console.error('[ORDER_DETAIL_FETCH]', e); });
    }
  };

  // The order-detail page's own order-level actions menu (Copy #,
  // WhatsApp, Archive, Refund, Delete) — distinct from both the Orders
  // list page's own ⋯ menu (select/bulk actions) and the bottom nav's
  // "More". Reuses the same popover/menu-item CSS as that list-page
  // menu (just a different element id), so it already closes on outside
  // click via the shared closeAllOrderPopovers() below.
  function renderOrderDetailMenu(o, orderId) {
    var canUpdate = window._can('orders', 'update');
    var canRefund = window._can('orders', 'approve');
    var canDelete = window._can('orders', 'delete');
    var archived  = !!(o && o.archived);
    return (
      '<div class="orders-actions-menu-wrap">' +
        '<button class="order-detail-back-btn" onclick="window._toggleOrderDetailMenu(event)" aria-label="Order actions">' +
          '<i class="ph ph-dots-three"></i>' +
        '</button>' +
        '<div class="orders-actions-popover" id="order-detail-actions-popover" onclick="event.stopPropagation()">' +
          '<button class="orders-actions-item" onclick="window._toggleOrderDetailMenu();window._copyOrderId(\'' + esc((o && o.orderNumber) || orderId) + '\')">' +
            '<i class="ph-light ph-copy"></i> Copy #' +
          '</button>' +
          (o && o.customerPhone
            ? '<button class="orders-actions-item" onclick="window._toggleOrderDetailMenu();window._whatsappCustomer(\'' + esc(o.customerPhone) + '\')">' +
                '<i class="ph-light ph-whatsapp-logo"></i> WhatsApp customer' +
              '</button>'
            : '') +
          (canUpdate
            ? '<button class="orders-actions-item" onclick="window._toggleOrderDetailMenu();window._toggleOrderArchived(\'' + esc(orderId) + '\',' + archived + ')">' +
                '<i class="ph-light ph-' + (archived ? 'tray-arrow-up' : 'archive') + '"></i> ' + (archived ? 'Unarchive' : 'Archive') +
              '</button>'
            : '') +
          // Two honest steps: Start refund (customer told it's in
          // progress), then Confirm refund completed once the money has
          // actually been refunded in PayFast.
          (canRefund && o && o.paymentStatus === 'paid'
            ? '<button class="orders-actions-item" onclick="window._toggleOrderDetailMenu();window._startRefund(\'' + esc(orderId) + '\')">' +
                '<i class="ph-light ph-arrow-counter-clockwise"></i> Start refund' +
              '</button>'
            : '') +
          (canRefund && o && o.paymentStatus === 'refund_pending'
            ? '<button class="orders-actions-item" onclick="window._toggleOrderDetailMenu();window._confirmRefund(\'' + esc(orderId) + '\')">' +
                '<i class="ph-light ph-check-circle"></i> Confirm refund completed' +
              '</button>'
            : '') +
          (canDelete
            ? '<div class="orders-actions-divider"></div>' +
              '<button class="orders-actions-item orders-actions-item-danger" onclick="window._toggleOrderDetailMenu();window._deleteOrder(\'' + esc(orderId) + '\')">' +
                '<i class="ph-light ph-trash"></i> Delete order' +
              '</button>'
            : '') +
        '</div>' +
      '</div>'
    );
  }

  window._toggleOrderDetailMenu = function (e) {
    if (e) e.stopPropagation();
    var pop = safeEl('order-detail-actions-popover');
    if (!pop) return;
    var isOpen = pop.classList.contains('open');
    closeAllOrderPopovers();
    if (!isOpen) pop.classList.add('open');
  };

  function renderOrderDetailContent(o, orderId) {
    var canUpdate  = window._can('orders', 'update');
    var canRefund  = window._can('orders', 'approve');
    var abandoned  = isAbandoned(o);
    var html       = '';

    if (abandoned) {
      html +=
        '<div class="orders-abandoned-banner" style="margin-bottom:14px;cursor:default;">' +
          '<i class="ph-light ph-warning-circle" style="font-size:15px;flex-shrink:0;"></i>' +
          '<span>This order was abandoned. Payment was never confirmed.</span>' +
        '</div>';
    }
    if (o.archived) {
      html +=
        '<div class="order-detail-archived-banner" style="margin-bottom:14px;">' +
          '<i class="ph-light ph-archive" style="font-size:15px;flex-shrink:0;"></i>' +
          '<span>This order is archived.</span>' +
        '</div>';
    }

    // ── Status ──────────────────────────────────────────────────
    html +=
      '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:' + (canUpdate ? '10px' : '18px') + ';">' +
        statusBadge(o.status) +
        statusBadge(o.paymentStatus || 'unpaid') +
        statusBadge(computeFulfillmentStatus(o)) +
      '</div>';

    if (canUpdate) {
      html +=
        '<div style="margin-bottom:18px;">' +
          '<label class="card-title" style="display:block;margin-bottom:6px;">Update status</label>' +
          '<select class="filter-select order-status-select" style="width:100%;" onchange="window._updateOrderStatus(\'' + esc(orderId) + '\',this.value)">' +
            ORDER_STATUSES.map(function (s) {
              return '<option value="' + s + '"' + (o.status === s ? ' selected' : '') + '>' + s.charAt(0).toUpperCase() + s.slice(1) + '</option>';
            }).join('') +
          '</select>' +
        '</div>';
    }

    // ── Customer ────────────────────────────────────────────────
    html +=
      '<div class="card-title" style="margin-bottom:7px;">Customer</div>' +
      '<div class="info-panel" style="margin-bottom:8px;">' +
        '<div class="info-row"><span class="label">Name</span><span>'  + esc(o.customerName  || '-') + '</span></div>' +
        '<div class="info-row"><span class="label">Email</span><span>' + esc(o.customerEmail || '-') + '</span></div>' +
        '<div class="info-row"><span class="label">Phone</span><span>' + esc(o.customerPhone || '-') + '</span></div>' +
      '</div>';
    if (o.customerPhone) {
      html +=
        '<button class="btn btn-sm btn-ghost" style="margin-bottom:18px;" onclick="window._whatsappCustomer(\'' + esc(o.customerPhone) + '\')">' +
          '<i class="ph-light ph-whatsapp-logo"></i> WhatsApp customer' +
        '</button>';
    } else {
      html += '<div style="margin-bottom:10px;"></div>';
    }

    // ── Items / fulfillment, grouped per vendor ───────────────────
    // An order can hold items from several brands, each shipping from
    // its own warehouse — so "fulfillment" isn't one action, it's one
    // per vendor. Everyone sees every vendor's items/items-level
    // status here (full order visibility); only the vendor that owns a
    // given group — or staff — can actually add tracking to it.
    if (o.items && o.items.length > 0) {
      html += '<div class="card-title" style="margin-bottom:7px;">Items</div>';
      html += groupOrderItemsByVendor(o.items).map(function (group) {
        var tracking = groupTracking(o, group);
        var collection = groupCollection(o, group);
        var shipped = collection ? !!collection.readyAt : !!(tracking && (tracking.bobgoShipmentId ? ['collected','in-transit','out-for-delivery','ready-for-pickup','delivered','finalised'].indexOf(String(tracking.bobgoStatus || '').toLowerCase()) !== -1 : tracking.trackingNumber));
        var pkgKey = (group.vendorId || '') + (group.preorder ? '__preorder' : '');
        var canEditGroup = canUpdate ||
          (group.vendorId && window._can('orders', 'update_own_tracking', { vendorId: group.vendorId }));
        var badge = collection
          ? '<span style="text-transform:none;" class="badge badge-' + (collection.collectedAt ? 'delivered' : collection.readyAt ? 'fulfilled' : 'unfulfilled') + '">' + (collection.collectedAt ? 'Collected' : collection.readyAt ? 'Ready for collection' : 'To collect') + '</span>'
          : (tracking && tracking.bobgoShipmentId && !shipped ? statusBadge('packed') : statusBadge(shipped ? 'fulfilled' : 'unfulfilled'));

        return (
          '<div class="order-vendor-group">' +
            '<div class="order-vendor-group-header">' +
              '<span class="order-vendor-group-brand">' + esc(group.brand) + (group.preorder ? ' · Pre-order' + (group.shipBy ? ', est. dispatch ' + esc(group.shipBy) : '') : '') + '</span>' +
              badge +
            '</div>' +
            '<div class="info-panel order-items-panel" style="margin-bottom:' + (canEditGroup ? '8px' : '14px') + ';">' +
              group.items.map(function (entry) {
                var item = entry.item, idx = entry.idx;
                return (
                  '<div class="order-item-row">' +
                    '<div class="order-item-img" data-item-index="' + idx + '"><i class="ph-light ph-image"></i></div>' +
                    '<div class="order-item-info">' +
                      '<div class="order-item-name">' + esc(item.name) + '</div>' +
                      (item.color || item.size
                        ? '<div class="order-item-variant">' + esc([item.color, item.size].filter(Boolean).join(' · ')) + '</div>'
                        : '') +
                      '<div class="order-item-sku" data-item-index="' + idx + '"></div>' +
                    '</div>' +
                    '<div class="order-item-price">' +
                      fmt(item.price || 0) +
                      '<span class="order-item-qty">× ' + (item.qty || 1) + '</span>' +
                    '</div>' +
                  '</div>'
                );
              }).join('') +
            '</div>' +
            (collection
              ? collectionPanelHtml(o, orderId, group, collection, canEditGroup)
              : canEditGroup
              ? (group.vendorId
                ? (tracking && tracking.bobgoBooking && ['booking','unknown'].indexOf(tracking.bobgoBooking.status) !== -1
                  ? '<div class="order-vendor-group-readonly" style="margin-bottom:18px;">Bob Go booking ' + esc(tracking.bobgoBooking.status) + '. ' + esc(tracking.bobgoBooking.message || 'Do not submit another booking until this one has been checked.') + '</div>'
                  : tracking && tracking.bobgoShipmentId
                  ? '<div class="order-vendor-group-readonly" style="margin-bottom:18px;">' +
                      '<div style="font-weight:600;">Bob Go · ' + esc(tracking.trackingNumber || 'Booking created') + '</div>' +
                      '<div style="font-size:12px;color:var(--muted);margin-top:4px;">' + esc(tracking.bobgoStatusFriendly || tracking.bobgoSubmissionStatus || 'Booking pending') +
                      (tracking.bobgoProviderTrackingReference ? ' · Courier waybill ' + esc(tracking.bobgoProviderTrackingReference) : '') + '</div>' +
                      (tracking.bobgoFailedReason ? '<div style="font-size:12px;color:var(--danger,#b42318);margin-top:5px;">' + esc(tracking.bobgoFailedReason) + '</div>' : '') +
                      (tracking.bobgoSubmissionStatus === 'success' ? '<button class="btn btn-sm btn-ghost" style="margin-top:8px;" onclick="window._getBobGoWaybill(\'' + esc(orderId) + '\',\'' + esc(group.vendorId) + '\',' + (group.preorder ? 'true' : 'false') + ')">Print waybill</button>' : '') +
                    '</div>'
                  : '<div style="margin-bottom:18px;">' +
                      '<label class="card-title" style="display:block;margin-bottom:6px;">Packed parcel measurements</label>' +
                      '<div style="font-size:12px;color:var(--muted);margin-bottom:7px;">Enter the final packed box size and total weight. JANEDORE will book the courier and provide the waybill.</div>' +
                      '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:7px;">' +
                        ['Length cm','Width cm','Height cm','Weight kg'].map(function(label,i){return '<label style="font-size:10px;color:var(--muted);">'+label+'<input class="bobgo-parcel-input" data-vendor="'+esc(pkgKey)+'" data-dim="'+['lengthCm','widthCm','heightCm','weightKg'][i]+'" type="number" min="0.1" step="0.1" inputmode="decimal" placeholder="'+['30','20','10','1'][i]+'" style="width:100%;margin-top:3px;"></label>';}).join('') +
                      '</div>' +
                      '<button class="btn btn-sm btn-primary" style="width:100%;" onclick="window._bookBobGoShipment(\'' + esc(orderId) + '\',\'' + esc(group.vendorId) + '\',' + (group.preorder ? 'true' : 'false') + ')" >Ready for courier collection</button>' +
                    '</div>')
                : '<div style="margin-bottom:18px;">' +
                    '<label class="card-title" style="display:block;margin-bottom:6px;">' + (shipped ? 'Tracking' : 'Add tracking') + '</label>' +
                    '<select class="filter-select order-group-courier" data-vendor="' + esc(pkgKey) + '" style="width:100%;margin-bottom:6px;">' +
                      '<option value="">Select courier...</option>' +
                      COURIERS.map(function (c) { return '<option value="' + c + '"' + ((tracking && tracking.courier === c) ? ' selected' : '') + '>' + c + '</option>'; }).join('') +
                    '</select>' +
                    '<div style="display:flex;gap:6px;">' +
                      '<input class="order-tracking-input order-group-tracking" data-vendor="' + esc(pkgKey) + '" value="' + esc((tracking && tracking.trackingNumber) || '') + '" placeholder="Tracking number" style="flex:1;">' +
                      '<button class="btn btn-sm" onclick="window._saveVendorTracking(\'' + esc(orderId) + '\',\'' + esc(group.vendorId || '') + '\',' + (group.preorder ? 'true' : 'false') + ')">Save</button>' +
                    '</div></div>')

              : '<div class="order-vendor-group-readonly" style="margin-bottom:18px;">' +
                  (shipped
                    ? esc(tracking.trackingNumber) + (tracking.courier ? ' via ' + esc(tracking.courier) : '')
                    : 'Not shipped yet') +
                '</div>')
        );
      }).join('');
    }

    // ── Customer's delivery choice, saved separately from the brand's
    // eventual courier collection/drop-off method. ──────────────────
    if (Array.isArray(o.shippingSelections) && o.shippingSelections.length) {
      html += '<div class="card-title" style="margin-bottom:7px;">Customer delivery choice</div>' +
        '<div class="info-panel" style="margin-bottom:18px;">' +
        o.shippingSelections.map(function (selection) {
          var label = selection.method === 'pickup-point' ? 'Locker / collection point' : (selection.checkoutLabel || selection.serviceName || 'Door Delivery');
          var destination = selection.method === 'pickup-point'
            ? '<div class="info-row"><span class="label">Locker</span><span>' + esc(selection.pickupPointName || 'Selected locker') + '</span></div>' +
              '<div class="info-row"><span class="label">Address</span><span>' + esc(selection.pickupPointAddress || '-') + '</span></div>' +
              (selection.pickupPointDistanceKm != null ? '<div class="info-row"><span class="label">Distance</span><span>' + esc(String(selection.pickupPointDistanceKm)) + ' km from customer address</span></div>' : '')
            : '<div class="info-row"><span class="label">Destination</span><span>' + esc([o.shippingAddress, o.suburb, o.city, o.province, o.postalCode].filter(Boolean).join(', ') || '-') + '</span></div>';
          return '<div style="padding:10px 0;border-bottom:1px solid var(--border);">' +
            '<div style="font-weight:600;margin-bottom:5px;">' + esc(selection.brand || 'Brand shipment') + ' · ' + label + '</div>' +
            destination +
          '</div>';
        }).join('') +
        '</div>';
    }

    // ── Shipping address (tracking itself lives per-vendor above,
    // since each brand ships its own items from its own warehouse —
    // this is just where it's all going) ───────────────────────────
    if (o.shippingAddress || o.city || o.province) {
      html +=
        '<div class="card-title" style="margin-bottom:7px;">Shipping address</div>' +
        '<div class="info-panel" style="margin-bottom:18px;">' +
          '<div class="info-row"><span class="label">Address</span><span>'  + esc(o.shippingAddress || '-') + '</span></div>' +
          '<div class="info-row"><span class="label">Suburb / local area</span><span>' + esc(o.suburb || '-') + '</span></div>' +
          '<div class="info-row"><span class="label">City</span><span>'     + esc(o.city || '-') + '</span></div>' +
          '<div class="info-row"><span class="label">Province</span><span>' + esc(o.province || '-') + '</span></div>' +
        '</div>';
    }

    // ── Payment / totals ────────────────────────────────────────
    html += '<div class="card-title" style="margin-bottom:7px;">Payment</div>' +
      '<div class="info-panel" style="margin-bottom:18px;">' +
        '<div class="info-row"><span class="label">Subtotal</span><span>' + fmt(o.subtotal || 0) + '</span></div>' +
        '<div class="info-row"><span class="label">Shipping</span><span>' + fmt(o.shippingFee || 0) + '</span></div>' +
        '<div class="info-row" style="font-weight:600;"><span class="label">Total</span><span>' + fmt(o.total || o.subtotal || 0) + '</span></div>' +
        (o.paymentStatus === 'paid'
          ? '<div class="info-row"><span class="label" style="color:var(--success);">Paid</span><span style="color:var(--success);">' + fmt(o.total || 0) + '</span></div>'
          : o.paymentStatus === 'refunded'
            ? '<div class="info-row"><span class="label" style="color:var(--muted);">Refunded</span><span>' + fmt(o.total || 0) + '</span></div>'
          : o.paymentStatus === 'refund_pending'
            ? '<div class="info-row"><span class="label" style="color:var(--warning);">Refund in progress</span><span style="color:var(--warning);">' + fmt(o.total || 0) + '</span></div>' +
              '<div class="info-row"><span class="label" style="color:var(--muted);">Next step</span><span style="text-align:right;">Refund it in PayFast, then use ⋯ → Confirm refund completed</span></div>'
            : '<div class="info-row"><span class="label" style="color:var(--warning);">Outstanding</span><span style="color:var(--warning);">' + fmt(o.total || 0) + '</span></div>') +
      '</div>';

    // ── Additional information (secondary — only for roles that can
    // see revenue/payout data in the first place, same gate as before) ──
    if (canRefund && ((o.platformRevenue || o.payoutStatus) || (o.vendorPayouts && Object.keys(o.vendorPayouts).length > 0))) {
      html +=
        '<div class="card-title" style="margin-bottom:7px;opacity:.7;">Additional information</div>' +
        '<div class="info-panel" style="margin-bottom:18px;font-size:var(--font-scale-xs);">' +
          '<div class="info-row"><span class="label">Platform revenue</span><span>' + fmt(o.platformRevenue || 0) + '</span></div>' +
          '<div class="info-row"><span class="label">Payout status</span><span>' + statusBadge(o.payoutStatus || 'pending') + '</span></div>' +
          (o.vendorPayouts
            ? Object.keys(o.vendorPayouts).map(function (vid) {
                var vp = o.vendorPayouts[vid];
                return '<div class="info-row"><span class="label">' + esc(vid) + (vp.isHouseBrand ? ' (house)' : '') + '</span><span>' + fmt(vp.payout) + '</span></div>';
              }).join('')
            : '') +
        '</div>';
    }

    // ── Timeline / activity ─────────────────────────────────────
    html += '<div class="card-title" style="margin-bottom:8px;">Timeline</div>';
    html += renderOrderTimeline(o);

    if (canUpdate) {
      html +=
        '<div style="margin-top:12px;">' +
          '<textarea id="order-note-input"' +
            ' style="width:100%;border:0.5px solid var(--border-med);padding:9px 11px;font-family:Inter,sans-serif;font-size:12px;font-weight:300;min-height:56px;background:var(--surface2);outline:none;border-radius:7px;resize:vertical;"' +
            ' placeholder="Add an internal note...">' +
            esc(o.internalNotes || '') +
          '</textarea>' +
          '<button class="btn btn-sm btn-ghost" style="margin-top:7px;" onclick="window._saveOrderNote(\'' + esc(orderId) + '\')">Save note</button>' +
        '</div>';
    }

    return html;
  }

  // ── Product thumbnails for order items ───────────────────────
  // Order items only ever stored productId/name/variantIndex etc (see
  // checkout.js) — never an image URL — so the live product doc is the
  // only existing source of truth for what each item actually looks
  // like today. Fetched after the detail panel is already on screen
  // (same progressive-enhancement shape as the full order fetch above)
  // so a cached order still renders instantly; the image/SKU just fill
  // in a moment later. Mirrors the exact ghost/model/detail image
  // priority admin-products.js's own renderProductRow() already uses,
  // so a product's thumbnail looks the same here as it does there.
  function pickItemThumbnail(product, variantIndex) {
    if (!product) return '';
    var variants = product.variants || [];
    var v = variants[variantIndex] || variants[0] || {};
    var imgs = v.images || {};
    var ordered = product.category === 'jewelry'
      ? [].concat(imgs.model || [], imgs.ghost || [], imgs.detail || [])
      : [].concat(imgs.ghost || [], imgs.model || [], imgs.detail || []);
    return safeUrl(ordered[0] || '');
  }

  function loadOrderItemImages(o) {
    var items = o.items || [];
    var ids = [];
    items.forEach(function (it) {
      if (it.productId && ids.indexOf(it.productId) === -1) ids.push(it.productId);
    });
    if (!ids.length) return;

    Promise.all(ids.map(function (id) {
      return productsRef.doc(id).get().catch(function () { return null; });
    })).then(function (docs) {
      var products = {};
      docs.forEach(function (doc, i) {
        if (doc && doc.exists) products[ids[i]] = doc.data();
      });
      items.forEach(function (item, idx) {
        var product = products[item.productId];
        if (!product) return;
        var url = pickItemThumbnail(product, item.variantIndex);
        var imgEl = document.querySelector('.order-item-img[data-item-index="' + idx + '"]');
        if (imgEl && url) {
          imgEl.style.backgroundImage = "url('" + url + "')";
          imgEl.classList.add('has-image');
        }
        var skuEl = document.querySelector('.order-item-sku[data-item-index="' + idx + '"]');
        if (skuEl && product.sku) skuEl.textContent = 'SKU: ' + product.sku;
      });
    }).catch(function (e) { console.error('[ORDER_ITEM_IMAGES]', e); });
  }

  // ─── ORDER TIMELINE ──────────────────────────────────────────
  // Real, chronological activity log (o.timeline, written by
  // logOrderTimelineEvent() from every mutating action in this file:
  // status changes, refunds, notes, tracking, archive/unarchive) —
  // replaces the old fixed-steps progress stepper this used to be.
  // Matches Shopify's own order timeline: newest entry first, a dot +
  // timestamp + plain description, no synthetic "steps" that may not
  // reflect what actually happened to a given order.

  function formatTimelineWhen(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return d.toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) + ', ' +
      d.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
  }

  function renderOrderTimeline(o) {
    var entries = (o.timeline || []).slice();
    var placedAt = o.createdAt ? (o.createdAt.toDate ? o.createdAt.toDate().toISOString() : o.createdAt) : null;
    // "Order placed" isn't logged by logOrderTimelineEvent() — order
    // creation happens in checkout.js, outside this file — so it's
    // synthesized here as the earliest entry instead.
    entries.unshift({ text: 'Order placed.', at: placedAt });
    entries.reverse();

    return '<div class="order-timeline">' +
      entries.map(function (entry) {
        return '<div class="order-timeline-entry">' +
          '<div class="order-timeline-dot"></div>' +
          '<div class="order-timeline-time">' + esc(formatTimelineWhen(entry.at)) + '</div>' +
          '<div class="order-timeline-text">' + esc(entry.text) + '</div>' +
        '</div>';
      }).join('') +
    '</div>';
  }

  // ─── PRINTING ────────────────────────────────────────────────
  // Order list (one table row per order) or packing slips (one order per
  // page), for whichever orders are ticked, else everything the list is
  // showing. A brand only ever sees its own items, and no customer email.

  function ordersForPrint() {
    var selected = Object.keys(window._selectedOrders || {}).filter(function (id) { return window._selectedOrders[id]; });
    var all = window._ordersData || [];
    if (selected.length) return all.filter(function (o) { return selected.indexOf(o.id) !== -1; });
    return window._ordersVisible || all;
  }

  function printableItems(o) {
    var items = o.items || [];
    if (window._currentUserRole === 'VENDOR') {
      items = items.filter(function (i) { return i.vendorId && i.vendorId === window._currentVendorId; });
    }
    return items;
  }

  function printDate(ts) {
    if (!ts) return '';
    var d = ts.toDate ? ts.toDate() : new Date(ts.seconds ? ts.seconds * 1000 : ts);
    return d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function itemDetail(i) {
    return [i.color && i.color !== 'Default' ? i.color : '', i.size && i.size !== 'OS' ? 'Size ' + i.size : ''].filter(Boolean).join(' · ');
  }

  function addressHtml(o, isVendor) {
    return '<strong>' + esc(o.customerName || 'Customer') + '</strong><br>' +
      [o.shippingAddress, [o.suburb, o.city, o.province].filter(Boolean).join(', '), [o.postalCode, o.country || 'South Africa'].filter(Boolean).join(', ')]
        .filter(Boolean).map(esc).join('<br>') +
      (o.customerPhone ? '<br>' + esc(o.customerPhone) : '') +
      (!isVendor && o.customerEmail ? '<br>' + esc(o.customerEmail) : '');
  }

  function openPrintWindow(title, bodyHtml) {
    var win = window.open('', '_blank', 'width=820,height=900');
    if (!win) { showToast('Allow pop-ups for this site to print', 'error'); return; }
    win.document.write(
      '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>' + esc(title) + '</title><style>' +
      '*{box-sizing:border-box;}body{margin:0;padding:32px;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;color:#111;font-size:13px;}' +
      '.bar{display:flex;justify-content:space-between;align-items:baseline;background:#111;color:#fff;padding:14px 18px;margin-bottom:18px;}' +
      '.logo{letter-spacing:.22em;text-transform:uppercase;font-size:14px;}.bar-sub{font-size:12px;color:#ccc;}' +
      '.card{border:1px solid #ddd;padding:16px 18px;margin-bottom:14px;break-inside:avoid;}' +
      '.title{font-size:16px;font-weight:700;margin:0 0 10px;}.muted{color:#777;}' +
      'table{width:100%;border-collapse:collapse;}th{text-align:left;font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#777;padding:8px 6px;border-bottom:1px solid #ddd;}' +
      'td{padding:9px 6px;border-bottom:1px solid #eee;vertical-align:top;}td.n{text-align:center;white-space:nowrap;}' +
      '.check{width:16px;height:16px;border:1.5px solid #111;display:inline-block;}' +
      '.cols{display:flex;gap:24px;}.cols>div{flex:1;}.addr{line-height:1.6;}' +
      '.slip{page-break-after:always;}.slip:last-child{page-break-after:auto;}' +
      '.foot{margin-top:18px;font-size:11px;color:#777;text-align:center;}' +
      '@media print{body{padding:12mm;}.bar{-webkit-print-color-adjust:exact;print-color-adjust:exact;}}' +
      '</style></head><body>' + bodyHtml + '</body></html>'
    );
    win.document.close();
    setTimeout(function () { win.focus(); win.print(); }, 350);
  }

  function slipHtml(o, isVendor, brandLabel) {
    var items = printableItems(o);
    var count = items.reduce(function (a, i) { return a + (Number(i.qty) || 1); }, 0);
    return '<div class="slip">' +
      '<div class="bar"><span class="logo">Janedore</span><span class="bar-sub">Packing slip' + (brandLabel ? ' · ' + esc(brandLabel) : '') + '</span></div>' +
      '<div class="card"><div class="cols">' +
        '<div><div class="title">Order #' + esc(o.orderNumber || o.id) + '</div><div class="muted">' + esc(printDate(o.createdAt)) + ' · ' + count + (count === 1 ? ' item' : ' items') + '</div></div>' +
        '<div class="addr"><div class="muted" style="font-size:10px;text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px;">Ship to</div>' + addressHtml(o, isVendor) + '</div>' +
      '</div></div>' +
      '<div class="card"><div class="title">Items to pack</div><table><thead><tr><th style="width:28px;"></th><th>Product</th><th>Details</th><th class="n">Qty</th></tr></thead><tbody>' +
        items.map(function (i) {
          return '<tr><td><span class="check"></span></td><td><strong>' + esc(i.name || 'Item') + '</strong>' +
            (!isVendor && i.brand ? '<br><span class="muted">' + esc(i.brand) + '</span>' : '') + '</td>' +
            '<td>' + esc(itemDetail(i)) + '</td><td class="n">' + (Number(i.qty) || 1) + '</td></tr>';
        }).join('') +
      '</tbody></table></div>' +
      (o.trackingNumber ? '<div class="card"><div class="title">Tracking</div>' + esc(o.courier || '') + ' ' + esc(o.trackingNumber) + '</div>' : '') +
      '<div class="foot">Thank you for shopping with Janedore · janedore.co.za</div>' +
    '</div>';
  }

  window._printOrders = function (mode, onlyOrderId) {
    closeAllOrderPopovers();
    var isVendor = window._currentUserRole === 'VENDOR';
    var orders = onlyOrderId
      ? (window._ordersData || []).filter(function (o) { return o.id === onlyOrderId; })
      : ordersForPrint();
    orders = orders.filter(function (o) { return printableItems(o).length; });
    if (!orders.length) { showToast('No orders to print', 'info'); return; }
    var brandLabel = isVendor ? (printableItems(orders[0])[0].brand || '') : '';

    if (mode === 'slips') {
      openPrintWindow(orders.length === 1 ? 'Packing slip #' + (orders[0].orderNumber || orders[0].id) : 'Packing slips',
        orders.map(function (o) { return slipHtml(o, isVendor, brandLabel); }).join(''));
      return;
    }

    var totalItems = 0;
    var rowsHtml = orders.map(function (o) {
      var items = printableItems(o);
      totalItems += items.reduce(function (a, i) { return a + (Number(i.qty) || 1); }, 0);
      return '<tr><td><span class="check"></span></td>' +
        '<td><strong>#' + esc(o.orderNumber || o.id) + '</strong><br><span class="muted">' + esc(printDate(o.createdAt)) + '</span></td>' +
        '<td class="addr">' + addressHtml(o, isVendor) + '</td>' +
        '<td>' + items.map(function (i) {
          var d = itemDetail(i);
          return (Number(i.qty) || 1) + ' × ' + esc(i.name || 'Item') + (d ? ' <span class="muted">(' + esc(d) + ')</span>' : '') +
            (!isVendor && i.brand ? ' <span class="muted">· ' + esc(i.brand) + '</span>' : '');
        }).join('<br>') + '</td></tr>';
    }).join('');

    openPrintWindow('Orders',
      '<div class="bar"><span class="logo">Janedore</span><span class="bar-sub">' + (brandLabel ? esc(brandLabel) + ' · ' : '') + 'Orders · printed ' + esc(printDate(new Date())) + '</span></div>' +
      '<div class="card"><div class="title">' + orders.length + (orders.length === 1 ? ' order' : ' orders') + ' · ' + totalItems + (totalItems === 1 ? ' item' : ' items') + '</div>' +
      '<table><thead><tr><th style="width:28px;"></th><th>Order</th><th>Ship to</th><th>Items</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>');
  };

  // The printer button on an open order: that order's packing slip.
  window._printPackingSlip = function (orderId) { window._printOrders('slips', orderId); };

  // ─── ORDER ACTIONS ───────────────────────────────────────────

  window._copyOrderId = function (orderId) {
    navigator.clipboard.writeText(orderId)
      .then(function () { showToast('Order # copied'); })
      .catch(function () { showToast('Could not copy', 'error'); });
  };

  window._whatsappCustomer = function (phone) {
    var sanitized = phone.replace(/[^\d+]/g, '');
    if (sanitized) window.open('https://wa.me/' + sanitized, '_blank', 'noopener,noreferrer');
  };

  // Step 1: the customer is told a refund is in progress. No money moves
  // here; the refund itself is done in the PayFast dashboard.
  window._startRefund = function (orderId) {
    if (!window._guard('orders', 'approve')) return;
    var existing = window._ordersData ? window._ordersData.filter(function (x) { return x.id === orderId; })[0] : null;
    var label = '#' + ((existing && existing.orderNumber) || orderId);
    if (!confirm('Start a refund for order ' + label + '?\n\nThe customer will be emailed that their refund is being processed. Next, refund them in your PayFast dashboard, then come back and choose "Confirm refund completed".')) return;
    setRefundStage(orderId, 'refund_pending', 'You started a refund. The customer was told it is being processed.');
  };

  // Step 2: only once the money has really been refunded in PayFast.
  window._confirmRefund = function (orderId) {
    if (!window._guard('orders', 'approve')) return;
    var existing = window._ordersData ? window._ordersData.filter(function (x) { return x.id === orderId; })[0] : null;
    var label = '#' + ((existing && existing.orderNumber) || orderId);
    var amount = existing ? fmt(existing.total || 0) : 'the order total';
    if (!confirm('Have you refunded ' + amount + ' for order ' + label + ' in your PayFast dashboard?\n\nOnly confirm once PayFast shows the refund. The customer will be emailed that their refund has been processed.')) return;
    setRefundStage(orderId, 'refunded', 'You confirmed the refund was completed in PayFast. The customer was emailed.');
  };

  function setRefundStage(orderId, stage, timelineText) {
    var now = new Date().toISOString();
    var patch = { paymentStatus: stage, updatedAt: now };
    patch[stage === 'refunded' ? 'refundedAt' : 'refundStartedAt'] = now;
    ordersRef.doc(orderId).update(patch).then(function () {
      showToast(stage === 'refunded' ? 'Refund confirmed. Customer emailed.' : 'Refund started. Customer emailed.');
      logOrderTimelineEvent(orderId, timelineText);
      notifyRefunded(orderId);
      if (window._ordersData) {
        var o = window._ordersData.filter(function (x) { return x.id === orderId; })[0];
        if (o) o.paymentStatus = stage;
      }
      window._openOrderDetail(orderId);
    }).catch(function (e) { showToast('Error: ' + e.message, 'error'); });
  }

  window._deleteOrder = function (orderId) {
    if (!window._guard('orders', 'delete')) return;
    var existing = window._ordersData ? window._ordersData.filter(function (x) { return x.id === orderId; })[0] : null;
    if (!confirm('Permanently delete order #' + ((existing && existing.orderNumber) || orderId) + '? This cannot be undone.')) return;
    ordersRef.doc(orderId).delete().then(function () {
      showToast('Order deleted');
      if (window._ordersData) {
        window._ordersData = window._ordersData.filter(function (x) { return x.id !== orderId; });
        renderOrdersTable(window._ordersData);
      }
      closePanel();
    }).catch(function (e) { showToast('Error: ' + e.message, 'error'); });
  };

  window._toggleOrderArchived = function (orderId, currentlyArchived) {
    if (!window._guard('orders', 'update')) return;
    var next = !currentlyArchived;
    ordersRef.doc(orderId).update({ archived: next, updatedAt: new Date().toISOString() }).then(function () {
      showToast(next ? 'Order archived' : 'Order unarchived');
      logOrderTimelineEvent(orderId, next ? 'You archived this order.' : 'You unarchived this order.');
      if (window._ordersData) {
        var o = window._ordersData.filter(function (x) { return x.id === orderId; })[0];
        if (o) o.archived = next;
        renderOrdersTable(window._ordersData);
      }
      // Only caller left is the order-detail page's own ⋯ menu, so the
      // detail panel is always open here — close back to the updated
      // list, same as _updateOrderStatus/_quickRefund already do, so
      // the now-stale "Archive"/"Unarchive" label in that menu is never
      // left showing the wrong action.
      closePanel();
    }).catch(function (e) { showToast('Error: ' + e.message, 'error'); });
  };

  window._updateOrderStatus = function (orderId, status) {
    if (!window._guard('orders', 'update')) return;
    if (ORDER_STATUSES.indexOf(status) === -1) { showToast('Invalid status value', 'error'); return; }
    ordersRef.doc(orderId)
      // Delivered also saves when, which starts the 14-day return and
      // exchange window (returns-api.js RETURN_DAYS) and, through
      // notify-status, the review request 5 days later (server.js).
      .update(Object.assign({ status: status, updatedAt: new Date().toISOString() }, status === 'delivered' ? { deliveredAt: new Date().toISOString() } : {}))
      .then(function () {
        showToast('Status updated to ' + status);
        logOrderTimelineEvent(orderId, 'You changed the order status to ' + status.charAt(0).toUpperCase() + status.slice(1) + '.');
        notifyStatus(orderId, status);
        if (window._ordersData) {
          var o = window._ordersData.filter(function (x) { return x.id === orderId; })[0];
          if (o) { o.status = status; renderOrdersTable(window._ordersData); }
        }
        closePanel();
      }).catch(function (e) { showToast('Error: ' + e.message, 'error'); });
  };

  // Fire-and-forget: asks server.js to email the customer that (part
  // of) their order has shipped, now that tracking was just saved. The
  // Firestore write above is what actually matters and has already
  // succeeded by the time this runs — if the email fails (no network,
  // Resend down, token issue) that's logged but never surfaces as an
  // error to the admin/vendor, since the real action already worked.
  // The customer emails sent when staff act on an order (server.js
  // notify-status / notify-shipped / notify-refunded). Each result goes
  // in the order's timeline, sent or not and why, so staff always know
  // whether the customer was emailed; a not-sent one also shows a toast.
  var EMAIL_SKIP_REASONS = {
    'Order is not paid': 'the order isn’t paid',
    'No customer email': 'the order has no customer email address',
    'Tracking already emailed': 'the customer already received tracking for every package',
    'Nothing shipped yet': 'nothing has shipped yet',
    'That package has no tracking yet': 'that package has no tracking number yet'
  };
  function emailFailReason(reason) {
    if (/RESEND_API_KEY/.test(reason || '')) return 'email isn’t set up on the server (RESEND_API_KEY is missing)';
    return reason ? 'the email service refused it (' + reason + ')' : 'the email couldn’t be sent';
  }
  function notifyAndLog(orderId, path, body, label) {
    if (!window._currentUser || !window._currentUser.getIdToken) return;
    var log = function (text, failed) {
      logOrderTimelineEvent(orderId, text);
      if (failed) showToast(text, 'error');
    };
    window._currentUser.getIdToken().then(function (token) {
      return fetch('/api/orders/' + encodeURIComponent(orderId) + '/' + path, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token }, body: JSON.stringify(body || {})
      });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (d) {
        if (res.ok && d.sentTo) return log(label + ' sent to ' + d.sentTo + '.');
        if (res.ok && d.skipped === 'No email for this status') return log('No customer email is sent for this status.');
        if (res.ok && d.skipped === 'Already emailed') return log(label + ' not sent again: the customer was already emailed' + (d.at ? ' on ' + fmtDate(d.at) : '') + '.');
        if (res.ok && d.skipped) return log(label + ' not sent: ' + (EMAIL_SKIP_REASONS[d.skipped] || d.skipped) + '.', true);
        log(label + ' not sent: ' + (res.ok ? 'no reply from the server' : emailFailReason(d.reason || d.error)) + '.', true);
      });
    }).catch(function (e) {
      log(label + ' not sent: the server couldn’t be reached.', true);
      console.warn('[ORDER_EMAIL]', e.message);
    });
  }

  function notifyRefunded(orderId) {
    var o = (window._ordersData || []).filter(function (x) { return x.id === orderId; })[0];
    notifyAndLog(orderId, 'notify-refunded', {}, o && o.paymentStatus === 'refunded' ? 'Refund completed email' : 'Refund started email');
  }

  // Emails the customer that their order moved to Processing, Packed,
  // Shipped or Delivered. server.js sends each stage at most once per
  // order and skips stages that don't apply (unpaid, cancelled, etc).
  function notifyStatus(orderId, status) {
    notifyAndLog(orderId, 'notify-status', { status: status }, status.charAt(0).toUpperCase() + status.slice(1) + ' email');
  }

  function notifyShipped(orderId, vendorId, preorder) {
    notifyAndLog(orderId, 'notify-shipped', { vendorId: vendorId || '', preorder: !!preorder }, 'Shipping email');
  }

  // A package the customer collects: Ready for collection (emails them
  // the address and a code), then the code they give to mark it
  // collected. Only the brand on it and staff can act.
  function collectionPanelHtml(o, orderId, group, c, canAct) {
    var args = '\'' + esc(orderId) + '\',\'' + esc(group.vendorId || 'vendor-janedore') + '\',' + (group.preorder ? 'true' : 'false');
    var key = esc((group.vendorId || 'vendor-janedore') + (group.preorder ? '__preorder' : ''));
    var note = function (t) { return '<div style="font-size:12px;color:var(--muted);line-height:1.5;margin-bottom:8px;">' + t + '</div>'; };
    if (c.collectedAt) return '<div class="order-vendor-group-readonly" style="margin-bottom:18px;">Collected by the customer on ' + esc(fmtDate(new Date(c.collectedAt).toISOString())) + '.</div>';
    if (!canAct) return '<div class="order-vendor-group-readonly" style="margin-bottom:18px;">' + (c.readyAt ? 'Ready for collection since ' + esc(fmtDate(new Date(c.readyAt).toISOString())) + '.' : 'The customer will collect this. Not ready yet.') + '</div>';
    var paid = o.paymentStatus === 'paid';
    if (!c.readyAt) {
      return '<div style="margin-bottom:18px;">' +
        note('The customer collects these items from the brand. Once they\'re packed, mark them ready: the customer is emailed the collection address, hours and a collection code.') +
        '<button class="btn btn-sm btn-primary"' + (paid ? '' : ' disabled') + ' onclick="window._collectionAction(' + args + ',\'ready\')">Ready for collection</button>' +
      '</div>';
    }
    return '<div style="margin-bottom:18px;">' +
      '<label class="card-title" style="display:block;margin-bottom:6px;">Collection code</label>' +
      note(c.locked
        ? 'This code was locked after 3 incorrect attempts. The customer must contact Janedore customer care for a new code.'
        : 'Ready since ' + esc(fmtDate(new Date(c.readyAt).toISOString())) + '. Ask for the 6-digit code in person when the customer arrives, and only hand over the parcel once it\'s accepted here. Never ask for the code by phone, email or message.') +
      (c.locked ? '' :
      '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<input class="order-tracking-input order-collect-code" data-vendor="' + key + '" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="6-digit code" style="flex:1;">' +
        '<button class="btn btn-sm btn-primary" onclick="window._collectionAction(' + args + ',\'collected\')">Mark collected</button>' +
      '</div>') +
      // A new code: Janedore customer care only, never the brand.
      (window._can('orders', 'update') && window._currentUserRole !== 'VENDOR'
        ? '<button class="btn btn-sm btn-ghost" onclick="window._collectionAction(' + args + ',\'ready\')">Send customer a new code</button>'
        : '') +
    '</div>';
  }

  window._collectionAction = function (orderId, vendorId, preorder, action) {
    if (!window._currentUser || !window._currentUser.getIdToken) return;
    var key = vendorId + (preorder ? '__preorder' : '');
    var codeEl = document.querySelector('.order-collect-code[data-vendor="' + key + '"]');
    var code = codeEl ? codeEl.value.replace(/\D/g, '') : '';
    if (action === 'collected' && code.length !== 6) { showToast('Enter the 6-digit collection code', 'error'); return; }
    var o = (window._ordersData || []).filter(function (x) { return x.id === orderId; })[0];
    var resend = !!(o && o.collection && o.collection[key] && o.collection[key].readyAt);
    if (action === 'ready' && resend && !confirm('Send the customer a new collection code? The old one will stop working.')) return;
    window._currentUser.getIdToken().then(function (token) {
      return fetch('/api/orders/' + encodeURIComponent(orderId) + '/collection', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ vendorId: vendorId, preorder: !!preorder, action: action, code: code })
      });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (d) {
        if (!res.ok) { showToast(d.error || 'Could not update the collection', 'error'); if (d.locked) refreshOrderDetail(orderId); return; }
        if (action === 'collected') showToast(d.status === 'delivered' ? 'Collected. The order is now Delivered.' : 'Marked as collected');
        else showToast(d.sentTo ? 'Collection email sent to ' + d.sentTo : 'Ready for collection. Email not sent: ' + (d.skipped || 'unknown reason'), d.sentTo ? undefined : 'error');
        refreshOrderDetail(orderId);
      });
    }).catch(function () { showToast('The server couldn’t be reached', 'error'); });
  };

  // Reloads one order (the server changed it) and redraws its page.
  function refreshOrderDetail(orderId) {
    ordersRef.doc(orderId).get().then(function (doc) {
      if (!doc.exists) return;
      var data = Object.assign({ id: doc.id }, doc.data());
      window._ordersData = (window._ordersData || []).map(function (x) { return x.id === orderId ? data : x; });
      var bodyEl = safeEl('order-detail-body');
      if (bodyEl) { bodyEl.innerHTML = renderOrderDetailContent(data, orderId); loadOrderItemImages(data); }
    }).catch(function (e) { console.error('[ORDER_REFRESH]', e); });
  }

  // vendorId === '' (the group with no vendor split, i.e. a manually-
  // created order) writes the legacy flat trackingNumber/courier
  // fields, exactly like before this existed. A real vendorId writes
  // only that one vendor's entry in o.vendorTracking (a dot-path
  // update, so Firestore only touches that single map key — sibling
  // vendors' tracking is untouched both in the write itself and in
  // what the security rules allow a vendor to change).
  // preorder: the brand's pre-order package, saved at
  // vendorTracking[vid].preorder. Both are written as dot paths so saving
  // one package never wipes the other.
  window._getBobGoWaybill = function (orderId, vendorId, preorder) {
    if (!window._currentUser || !window._currentUser.getIdToken) { showToast('Please sign in again.', 'error'); return; }
    var tab = window.open('about:blank', '_blank');
    window._currentUser.getIdToken().then(function (token) {
      var url = '/api/orders/' + encodeURIComponent(orderId) + '/bobgo-waybill?vendorId=' + encodeURIComponent(vendorId) + '&preorder=' + (preorder ? 'true' : 'false');
      return fetch(url, { headers: { 'Authorization': 'Bearer ' + token } }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok || !data.downloadUrl) throw new Error(data.error || 'Waybill is not ready yet.');
          if (tab) tab.location.href = data.downloadUrl;
          else window.location.href = data.downloadUrl;
        });
      });
    }).catch(function (e) {
      if (tab) tab.close();
      showToast(e.message || 'Could not retrieve the waybill.', 'error');
    });
  };

  // Books a packed vendor parcel through the server; no brand-entered tracking number.
  window._bookBobGoShipment = function (orderId, vendorId, preorder) {
    if (!vendorId || !window._currentUser || !window._currentUser.getIdToken) {
      showToast('Please sign in again before booking.', 'error'); return;
    }
    var pkgKey = vendorId + (preorder ? '__preorder' : '');
    var parcel = {};
    document.querySelectorAll('.bobgo-parcel-input[data-vendor="' + pkgKey + '"]').forEach(function (el) {
      parcel[el.getAttribute('data-dim')] = Number(el.value);
    });
    if (![parcel.lengthCm, parcel.widthCm, parcel.heightCm, parcel.weightKg].every(function (n) { return Number.isFinite(n) && n > 0; })) {
      showToast('Enter all four packed parcel measurements first.', 'error'); return;
    }
    var buttons = document.querySelectorAll('button[onclick*="_bookBobGoShipment"]');
    buttons.forEach(function (b) { b.disabled = true; });
    window._currentUser.getIdToken().then(function (token) {
      return fetch('/api/orders/' + encodeURIComponent(orderId) + '/book-bobgo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ vendorId: vendorId, preorder: !!preorder, parcel: parcel })
      });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) throw new Error(data.error || 'Bob Go could not book this parcel.');
        showToast('Bob Go booking created: ' + (data.trackingReference || 'tracking pending'));
        refreshOrderDetail(orderId);
      });
    }).catch(function (e) {
      showToast(e.message || 'Could not book with Bob Go.', 'error');
      buttons.forEach(function (b) { b.disabled = false; });
    });
  };

  window._saveVendorTracking = function (orderId, vendorId, preorder) {
    var pkgKey = vendorId + (preorder ? '__preorder' : '');
    var trackingEl = document.querySelector('.order-group-tracking[data-vendor="' + pkgKey + '"]');
    var courierEl  = document.querySelector('.order-group-courier[data-vendor="' + pkgKey + '"]');
    if (!trackingEl) return;

    var trackingNumber = trackingEl.value.trim();
    var courier = courierEl ? courierEl.value : '';

    if (!vendorId) {
      if (!window._guard('orders', 'update')) return;
      var legacyData = { trackingNumber: trackingNumber, courier: courier, updatedAt: new Date().toISOString() };
      ordersRef.doc(orderId).update(legacyData).then(function () {
        showToast('Tracking saved');
        logOrderTimelineEvent(orderId, trackingNumber
          ? 'You added tracking number ' + trackingNumber + (courier ? ' via ' + courier : '') + '.'
          : 'You removed the tracking info on this order.');
        var o = (window._ordersData || []).find(function (x) { return x.id === orderId; });
        if (o) { o.trackingNumber = trackingNumber; o.courier = courier; }
        if (trackingNumber) notifyShipped(orderId, '');
        window._openOrderDetail(orderId);
      }).catch(function (e) { showToast('Error: ' + e.message, 'error'); });
      return;
    }

    if (!window._can('orders', 'update') &&
        !window._can('orders', 'update_own_tracking', { vendorId: vendorId })) {
      showToast('You do not have permission to do that.', 'error');
      return;
    }
    if (!trackingNumber) { showToast('Enter a tracking number', 'error'); return; }

    var entry = { trackingNumber: trackingNumber, courier: courier, addedAt: new Date().toISOString() };
    var patch = { updatedAt: new Date().toISOString() };
    var base = 'vendorTracking.' + vendorId + (preorder ? '.preorder' : '');
    patch[base + '.trackingNumber'] = entry.trackingNumber;
    patch[base + '.courier'] = entry.courier;
    patch[base + '.addedAt'] = entry.addedAt;

    ordersRef.doc(orderId).update(patch).then(function () {
      showToast('Tracking saved');
      var o = (window._ordersData || []).find(function (x) { return x.id === orderId; });
      var brand = 'A vendor';
      if (o) {
        o.vendorTracking = o.vendorTracking || {};
        var current = o.vendorTracking[vendorId] || {};
        if (preorder) current.preorder = entry;
        else Object.assign(current, entry);
        o.vendorTracking[vendorId] = current;
        var ownItem = (o.items || []).filter(function (it) { return it.vendorId === vendorId; })[0];
        if (ownItem && ownItem.brand) brand = ownItem.brand;
      }
      logOrderTimelineEvent(orderId, brand + ' added tracking number ' + trackingNumber + (courier ? ' via ' + courier : '') + (preorder ? ' for the pre-order package' : '') + '.');
      notifyShipped(orderId, vendorId, preorder);
      window._openOrderDetail(orderId);
    }).catch(function (e) { showToast('Error: ' + e.message, 'error'); });
  };

  window._saveOrderNote = function (orderId) {
    if (!window._guard('orders', 'update')) return;
    var input = safeEl('order-note-input');
    if (!input) return;
    var hasNote = !!input.value.trim();
    ordersRef.doc(orderId)
      .update({ internalNotes: input.value, updatedAt: new Date().toISOString() })
      .then(function () {
        showToast('Note saved');
        logOrderTimelineEvent(orderId, hasNote ? 'You added a note to this order.' : 'You removed the note on this order.');
      })
      .catch(function (e) { showToast('Error: ' + e.message, 'error'); });
  };

})();
