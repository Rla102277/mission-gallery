/*
 * The Infinite Arch block renderer, Almanac edition.
 * Same look as The Next Path (findthenextpath.com, the Almanac): a letterpress almanac kept on the workbench.
 * One reading column on cream paper, pictures in a 1px keyline frame, a diamond rule between sections,
 * italic over-lines, IM Fell English SC for display and Libre Caslon Text for reading, one dark band.
 * Where The Next Path prints a woodcut, The Infinite Arch prints Randy's real photograph, in true color.
 * Every block type and every CMS field from the earlier renderer is kept; only the markup changed.
 */
var BlockRenderer = {
  /* Blocks that run full width (a dark band) take no diamond rule beside them. */
  FULL_BLEED: { 'featured-list': 1, 'gear-strip': 1 },

  render: function(blocks, state) {
    if (!blocks || !blocks.length) return '';
    var out = [], prev = null;
    blocks.forEach(function(b) {
      var html = BlockRenderer.renderBlock(b, state);
      if (!html) return;
      if (prev && !BlockRenderer.FULL_BLEED[prev.type] && !BlockRenderer.FULL_BLEED[b.type] && prev.type !== 'hero' && b.type !== 'back-link') {
        out.push(BlockRenderer.RULE);
      }
      out.push(html);
      prev = b;
    });
    return out.join('');
  },

  renderBlock: function(block, state) {
    var fn = BlockRenderer['render_' + block.type.replace(/-/g, '_')];
    if (!fn) return '';
    return fn(BlockRenderer.retire(block.type, block.data || {}), state || {}, block.id || '');
  },


  /*
   * The Hope Hike and the expedition workshops moved to The Next Path (Randy, Nov 29 2026).
   * The live copy sits in the admin data, so it is retired here at render time: each rule matches the
   * old wording only, and stops applying the moment that block is edited in the admin. Nothing is
   * written back to the config. Delete a rule once its block has been updated in the admin.
   */
  NEXT_PATH: 'https://findthenextpath.com',
  retire: function(type, d) {
    var has = function(v, re) { return typeof v === 'string' && re.test(v); };
    var copy = function(o) { return JSON.parse(JSON.stringify(o)); };
    if (type === 'callout' && has(d.title, /hope hike/i)) {
      return { eyebrow: 'A sister project', title: 'The Next Path',
        body: 'Coaching, trail and gatherings for men whose path changed.',
        ctaText: 'Visit The Next Path', ctaUrl: BlockRenderer.NEXT_PATH };
    }
    if (type === 'services-grid' && d.items) {
      var s = copy(d);
      s.items = s.items.map(function(it) {
        if (has(it.title, /adventure workshop/i) || has(it.body, /expedition/i) && !has(it.title, /print/i)) {
          return { title: 'Trail and Lens', body: 'Half-day photo hikes about learning to see again, run with The Next Path. Small groups, any camera.', price: 'From $150 &middot; Spring 2027' };
        }
        if (has(it.body, /the expedition collections/i)) it.body = it.body.replace(/the expedition collections/i, 'the collections');
        return it;
      });
      return s;
    }
    if (type === 'newsletter' && (has(d.heading, /expedition/i) || has(d.body, /hope hike/i))) {
      var n = copy(d);
      if (n.heading) n.heading = n.heading.replace(/\s*Expedition updates\.\s*(<br\s*\/?>)?\s*/i, ' ').replace(/^\s+|\s+$/g, '');
      if (n.heading) n.heading = n.heading.replace(/^New work\.\s+/i, 'New work.<br>');
      if (n.body) n.body = n.body.replace(/,?\s*Hope Hike news,?/i, '').replace(/new collections\s+and/i, 'new collections and').replace(/new collections\s+early/i, 'new collections and early');
      return n;
    }
    if (type === 'featured-list' && d.items) {
      var f = copy(d);
      f.items = f.items.filter(function(it) { return !has(it.title, /hope hike/i); });
      return f;
    }
    return d;
  },

  esc: function(s) {
    if (!s) return '';
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  },

  strip: function(s) { return String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); },

  /* The diamond rule set between sections (same ornament as The Next Path). */
  RULE: '<div class="al-rule" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 16" focusable="false"><g fill="currentColor"><rect x="0" y="7" width="96" height="2"/><rect x="144" y="7" width="96" height="2"/><path d="M120 1 L127 8 L120 15 L113 8 Z"/><circle cx="104" cy="8" r="2.5"/><circle cx="136" cy="8" r="2.5"/></g></svg></div>',

  /* The almanac's signs for the calendar entries: sun, moon, leaf. */
  SIGNS: [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" focusable="false"><g fill="none" stroke="currentColor" stroke-width="3"><circle cx="32" cy="32" r="11"/><path d="M49 32 L59 32 M46.7 40.5 L55.4 45.5 M40.5 46.7 L45.5 55.4 M32 49 L32 59 M23.5 46.7 L18.5 55.4 M17.3 40.5 L8.6 45.5 M15 32 L5 32 M17.3 23.5 L8.6 18.5 M23.5 17.3 L18.5 8.6 M32 15 L32 5 M40.5 17.3 L45.5 8.6 M46.7 23.5 L55.4 18.5"/></g></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" focusable="false"><path d="M40 10 A22 22 0 1 0 40 54 A17 22 0 1 1 40 10 Z" fill="currentColor"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" focusable="false"><path d="M10 54 C10 24 30 10 56 8 C54 34 40 54 10 54 Z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M10 54 L44 20 M24 40 L26 28 M32 32 L38 30" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>'
  ],

  /* A photo id, photo object or full URL to a delivery URL. */
  url: function(photo, size) {
    if (!photo) return '';
    if (typeof photo === 'string' && /^https?:\/\//i.test(photo)) return photo;
    return TIA.photoUrl(photo, size || 'cover') || '';
  },

  /* First usable real photo for a collection set. */
  workCover: function(w) {
    if (!w) return '';
    var id = w.featuredImageId || w.coverAssetId;
    if (!id && w.galleries) {
      for (var gi = 0; gi < w.galleries.length && !id; gi++) {
        var g = w.galleries[gi];
        id = g.coverAssetId || (g.photos || [])[0];
        var fs = g.folders || [];
        for (var fi = 0; fi < fs.length && !id; fi++) id = fs[fi].coverAssetId || (fs[fi].photos || [])[0];
      }
    }
    return id || '';
  },

  /* If a photo fails to load, drop its frame instead of showing a broken image. */
  hidePlate: function(img) {
    var fig = img.closest('figure');
    if (fig) fig.classList.add('al-empty');
  },
  hideUnavailableHero: function(img) { BlockRenderer.hidePlate(img); },

  img: function(src, alt, eager) {
    return '<img src="' + BlockRenderer.esc(src) + '" alt="' + BlockRenderer.esc(alt || '') + '"' +
      (eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async" onerror="BlockRenderer.hidePlate(this)">';
  },

  /* A photograph in the keyline frame, with an optional italic caption under it. */
  plate: function(src, alt, cls, caption, eager) {
    if (!src) return '';
    return '<figure class="al-plate' + (cls ? ' ' + cls : '') + '">' + BlockRenderer.img(src, alt, eager) + '</figure>' +
      (caption ? '<p class="al-cap">' + caption + '</p>' : '');
  },

  /* "Four bodies of work.<br>One way of seeing." prints as two lines, the last one in ember. */
  lines: function(html) {
    var parts = String(html || '').split(/<br\s*\/?>/i).map(function(s) { return s.trim(); }).filter(Boolean);
    if (parts.length < 2) return html || '';
    return parts.map(function(p) { return '<span>' + p + '</span>'; }).join(' ');
  },

  /* ---------- heroes: the title page ---------- */
  render_hero: function(d, state, id) {
    var e = BlockRenderer.esc;
    var v = d.variant || 'wordmark';
    if (v === 'wordmark' || v === 'standard') {
      var photo = d.backgroundImage, alt = '';
      if (!photo) {
        var works = (state.portfolioWorks || []);
        for (var i = 0; i < works.length && !photo; i++) { photo = BlockRenderer.workCover(works[i]); alt = works[i].title || ''; }
      }
      var src = BlockRenderer.url(photo, 'hero');
      var h1;
      if (v === 'wordmark') {
        var words = (d.tagline || 'Beyond the Daydream').trim().split(/\s+/);
        var last = words.pop();
        h1 = (words.length ? '<span>' + e(words.join(' ')) + '</span> ' : '') + '<span>' + e(last) + '</span>';
      } else {
        h1 = BlockRenderer.lines(d.title || '');
      }
      return '<section class="al-ch al-title" data-testid="blk-hero-' + id + '">' +
        '<p class="al-for">' + (d.eyebrow || 'Fine Art Landscape Photography') + '</p>' +
        '<h1 class="al-h1">' + h1 + '</h1>' +
        (src ? '<figure class="al-woodcut">' + BlockRenderer.img(src, alt, true) + '</figure>' : '') +
        (v === 'wordmark'
          ? '<p class="al-t-body">The Infinite Arch: landscape, light, and the moment before arrival.</p>' +
            '<div class="al-acts"><a class="al-btn" href="/pages/galleries.html">Explore the collections</a>' +
            '<a class="al-aside" href="/pages/about.html">The artist statement</a></div>' +
            '<p class="al-t-line"><a class="al-aside" href="/pages/galleries.html">' + (d.scrollText || 'Enter') + ' the collections</a></p>'
          : (d.subtitle ? '<p class="al-t-body">' + d.subtitle + '</p>' : '')) +
      '</section>';
    }
    if (v === 'centered') {
      return '<section class="al-ch al-title" data-testid="blk-hero-' + id + '">' +
        (d.eyebrow ? '<p class="al-for">' + d.eyebrow + '</p>' : '') +
        '<h1 class="al-h1"><span>' + (d.title || '') + '</span>' + (d.titleSub ? ' <span>' + d.titleSub + '</span>' : '') + '</h1>' +
        (d.location ? '<p class="al-cs">' + d.location + '</p>' : '') +
        (d.subtitle ? '<p class="al-ended">' + d.subtitle + '</p>' : '') +
        (d.body ? '<p class="al-t-body">' + d.body + '</p>' : '') +
      '</section>';
    }
    if (v === 'masthead') {
      return '<section class="al-ch al-title" data-testid="blk-hero-' + id + '">' +
        (d.label ? '<p class="al-for">' + d.label + '</p>' : '') +
        '<h1 class="al-h1"><span>The Infinite</span> <span>Arch</span></h1>' +
        '<p class="al-ended">' + (d.tagline || 'Beyond the Daydream') + '</p>' +
      '</section>';
    }
    return '';
  },

  /* ---------- reading ---------- */
  render_text: function(d, state, id) {
    var v = d.variant || 'default';
    if (v === 'default') {
      var paras = d.body ? d.body.split('\n\n') : [];
      return '<section class="al-ch" data-testid="blk-text-' + id + '">' +
        (d.eyebrow ? '<p class="al-for">' + d.eyebrow + '</p>' : '') +
        (d.heading ? '<h2 class="al-h2">' + d.heading + '</h2>' : '') +
        paras.map(function(p, i) { return '<p' + (i === 0 ? ' class="al-dropcap"' : '') + '>' + p + '</p>'; }).join('') +
        (d.ctaText ? '<p class="al-center"><a href="' + (d.ctaUrl || '#') + '" class="al-aside" data-testid="link-cta-' + id + '">' + d.ctaText + '</a></p>' : '') +
      '</section>';
    }
    if (v === 'pull-quote') {
      return '<section class="al-ch" data-testid="blk-text-' + id + '">' +
        (d.line1 ? '<blockquote class="al-bq"><p class="al-maxim">' + d.line1 + '</p></blockquote>' : '') +
        (d.line2 ? '<p class="al-lead al-center">' + d.line2 + '</p>' : '') +
      '</section>';
    }
    if (v === 'article') {
      return '<section class="al-ch al-article" data-testid="blk-text-' + id + '">' +
        (d.body || '') +
        (d.closing ? '<p class="al-closing">' + d.closing + '</p>' : '') +
      '</section>';
    }
    return '';
  },

  /* The diamond rule already sits between every section, so a divider adds nothing of its own. */
  render_divider: function() { return ''; },

  /* ---------- collections: chapters, each with its photograph ---------- */
  render_collections_grid: function(d, state, id) {
    var works = (state.portfolioWorks || []);
    var tiles = works.length ? works : (typeof TIA !== 'undefined' && TIA.DEFAULT_PORTFOLIO_WORKS ? TIA.DEFAULT_PORTFOLIO_WORKS : []);
    var items = tiles.map(function(w, i) {
      var href = '/pages/galleries.html' + (w.id ? '?work=' + encodeURIComponent(w.id) : '');
      var src = BlockRenderer.url(BlockRenderer.workCover(w), 'cover');
      return '<li data-testid="coll-tile-' + (i+1) + '">' +
        (src ? '<a class="al-plate-link" href="' + href + '" tabindex="-1" aria-hidden="true">' + BlockRenderer.plate(src, '', 'al-plate--wide') + '</a>' : '') +
        '<span class="al-cn">No. ' + (i + 1) + ' &middot; ' + (w.type || 'Series') + '</span>' +
        '<h3><a href="' + href + '">' + (w.title || 'Untitled') + '</a></h3>' +
        (w.subtitle ? '<p class="al-cs">' + w.subtitle + '</p>' : '') +
      '</li>';
    }).join('');
    return '<section class="al-ch" data-testid="blk-collections-' + id + '">' +
      '<h2 class="al-h2">' + BlockRenderer.lines(d.heading || 'Four bodies of work.<br>One way of seeing.') + '</h2>' +
      (d.ctaText ? '<p class="al-center"><a class="al-aside" href="' + (d.ctaUrl || '/pages/portfolio.html') + '" data-testid="link-collections-viewall">' + d.ctaText + '</a></p>' : '') +
      '<ol class="al-chapters" id="collGrid" data-testid="collections-grid">' + items + '</ol>' +
    '</section>';
  },

  /* ---------- signature projects: the one dark page ---------- */
  render_featured_list: function(d, state, id) {
    var works = (state.portfolioWorks || []);
    var defaultItems = [
      { tag:'Iceland &middot; 2026', title:'Beyond the Daydream: Iceland', description:'429 photographs. 8 thematic series. January light in a country that barely sees the sun. From glacial silences at J&ouml;kuls&aacute;rl&oacute;n to aurora-lit skies above Sn&aelig;fellsnes: this is the project that defines what The Infinite Arch is built to do.' },
      { tag:'Ongoing &middot; North Texas', title:'The Near Distance', description:'The land you drive past every day without stopping. Palo Duro Canyon at blue hour. The Llano Estacado in winter light. Texas landscape is undershot and overlooked. That&rsquo;s exactly why it belongs in the work.' }
    ];
    var items = d.items || (works.length ? works.map(function(w) {
      return { tag: (w.type || 'Series') + (w.location ? ' &middot; ' + w.location : ''), title: w.title || 'Untitled', description: w.description || '' };
    }) : defaultItems);
    var list = items.map(function(item, i) {
      return '<li data-testid="featured-item-' + (i+1) + '">' +
        '<span class="al-cn">No. ' + (i + 1) + '</span>' +
        '<h3>' + (item.title || '') + '</h3>' +
        (item.tag ? '<p class="al-cs">' + item.tag + '</p>' : '') +
        (item.description ? '<p>' + item.description + '</p>' : '') +
      '</li>';
    }).join('');
    return '<section class="al-night" data-testid="blk-featured-' + id + '"><div class="al-night-in">' +
      '<span class="al-moon" aria-hidden="true">' + BlockRenderer.SIGNS[1] + '</span>' +
      (d.eyebrow ? '<p class="al-for">' + d.eyebrow + '</p>' : '') +
      '<h2 class="al-h2">' + (d.heading || '') + '</h2>' +
      '<ol class="al-chapters al-chapters--night" id="featuredList" data-testid="featured-list">' + list + '</ol>' +
    '</div></section>';
  },

  /* ---------- the approach: numbered like chapters ---------- */
  render_process_grid: function(d, state, id) {
    var items = (d.items || []).map(function(item, i) {
      return '<li><span class="al-cn">No. ' + (i + 1) + '</span><h3>' + (item.title || '') + '</h3><p>' + (item.body || '') + '</p></li>';
    }).join('');
    return '<section class="al-ch" data-testid="blk-process-' + id + '">' +
      (d.eyebrow ? '<p class="al-for">' + d.eyebrow + '</p>' : '') +
      '<h2 class="al-h2">' + (d.heading || '') + '</h2>' +
      '<ol class="al-chapters">' + items + '</ol>' +
    '</section>';
  },

  render_callout: function(d, state, id) {
    return '<section class="al-ch" data-testid="blk-callout-' + id + '"><div class="al-trailhead">' +
      (d.eyebrow ? '<p class="al-for">' + d.eyebrow + '</p>' : '') +
      '<h3>' + (d.title || '') + '</h3>' +
      (d.subtitle ? '<p class="al-cs">' + d.subtitle + '</p>' : '') +
      (d.body ? '<p>' + d.body + '</p>' : '') +
      (d.ctaText ? '<p><a href="' + (d.ctaUrl || '#') + '" class="al-aside" data-testid="link-callout-' + id + '">' + d.ctaText + '</a></p>' : '') +
    '</div></section>';
  },

  /* ---------- services: calendar entries with a sign ---------- */
  render_services_grid: function(d, state, id) {
    var items = (d.items || []).map(function(item, i) {
      var trail = item.title === 'Trail and Lens';
      var title = trail ? '<a href="https://findthenextpath.com/ways-in">' + (item.title || '') + '</a>' : (item.title || '');
      return '<li class="al-entry' + (i === 0 ? ' al-entry--feature' : '') + '">' +
        '<span class="al-sign" aria-hidden="true">' + BlockRenderer.SIGNS[i % 3] + '</span>' +
        '<h3>' + title + '</h3>' +
        '<p>' + (item.body || '') + '</p>' +
        (item.price ? '<p class="al-price">' + item.price + '</p>' : '') +
      '</li>';
    }).join('');
    return '<section class="al-ch" data-testid="blk-services-' + id + '">' +
      (d.eyebrow ? '<p class="al-for">' + d.eyebrow + '</p>' : '') +
      '<h2 class="al-h2">' + (d.heading || '') + '</h2>' +
      '<ol class="al-calendar">' + items + '</ol>' +
    '</section>';
  },

  /* ---------- the sign-up page ---------- */
  render_newsletter: function(d, state, id) {
    var fid = 'nl-' + (id || 'x');
    var vow = String(d.heading || '').split(/<br\s*\/?>/i).filter(function(s) { return s.trim(); })
      .map(function(s) { return '<p>' + s.trim() + '</p>'; }).join(' ');
    return '<section class="al-ch al-signup" data-testid="blk-newsletter-' + id + '">' +
      (d.eyebrow ? '<p class="al-for">' + d.eyebrow + '</p>' : '') +
      '<div class="al-vow">' + vow + '</div>' +
      (d.body ? '<p>' + d.body + '</p>' : '') +
      '<form class="nl-form al-form" data-testid="form-newsletter" onsubmit="return false">' +
        '<label for="' + fid + '">Email</label>' +
        '<input class="nl-input" id="' + fid + '" type="email" autocomplete="email" placeholder="' + (d.placeholder || 'your@email.com') + '" data-testid="input-newsletter-email" />' +
        '<button class="nl-btn al-btn" type="submit" data-testid="btn-newsletter-submit">' + (d.buttonText || 'Subscribe') + '</button>' +
      '</form>' +
    '</section>';
  },

  render_quote: function(d, state, id) {
    return '<section class="al-ch" data-testid="blk-quote-' + id + '">' +
      '<blockquote class="al-bq"><p class="al-maxim">&ldquo;' + (d.text || '') + '&rdquo;</p></blockquote>' +
      (d.attribution ? '<p class="al-cs al-center">' + d.attribution + '</p>' : '') +
    '</section>';
  },

  render_stats_bar: function(d, state, id) {
    var items = (d.items || []).map(function(item, i) {
      return '<div><dt data-testid="text-stat-' + i + '">' + (item.value || '') + '</dt><dd>' + (item.label || '') + '</dd></div>';
    }).join('');
    return '<section class="al-ch" data-testid="blk-stats-' + id + '"><dl class="al-stats">' + items + '</dl></section>';
  },

  render_image_text: function(d, state, id) {
    var src = BlockRenderer.url(d.imageId, 'cover');
    return '<section class="al-ch" data-testid="blk-image-text-' + id + '">' +
      BlockRenderer.plate(src, BlockRenderer.strip(d.heading), 'al-plate--wide') +
      (d.heading ? '<h2 class="al-h2">' + d.heading + '</h2>' : '') +
      (d.body ? '<p>' + d.body + '</p>' : '') +
    '</section>';
  },

  render_photo_grid: function(d, state, id) {
    var cols = Math.min(d.columns || 3, 3);
    var items = (d.photos || []).map(function(pid, i) {
      var src = BlockRenderer.url(pid, 'cover');
      return src ? '<li data-testid="photo-' + i + '">' + BlockRenderer.plate(src, '') + '</li>' : '';
    }).join('');
    return '<section class="al-ch al-ch--wide" data-testid="blk-photo-grid-' + id + '"><ol class="al-plates al-plates--' + cols + '">' + items + '</ol></section>';
  },

  render_purpose_quote: function(d, state, id) {
    return '<section class="al-ch" data-testid="blk-purpose-' + id + '"><blockquote class="al-bq"><p class="al-maxim">' + (d.text || '') + '</p></blockquote></section>';
  },

  render_back_link: function(d, state, id) {
    return '<p class="al-ch al-center al-back"><a href="' + (d.url || '/') + '" class="al-aside" data-testid="link-back-' + id + '">' + (d.text || 'Return Home') + '</a></p>';
  },

  render_details_list: function(d, state, id) {
    var items = (d.items || []).map(function(item, i) { return '<li data-testid="text-detail-' + i + '">' + item + '</li>'; }).join('');
    return '<section class="al-ch" data-testid="blk-details-' + id + '"><ul class="al-signs al-signs--one">' + items + '</ul></section>';
  },

  render_badge: function(d, state, id) {
    return '<p class="al-ch al-center"><span class="al-stamp" data-testid="blk-badge-' + id + '">' + (d.text || '') + '</span></p>';
  },

  render_email_link: function(d, state, id) {
    return '<p class="al-ch al-center"><a href="mailto:' + (d.email || '') + '" class="al-email" data-testid="link-email-' + id + '">' + (d.email || '') + '</a></p>';
  },

  /* ---------- portfolio ---------- */
  render_portfolio_statement: function(d, state, id) {
    return '<section class="al-ch al-title" data-testid="blk-pf-stmt-' + id + '">' +
      '<p class="al-for">' + (d.eyebrow || 'Artist Statement') + '</p>' +
      '<h1 class="al-h1">' + (d.title || '') + '</h1>' +
      (d.byline ? '<p class="al-cs">' + d.byline + '</p>' : '') +
      '<div class="al-t-body al-article">' +
        (d.quote ? '<p class="al-lead">' + d.quote + '</p>' : '') +
        (d.body || '') +
        (d.signature ? '<p class="al-closing">' + d.signature + '</p>' : '') +
      '</div>' +
    '</section>';
  },

  render_gear_strip: function(d, state, id) {
    var items = (d.items || []).map(function(item) { return '<li>' + (item || '') + '</li>'; }).join('');
    return '<section class="al-night al-night--short" data-testid="blk-gear-' + id + '"><div class="al-night-in">' +
      '<p class="al-for">' + (d.label || 'System') + '</p><ul class="al-signs">' + items + '</ul></div></section>';
  },

  render_work_block: function(d, state, id) {
    var works = (state && state.portfolioWorks) || [];
    var idx = d.workIndex !== undefined ? d.workIndex : -1;
    var mode = d.mode || 'auto';
    if (mode === 'auto') {
      return '<div class="al-works" data-testid="blk-works-' + id + '">' +
        works.map(function(w, i) { return (i ? BlockRenderer.RULE : '') + BlockRenderer._renderSingleWork(w, i, id, state); }).join('') + '</div>';
    }
    var w = works[idx];
    if (!w) return '';
    return '<div class="al-works" data-testid="blk-work-' + id + '">' + BlockRenderer._renderSingleWork(w, idx, id, state) + '</div>';
  },

  _renderSingleWork: function(w, i, id, state) {
    var e = BlockRenderer.esc;
    var src = BlockRenderer.url(BlockRenderer.workCover(w), 'hero');
    var galCount = (w.galleries || []).length;
    var rows = '';
    if (w.camera) rows += '<div><dt>Camera</dt><dd>' + e(w.camera) + '</dd></div>';
    if (w.location) rows += '<div><dt>Location</dt><dd>' + e(w.location) + '</dd></div>';
    if (w.format) rows += '<div><dt>Format</dt><dd>' + e(w.format) + '</dd></div>';
    if (rows && galCount) rows += '<div><dt>Series</dt><dd>' + galCount + ' galler' + (galCount === 1 ? 'y' : 'ies') + '</dd></div>';
    return '<section class="al-ch al-work">' +
      BlockRenderer.plate(src, w.title, 'al-plate--wide') +
      '<span class="al-cn al-center">No. ' + (i + 1) + ' &middot; ' + e(w.type || 'Series') + '</span>' +
      '<h2 class="al-h2">' + e(w.title || '') + '</h2>' +
      (w.subtitle ? '<p class="al-cs al-center">' + e(w.subtitle) + '</p>' : '') +
      (w.description ? '<p>' + e(w.description) + '</p>' : '') +
      (rows ? '<dl class="al-specs">' + rows + '</dl>' : '') +
      '<p class="al-center"><a href="/pages/galleries.html?work=' + (w.id || '') + '" class="al-btn" data-testid="link-work-' + (w.id || i) + '">View Galleries</a></p>' +
    '</section>';
  },

  render_inquiry: function(d, state, id) {
    return '<section class="al-ch" data-testid="blk-inquiry-' + id + '"><div class="al-trailhead">' +
      (d.eyebrow ? '<p class="al-for">' + d.eyebrow + '</p>' : '') +
      '<h3>' + (d.title || '') + '</h3>' +
      (d.subtitle ? '<p>' + d.subtitle + '</p>' : '') +
      (d.ctaUrl ? '<p><a href="' + d.ctaUrl + '" class="al-btn">' + (d.ctaText || 'Get in Touch') + '</a></p>' : '') +
      (d.note ? '<p class="al-cs">' + d.note + '</p>' : '') +
    '</div></section>';
  },

  render_curated_grid: function(d, state, id) {
    var photos = d.photos || [];
    if (!photos.length) {
      return '<section class="al-ch" data-testid="blk-curated-' + id + '"><p class="al-cs al-center">Curated images will appear here once selected in the admin panel.</p></section>';
    }
    var tiles = photos.map(function(p, i) {
      var assetId = typeof p === 'string' ? p : p.assetId;
      var caption = (typeof p === 'object' && p.caption) ? p.caption : '';
      var link = '';
      if (typeof p === 'object' && p.workId) {
        link = '/pages/galleries.html?work=' + encodeURIComponent(p.workId);
        if (p.galleryId) link += '&gallery=' + encodeURIComponent(p.galleryId);
      }
      var src = BlockRenderer.url(assetId, 'cover');
      var inner = BlockRenderer.plate(src, caption, '', caption ? BlockRenderer.esc(caption) : '');
      return '<li class="' + ((i === 0 || i % 5 === 0) ? 'al-span' : '') + '" data-testid="curated-tile-' + i + '">' +
        (link ? '<a class="al-plate-link" href="' + link + '">' + inner + '</a>' : inner) + '</li>';
    }).join('');
    return '<section class="al-ch al-ch--wide" data-testid="blk-curated-' + id + '">' +
      (d.eyebrow ? '<p class="al-for">' + d.eyebrow + '</p>' : '') +
      (d.heading ? '<h2 class="al-h2">' + d.heading + '</h2>' : '') +
      '<ol class="al-plates al-plates--2">' + tiles + '</ol>' +
    '</section>';
  },
};

/* The Almanac has one motion moment per page (the title photograph prints in), so content does not fade in.
   Kept so pages that call it still work, and so anything marked data-reveal shows at once. */
BlockRenderer.initReveals = function() {
  document.querySelectorAll('[data-reveal]').forEach(function(el) { el.classList.add('revealed'); el.style.opacity = ''; el.style.transform = ''; });
};

BlockRenderer.defaultBlocks = function(pageSlug) {
  var defaults = BlockRenderer.PAGE_DEFAULTS[pageSlug];
  return defaults ? JSON.parse(JSON.stringify(defaults)) : [];
};

BlockRenderer.PAGE_DEFAULTS = {
  home: [
    { id:'h1', type:'hero', data:{ variant:'wordmark', tagline:'Beyond the Daydream', eyebrow:'Fine Art Landscape Photography', scrollText:'Enter' } },
    { id:'h2', type:'text', data:{ variant:'default', eyebrow:'The Vision', heading:'The arch frames what lies beyond.<br>Every image is a gateway.', body:'Most of us spend our lives just outside the frame, scrolling past the image, saving it for later, never quite arriving. I started chasing the places that couldn&rsquo;t be scrolled past.\n\nPhotography is where light becomes language and landscape becomes mirror. The most honest photographs aren&rsquo;t taken. They&rsquo;re waited for. Cold mornings, uncertain skies, the moment you raise the camera toward impossible light and believe something is there before you can see it.', ctaText:'Read the Full Statement', ctaUrl:'/pages/about.html' } },
    { id:'h3', type:'divider', data:{} },
    { id:'h4', type:'collections-grid', data:{ heading:'Four bodies of work.<br>One way of seeing.', ctaText:'View All', ctaUrl:'/pages/galleries.html' } },
    { id:'h5', type:'featured-list', data:{ eyebrow:'Signature Projects', heading:'Work that required commitment to earn.' } },
    { id:'h6', type:'divider', data:{} },
    { id:'h7', type:'process-grid', data:{ eyebrow:'The Approach', heading:'How the photographs get made.', items:[
      { title:'Research &amp; Arrival', body:'Locations are studied before they&rsquo;re visited. Weather patterns, golden hour windows, seasonal light. The expedition plan is built around the image, not the schedule. Arriving prepared means arriving open.' },
      { title:'Medium Format Patience', body:'The GFX system doesn&rsquo;t reward spray-and-pray. 102 megapixels asks you to slow down, choose your moment, and mean it. Technical mastery is what frees you to respond to what you couldn&rsquo;t plan for.' },
      { title:'The Wait', body:'The honest photograph isn&rsquo;t taken. It&rsquo;s waited for. Sometimes that means three hours in the cold. Sometimes it means coming back on the fifth day. The image that earns its place always knew you were willing to wait.' }
    ] } },
    { id:'h8', type:'callout', data:{ eyebrow:'MAY 2026 · GUADALUPE MOUNTAINS, TEXAS', title:'The Hope Hike', body:'Ten hikers. Three days. One summit at the top of Texas. Guided by resilience speaker Tia Banks and documented through the lens of The Infinite Arch.', ctaText:'See the story', ctaUrl:'/pages/hope-hike.html' } },
    { id:'h9', type:'services-grid', data:{ eyebrow:'Services', heading:'Ways to work together.', items:[
      { title:'Fine Art Prints', body:'Museum-quality archival prints from the expedition collections. Limited editions with certificates of authenticity. Sizes from 16&times;20 to 40&times;60 on premium papers.', price:'From $450 &middot; Worldwide shipping' },
      { title:'Commission Work', body:'Custom landscape and architectural photography for commercial clients, publications, and private collectors. Each project begins with a conversation about what you&rsquo;re actually trying to say.', price:'From $2,500 &middot; Custom quotes' },
      { title:'Trail and Lens', body:'Half-day photo hikes about learning to see again, run with The Next Path. Small groups, any camera.', price:'FROM $150 · SPRING 2027' }
    ] } },
    { id:'h10', type:'newsletter', data:{ eyebrow:'Stay Connected', heading:'New work. Expedition updates.<br>Nothing you didn&rsquo;t ask for.', body:'Monthly dispatches from the field: new collections, Hope Hike news, and early access to limited edition print releases.', placeholder:'your@email.com' } },
    { id:'h11', type:'quote', data:{ text:'Beautiful things don&rsquo;t ask for attention.', attribution:'Sean O&rsquo;Connell' } }
  ],

  about: [
    { id:'a1', type:'hero', data:{ variant:'masthead', tagline:'Beyond the Daydream', label:'Artist Statement &nbsp;&middot;&nbsp; Fine Art Landscape Photography' } },
    { id:'a2', type:'text', data:{ variant:'pull-quote', line1:'Most of us spend our lives just outside the frame.', line2:'We scroll past the image, save it for later, and move on. The daydream is the beautiful moment we never quite inhabit.' } },
    { id:'a3', type:'divider', data:{} },
    { id:'a4', type:'text', data:{ variant:'article', body:'<p>I started chasing the places that couldn\u2019t be scrolled past.</p><p>The Infinite Arch is built on a belief that the most honest photographs aren\u2019t taken. They\u2019re <em>waited for</em>. They come to the photographer who arrives early, stays late, and returns when the light changes. Who understands that the arch in the rock and the arch of a life are describing the same passage: a threshold between what was and what\u2019s possible.</p><p>I shoot with Fujifilm\u2019s GFX medium format system because the format demands presence. You can\u2019t spray and pray at 102 megapixels. You choose your moment, and you mean it. My kit is the GFX 100RF, the GFX 50R, the X-E5, and a Konica Hexar, each one chosen for what it sees, not what it proves.</p><p>This is photography as contemplation. Landscape as mirror. Light as metaphor.</p><p>Sean O\u2019Connell didn\u2019t say <em>number 25 is technically perfect</em> or <em>compositionally superior</em>. He said it was the quintessence of life. The difference matters to me. He was talking about the photograph that captured something true, not flawless, but undeniably alive. That\u2019s the standard I\u2019m chasing. Not the image that impresses, but the one that\u2019s irreplaceable. The one I had to be cold for, had to wait for, had to raise the camera toward the impossible light and believe something was there before I could see it. This is what I came for. This is the quintessence of life.</p>', closing:'Welcome to the other side of the daydream. The next path starts here.' } },
    { id:'a5', type:'quote', data:{ text:"To see the world, things dangerous to come to, to see behind walls, to draw closer, to find each other, and to feel. That is the purpose of life.", attribution:'The motto of Life magazine, and the heart of The Secret Life of Walter Mitty' } }
  ],

  prints: [
    { id:'p1', type:'hero', data:{ variant:'centered', eyebrow:'The Infinite Arch', title:'Prints', subtitle:'Coming Soon', body:'Museum-quality archival prints, hand-finished and signed. Each edition is produced in limited runs with meticulous attention to tonal accuracy.' } },
    { id:'p2', type:'details-list', data:{ items:['Archival Pigment on Cotton Rag', 'Limited Editions &middot; Signed &amp; Numbered', 'Custom Framing Available'] } },
    { id:'p3', type:'badge', data:{ text:'Launching 2026' } },
    { id:'p4', type:'back-link', data:{ url:'/', text:'Return Home' } }
  ],

  'hope-hike': [
    { id:'hh1', type:'hero', data:{ variant:'centered', eyebrow:'MAY 2026 · GUADALUPE MOUNTAINS, TEXAS', title:'The Hope Hike', body:'Ten hikers. Three days. One summit at the top of Texas. Guided by resilience speaker Tia Banks and documented through the lens of The Infinite Arch.' } },
    { id:'hh2', type:'stats-bar', data:{ items:[{ value:'8,751\'', label:'Summit Elevation' }, { value:'3', label:'Days' }, { value:'&infin;', label:'Purpose' }] } },
    { id:'hh3', type:'purpose-quote', data:{ text:'\u201CThe summit is not the destination. It\u2019s the proof that you kept going.\u201D' } },
    { id:'hh4', type:'back-link', data:{ url:'/', text:'Return Home' } }
  ],

  portfolio: [
    { id:'pf1', type:'portfolio-statement', data:{
      eyebrow:'Artist Statement',
      title:'The photograph isn\u2019t made. It\u2019s waited for.',
      byline:'Randy Allen &nbsp;&middot;&nbsp; <strong>The Infinite Arch</strong> &nbsp;&middot;&nbsp; Fine Art Landscape Photography',
      quote:'\u201CThe most honest photographs aren\u2019t taken. They\u2019re waited for. They come to the photographer who arrives early, stays late, and returns when the light changes.\u201D',
      body:'<p>The Infinite Arch takes its name from two things at once: the natural arch in rock and the arch of a human life. Both describe the same passage: a threshold between what was and what\u2019s possible.</p><p>I shoot with Fujifilm\u2019s GFX medium format system because 102 megapixels demands intention. Every frame is a choice. Every trip into the field is a commitment to be present for whatever the light decides to do.</p><p>This work is landscape as contemplation. The camera is the last step in a process that begins with arriving, waiting, and being willing to return. The image is the record of that patience.</p>',
      signature:'Beyond the Daydream'
    } },
    { id:'pf2', type:'gear-strip', data:{
      label:'System',
      items:['Fujifilm GFX 100S II','GF 32\u201364mm f/4','GF 100\u2013200mm f/5.6','Fujifilm X-E5','Instax Mini Evo','Capture One']
    } },
    { id:'pf3', type:'curated-grid', data:{ eyebrow:'Selected Work', heading:'Images from the field.', photos:[] } },
    { id:'pf4', type:'work-block', data:{ mode:'auto' } },
    { id:'pf5', type:'inquiry', data:{
      eyebrow:'Original Fine Art Prints',
      title:'Every print is a<br>limited edition.',
      subtitle:'Archival pigment on Hahnem\u00FChle Fine Art paper. Each print is signed, numbered, and produced from the original GFX 102-megapixel file.',
      ctaText:'Begin a Conversation',
      ctaUrl:'mailto:sayhello@theinfinitearch.com?subject=Print Inquiry',
      note:'All series available &nbsp;&middot;&nbsp; Custom sizes on request'
    } }
  ],

  contact: [
    { id:'c1', type:'hero', data:{ variant:'centered', eyebrow:'The Infinite Arch', title:'Contact', subtitle:'Let\u2019s talk about light', body:'For print inquiries, collaboration proposals, licensing, or simply to say hello, reach out below.' } },
    { id:'c2', type:'email-link', data:{ email:'hello@theinfinitearch.com' } },
    { id:'c3', type:'back-link', data:{ url:'/', text:'Return Home' } }
  ]
};
