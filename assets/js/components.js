/*
 * Shared masthead and footer, Almanac edition (same look as findthenextpath.com).
 * Masthead: cream, sticky, a 1px ink rule under it, the arch mark, Fell links, the last link in ember,
 * a 44px menu button under 1080px. Footer (the back page): the diamond rule, the line, the colophon,
 * the quote between two rules, the links, the credit.
 * Class hooks used by tia.js (.tia-nav, .nav-links, .nav-hamburger, .nav-mobile) are kept.
 */
(function() {

  var state = null;
  try {
    var raw = localStorage.getItem('tia_admin');
    if (raw) state = JSON.parse(raw);
  } catch(e) {}

  var nav = state && state.navigation ? state.navigation.filter(function(n){ return n.visible !== false; }) : null;
  var ss = state && state.siteSettings ? state.siteSettings : null;
  if (!nav || !nav.length) {
    nav = [
      { label: 'Home', href: '/' }, { label: 'Portfolio', href: '/pages/portfolio.html' },
      { label: 'Galleries', href: '/pages/galleries.html' }, { label: 'About', href: '/pages/about.html' },
      { label: 'Prints', href: '/pages/prints.html' },
      { label: 'Contact', href: '/pages/contact.html' }
    ];
  }

  /* The arch mark: a solid forest arch with the path carrying on through it as a dashed orange line. */
  var MARK = '<svg class="al-mark" aria-hidden="true" focusable="false" viewBox="0 0 30 36" fill="none">' +
    '<path d="M3 34.5 V15 C3 8 8.5 3 15 3 C21.5 3 27 8 27 15 V34.5" stroke="#15201A" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M15 34.5 V15" stroke="#E8833A" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 4"/></svg>';
  var RULE = '<div class="al-rule" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 16" focusable="false"><g fill="currentColor"><rect x="0" y="7" width="96" height="2"/><rect x="144" y="7" width="96" height="2"/><path d="M120 1 L127 8 L120 15 L113 8 Z"/><circle cx="104" cy="8" r="2.5"/><circle cx="136" cy="8" r="2.5"/></g></svg></div>';

  /* The Hope Hike moved to The Next Path (Nov 29 2026): a saved Hope Hike link now goes there. */
  nav = nav.map(function(n) {
    return /hope-hike/.test(n.href || '') ? { label: 'The Next Path', href: 'https://findthenextpath.com', visible: true } : n;
  });
  var last = nav.length - 1;
  var items = nav.map(function(item, i) {
    return '<li' + (i === last ? ' class="al-join"' : '') + '><a href="' + (item.href || '/') + '">' + (item.label || '') + '</a></li>';
  }).join('');

  var navHTML = '<a class="skip-link" href="#main-content">Skip to content</a>' +
    '<header class="tia-nav al-top">' +
      '<a href="/" class="al-brand" aria-label="The Infinite Arch: Home">' + MARK + '<span>The Infinite Arch</span></a>' +
      '<p class="al-tagline">Fine art landscape photography</p>' +
      '<nav class="al-nav" aria-label="Main navigation"><ul class="nav-links">' + items + '</ul></nav>' +
      '<button type="button" class="nav-hamburger al-menu" aria-label="Open navigation" aria-expanded="false" aria-controls="mobile-navigation"><span></span><span></span></button>' +
      '<nav class="nav-mobile al-mnav" id="mobile-navigation" aria-label="Mobile navigation" inert><ul>' + items + '</ul></nav>' +
    '</header>';

  var footerQuote = ss && ss.footerQuote ? ss.footerQuote : 'Beautiful things don’t ask for attention.';
  var footerAttr = ss && ss.footerAttr ? ss.footerAttr : 'Sean O’Connell';
  var footLinks = nav.filter(function(n) { return n.href !== '/'; }).map(function(item) {
    return '<li><a href="' + (item.href || '/') + '">' + (item.label || '') + '</a></li>';
  }).join('');

  var footerHTML = '<footer class="tia-footer al-foot"><div class="al-foot-in">' + RULE +
    '<p class="al-foot-brand">' + MARK + 'The Infinite Arch</p>' +
    '<p class="al-foot-line">Every arch opens onto another path.</p>' +
    '<p class="al-colophon">Fine Art Landscape Photography &middot; North Texas &middot; The World</p>' +
    '<div class="al-scope" role="note">' +
      '<p class="al-foot-quote">&ldquo;' + footerQuote + '&rdquo;</p>' +
      '<p class="al-colophon">' + footerAttr + '</p>' +
    '</div>' +
    '<nav aria-label="Footer" class="al-links"><ul>' + footLinks + '</ul></nav>' +
    '<p class="al-credit"><a href="https://findthenextpath.com" target="_blank" rel="noopener noreferrer">The Next Path, a sister project for men whose path changed</a></p>' +
    '<p class="al-colophon">&copy; ' + new Date().getFullYear() + ' The Infinite Arch</p>' +
  '</div></footer>';

  document.body.insertAdjacentHTML('afterbegin', navHTML);
  document.body.insertAdjacentHTML('beforeend', footerHTML);
  var main = document.querySelector('main, .page-content, .story-page');
  if (main) {
    main.id = main.id || 'main-content';
    if (main.tagName !== 'MAIN') main.setAttribute('role', 'main');
    main.setAttribute('tabindex', '-1');
    document.querySelector('.skip-link').href = '#' + main.id;
  }

  /* Close the menu on a tap outside it. */
  var btn = document.querySelector('.al-menu');
  document.addEventListener('pointerdown', function(e) {
    var top = document.querySelector('.al-top');
    if (top && !top.contains(e.target) && btn && btn.getAttribute('aria-expanded') === 'true') btn.click();
  });

})();
