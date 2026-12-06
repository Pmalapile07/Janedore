/* ============================================================
   CATEGORY TREE: the one list of departments and categories.
   Each product has one category (product.category, a slug below); its
   department, label, place in the menu, sort order and kind of sizes all
   come from here. Loaded by the shop (index.html), admin (admin.html)
   and server.js, so all three always agree.

   To add a category: add it to its department's list. To rename one,
   change its name (never its slug, which products are saved with).
   LEGACY holds slugs products were saved with before this tree; they
   still work and show, but aren't offered for new products.
   ============================================================ */
(function (root) {
  // Kinds of sizes: the size filter has one section per kind, and the
  // admin product form fills in the preset for a new product.
  var SIZE_SYSTEMS = {
    clothing:     { label: 'Clothing sizes',     preset: { unit: 'XS–XXL', sizes: 'XS, S, M, L, XL, XXL' } },
    shoes:        { label: 'Shoe sizes',         preset: { unit: 'UK', sizes: '3, 4, 5, 6, 7, 8, 9, 10, 11, 12' } },
    kids:         { label: 'Kids’ sizes',      preset: { unit: 'Custom', sizes: '0-3M, 3-6M, 6-12M, 1-2Y, 2-3Y, 3-4Y, 4-5Y, 5-6Y, 7-8Y, 9-10Y, 11-12Y' } },
    'kids-shoes': { label: 'Kids’ shoe sizes', preset: { unit: 'UK', sizes: '4, 5, 6, 7, 8, 9, 10, 11, 12, 13' } }
  };
  var ONE_SIZE = { unit: 'OS', sizes: '' };

  // [slug, name, kind of sizes (blank: one size)]
  var DEPARTMENTS = [
    { slug: 'clothing', name: 'Clothing', sizeSystem: 'clothing', categories: [
      ['dresses', 'Dresses', 'clothing'], ['mini-dresses', 'Mini dresses', 'clothing', 'dresses'],
      ['midi-dresses', 'Midi dresses', 'clothing', 'dresses'], ['maxi-dresses', 'Maxi dresses', 'clothing', 'dresses'],
      ['occasion-dresses', 'Occasion dresses', 'clothing', 'dresses'],
      ['tops', 'Tops', 'clothing'], ['shirts', 'Shirts & blouses', 'clothing', 'tops'],
      ['t-shirts', 'T-shirts', 'clothing', 'tops'], ['vests', 'Vests & tank tops', 'clothing', 'tops'],
      ['bodysuits', 'Bodysuits', 'clothing', 'tops'], ['knitwear', 'Knitwear', 'clothing'],
      ['pants', 'Pants', 'clothing'], ['jeans', 'Jeans', 'clothing'], ['trousers', 'Trousers', 'clothing', 'pants'],
      ['leggings', 'Leggings', 'clothing', 'pants'], ['joggers', 'Joggers', 'clothing', 'pants'],
      ['shorts', 'Shorts', 'clothing'], ['skirts', 'Skirts', 'clothing'],
      ['jackets', 'Jackets & coats', 'clothing'], ['blazers', 'Blazers', 'clothing', 'jackets'],
      ['sets', 'Sets & co-ords', 'clothing'], ['jumpsuits', 'Jumpsuits & playsuits', 'clothing'],
      ['activewear', 'Activewear', 'clothing'], ['swimwear', 'Swimwear', 'clothing'],
      ['lingerie', 'Lingerie & sleepwear', 'clothing']
    ] },
    { slug: 'accessories', name: 'Accessories', categories: [
      ['shoes', 'Shoes', 'shoes'], ['sneakers', 'Sneakers', 'shoes', 'shoes'],
      ['heels', 'Heels', 'shoes', 'shoes'], ['flats', 'Flats', 'shoes', 'shoes'],
      ['boots', 'Boots', 'shoes', 'shoes'], ['sandals', 'Sandals', 'shoes', 'shoes'],
      ['slides', 'Slides', 'shoes', 'shoes'], ['wedges', 'Wedges', 'shoes', 'shoes'],
      ['loafers', 'Loafers', 'shoes', 'shoes'], ['formal-shoes', 'Formal shoes', 'shoes', 'shoes'],
      ['sports-shoes', 'Sports shoes', 'shoes', 'shoes'], ['flip-flops', 'Flip-flops', 'shoes', 'shoes'],
      ['bags', 'Bags', ''], ['handbags', 'Handbags', '', 'bags'], ['shoulder-bags', 'Shoulder bags', '', 'bags'],
      ['crossbody-bags', 'Crossbody bags', '', 'bags'], ['tote-bags', 'Tote bags', '', 'bags'],
      ['clutches', 'Clutches', '', 'bags'], ['backpacks', 'Backpacks', '', 'bags'],
      ['travel-bags', 'Travel bags', '', 'bags'], ['laptop-bags', 'Laptop bags', '', 'bags'],
      ['jewelry', 'Jewellery', ''], ['earrings', 'Earrings', '', 'jewelry'],
      ['necklaces', 'Necklaces', '', 'jewelry'], ['rings', 'Rings', '', 'jewelry'],
      ['bracelets', 'Bracelets', '', 'jewelry'], ['bangles', 'Bangles', '', 'jewelry'],
      ['anklets', 'Anklets', '', 'jewelry'], ['jewelry-sets', 'Jewellery sets', '', 'jewelry'],
      ['sunglasses', 'Sunglasses', ''], ['belts', 'Belts', ''], ['hats', 'Hats & caps', ''],
      ['scarves', 'Scarves', ''], ['hair-accessories', 'Hair accessories', ''],
      ['wallets', 'Wallets & purses', ''], ['watches', 'Watches', '']
    ] },
    { slug: 'homeware', name: 'Homeware', categories: [
      ['tableware', 'Tableware', ''], ['plates-bowls', 'Plates & bowls', '', 'tableware'],
      ['cutlery', 'Cutlery', '', 'tableware'], ['serveware', 'Serveware', '', 'tableware'],
      ['drinkware', 'Drinkware', ''], ['mugs-cups', 'Mugs & cups', '', 'drinkware'],
      ['glasses', 'Glasses', '', 'drinkware'], ['kitchen', 'Kitchen', ''],
      ['cookware', 'Cookware', '', 'kitchen'], ['kitchen-accessories', 'Kitchen accessories', '', 'kitchen'],
      ['candles', 'Candles', ''], ['home-fragrance', 'Home fragrance', ''],
      ['diffusers', 'Diffusers', '', 'home-fragrance'], ['room-sprays', 'Room sprays', '', 'home-fragrance'],
      ['decor', 'Décor', ''], ['vases', 'Vases', '', 'decor'], ['mirrors', 'Mirrors', '', 'decor'],
      ['bedding', 'Bedding', ''], ['duvet-covers', 'Duvet covers', '', 'bedding'],
      ['bath', 'Bath & towels', ''], ['cushions', 'Cushions & throws', ''],
      ['lighting', 'Lighting', ''], ['wall-art', 'Wall art', ''], ['storage', 'Storage', '']
    ] },
    { slug: 'lifestyle', name: 'Lifestyle', categories: [
      ['travel', 'Travel', ''], ['wellness', 'Wellness', ''],
      ['tech-accessories', 'Tech accessories', ''], ['leisure', 'Leisure', '']
    ] },
    { slug: 'beauty', name: 'Beauty', categories: [
      // 'parfum' is the slug Scent products were already saved with.
      ['parfum', 'Fragrances', ''], ['perfume', 'Perfume', '', 'parfum'],
      ['body-mists', 'Body mists', '', 'parfum'], ['skincare', 'Skincare', ''],
      ['cleansers', 'Cleansers', '', 'skincare'], ['moisturisers', 'Moisturisers', '', 'skincare'],
      ['serums', 'Serums', '', 'skincare'], ['sunscreen', 'Sunscreen', '', 'skincare'],
      ['makeup', 'Makeup', ''], ['face-makeup', 'Face', '', 'makeup'],
      ['eye-makeup', 'Eyes', '', 'makeup'], ['lip-makeup', 'Lips', '', 'makeup'],
      ['hair-care', 'Hair care', ''], ['hair-styling', 'Hair styling', '', 'hair-care'],
      ['bath-body', 'Bath & body', ''], ['body-care', 'Body care', '', 'bath-body'],
      ['nails', 'Nails', ''], ['beauty-tools', 'Beauty tools', '']
    ] },
    { slug: 'kids', name: 'Kids', sizeSystem: 'kids', categories: [
      ['girls', 'Girls’ clothing', 'kids'], ['boys', 'Boys’ clothing', 'kids'],
      ['baby', 'Baby clothing (0–24 months)', 'kids'], ['kids-shoes', 'Kids’ shoes', 'kids-shoes'],
      ['kids-accessories', 'Kids’ accessories', ''], ['kids-care', 'Kids’ care', ''],
      ['nursery', 'Nursery', ''], ['toys-play', 'Toys & play', ''],
      ['baby-care', 'Baby care', '', 'kids-care'], ['feeding', 'Feeding', '', 'kids-care'],
      ['educational-toys', 'Educational toys', '', 'toys-play'],
      ['soft-toys', 'Soft toys', '', 'toys-play'], ['games-puzzles', 'Games & puzzles', '', 'toys-play']
    ] }
  ];

  // Saved before this tree. 'homeware' products sit in Homeware with no
  // narrower category until they're re-picked. Toys is no longer offered.
  var LEGACY = { bottoms: ['clothing', 'Bottoms', 'clothing'], homeware: ['homeware', 'Homeware', ''], toys: ['kids', 'Toys', ''] };

  // Old department page addresses.
  var DEPARTMENT_ALIASES = { 'all-clothing': 'clothing', 'all-accessories': 'accessories' };

  var GENDERS = [['women', 'Women'], ['men', 'Men'], ['unisex', 'Unisex']];

  var categories = {};
  var order = 0;
  DEPARTMENTS.forEach(function (d) {
    d.categories = d.categories.map(function (c) {
      var cat = { slug: c[0], name: c[1], department: d.slug, sizeSystem: c[2] || null, parent: c[3] || null, order: ++order };
      categories[cat.slug] = cat;
      return cat;
    });
  });
  Object.keys(LEGACY).forEach(function (slug) {
    var l = LEGACY[slug];
    categories[slug] = { slug: slug, name: l[1], department: l[0], sizeSystem: l[2] || null, order: ++order, legacy: true };
  });

  function department(slug) {
    slug = DEPARTMENT_ALIASES[slug] || slug;
    for (var i = 0; i < DEPARTMENTS.length; i++) if (DEPARTMENTS[i].slug === slug) return DEPARTMENTS[i];
    return null;
  }

  function category(slug) { return categories[slug] || null; }

  var Taxonomy = {
    DEPARTMENTS: DEPARTMENTS,
    SIZE_SYSTEMS: SIZE_SYSTEMS,
    GENDERS: GENDERS,
    department: department,
    category: category,
    // The department a category slug is in, or null. A product saved with
    // a department's own slug (e.g. 'clothing') is in that department.
    departmentOf: function (slug) {
      var c = categories[slug];
      if (c) return c.department;
      var d = department(slug);
      return d ? d.slug : null;
    },
    // Every category slug in a department, legacy ones and the
    // department's own slug included.
    categoriesIn: function (deptSlug) {
      var d = department(deptSlug);
      if (!d) return [];
      return [d.slug].concat(Object.keys(categories).filter(function (s) { return s !== d.slug && categories[s].department === d.slug; }));
    },
    // Display name for a category or department slug.
    label: function (slug) {
      var d = department(slug);
      if (d) return d.name;
      var c = categories[slug];
      return c ? c.name : String(slug || '').replace(/-/g, ' ').replace(/\b\w/g, function (l) { return l.toUpperCase(); });
    },
    // Position in the tree, for sorting (unknown slugs last). A
    // department's own slug sorts with its first category.
    order: function (slug) {
      var c = categories[slug];
      if (c) return c.order;
      var d = department(slug);
      return d && d.categories.length ? d.categories[0].order : 999;
    },
    // A department's own slug uses the department's usual sizes.
    sizeSystem: function (slug) {
      var c = categories[slug];
      if (c) return c.sizeSystem;
      var d = department(slug);
      return d ? (d.sizeSystem || null) : null;
    },
    sizePreset: function (slug) { var s = Taxonomy.sizeSystem(slug); return s ? SIZE_SYSTEMS[s].preset : ONE_SIZE; },
    // Products saved before Gender existed are womenswear.
    genderOf: function (product) { return (product && product.gender) || 'women'; },
    // Shopping Women or Men: unisex pieces show in both.
    forGender: function (product, g) { var pg = Taxonomy.genderOf(product); return pg === g || pg === 'unisex'; },
    genderLabel: function (g) { for (var i = 0; i < GENDERS.length; i++) if (GENDERS[i][0] === g) return GENDERS[i][1]; return g; }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Taxonomy;
  else root.JDTaxonomy = Taxonomy;
})(this);
