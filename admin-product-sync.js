(function () {
  'use strict';

  // Intentionally non-functional placeholder for planned Shopify-first
  // product and inventory synchronisation. Keep store credentials and
  // all API operations on the server, never in this browser module.
  window._renderProductSyncTab = function () {
    var mc = document.getElementById('main-content');
    if (!mc) return;

    mc.innerHTML =
      '<div class="page-header">' +
        '<div><div class="page-title">Product sync</div>' +
        '<div class="page-subtitle">Connect brand stores and keep Janedore products and inventory in sync.</div></div>' +
      '</div>' +
      '<div class="card" style="padding:22px;margin-bottom:16px;">' +
        '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">' +
          '<i class="ph ph-plugs-connected" style="font-size:24px;"></i>' +
          '<div style="font-size:16px;font-weight:600;">Store integrations</div>' +
          '<span class="status-badge status-pending" style="margin-left:auto;">Planned</span>' +
        '</div>' +
        '<div style="font-size:13px;color:var(--muted);line-height:1.6;">' +
          'This area is reserved for connecting independent brands’ existing ecommerce stores to Janedore. The integration is not active yet, and no stores are connected.' +
        '</div>' +
      '</div>' +
      '<div class="section-heading" style="margin:20px 0 12px;">Planned capabilities</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">' +
        '<div class="card" style="padding:16px;"><i class="ph ph-storefront" style="font-size:21px;"></i><div style="font-weight:600;margin:8px 0 4px;">Connect Shopify stores</div><div style="font-size:12px;color:var(--muted);">Each brand securely authorises its own store.</div></div>' +
        '<div class="card" style="padding:16px;"><i class="ph ph-package" style="font-size:21px;"></i><div style="font-weight:600;margin:8px 0 4px;">Import products & variants</div><div style="font-size:12px;color:var(--muted);">New and existing products enter Janedore for review.</div></div>' +
        '<div class="card" style="padding:16px;"><i class="ph ph-arrows-clockwise" style="font-size:21px;"></i><div style="font-weight:600;margin:8px 0 4px;">Sync price & inventory</div><div style="font-size:12px;color:var(--muted);">Stock and price changes stay up to date at variant level.</div></div>' +
        '<div class="card" style="padding:16px;"><i class="ph ph-truck" style="font-size:21px;"></i><div style="font-weight:600;margin:8px 0 4px;">Orders & fulfilment</div><div style="font-size:12px;color:var(--muted);">Route brand orders to their store and bring tracking back.</div></div>' +
      '</div>' +
      '<div class="card" style="padding:16px;margin-top:16px;">' +
        '<div style="font-weight:600;margin-bottom:5px;">Design principle</div>' +
        '<div style="font-size:13px;color:var(--muted);line-height:1.6;">Brands should not have to maintain the same products or inventory in two places. Janedore should work alongside the systems they already use, with manual management available for brands without a supported store platform.</div>' +
      '</div>';
  };
})();
