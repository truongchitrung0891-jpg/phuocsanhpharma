// Menu trên điện thoại và bộ lọc sản phẩm. Trang vẫn dùng được khi tắt JavaScript.
(function () {
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('menu-chinh');
  if (toggle && nav) {
    var label = toggle.querySelector('span');
    var icon = toggle.querySelector('use');
    var setOpen = function (open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      label.textContent = open ? 'Đóng' : 'Menu';
      icon.setAttribute('href', open ? '#i-close' : '#i-menu');
    };
    toggle.addEventListener('click', function () { setOpen(!nav.classList.contains('is-open')); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
  }

  // Banner trượt trang chủ: vuốt, mũi tên, chấm; tự chuyển 6 giây, dừng khi rê chuột hoặc khi máy bật giảm chuyển động.
  var slider = document.querySelector('[data-slider]');
  if (slider) {
    var track = slider.querySelector('[data-track]');
    var dots = Array.prototype.slice.call(slider.querySelectorAll('[data-dot]'));
    var total = track.children.length;
    var current = 0;
    var go = function (i) {
      current = (i + total) % total;
      track.scrollTo({ left: current * track.clientWidth });
    };
    track.addEventListener('scroll', function () {
      var i = Math.round(track.scrollLeft / track.clientWidth);
      if (i === current && dots[i] && dots[i].hasAttribute('aria-current')) return;
      current = i;
      dots.forEach(function (d, n) { if (n === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    }, { passive: true });
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var timer = null;
    var start = function () { if (!reduce && total > 1 && !timer) timer = setInterval(function () { go(current + 1); }, 6000); };
    var stop = function () { clearInterval(timer); timer = null; };
    var pick = function (i) { stop(); go(i); start(); };
    dots.forEach(function (d, n) { d.addEventListener('click', function () { pick(n); }); });
    var prev = slider.querySelector('[data-prev]');
    var next = slider.querySelector('[data-next]');
    if (prev) prev.addEventListener('click', function () { pick(current - 1); });
    if (next) next.addEventListener('click', function () { pick(current + 1); });

    slider.addEventListener('mouseenter', stop);
    slider.addEventListener('mouseleave', start);
    slider.addEventListener('focusin', stop);
    slider.addEventListener('focusout', start);
    slider.addEventListener('touchstart', stop, { passive: true });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
    start();
  }

  // Bộ ảnh trang sản phẩm: bấm ảnh nhỏ để đổi ảnh lớn.
  var main = document.querySelector('[data-gallery-main] img');
  var thumbs = Array.prototype.slice.call(document.querySelectorAll('.thumb'));
  if (main && thumbs.length) {
    thumbs.forEach(function (t) {
      t.addEventListener('click', function () {
        main.src = t.getAttribute('data-src');
        thumbs.forEach(function (x) { if (x === t) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
      });
    });
  }

  var grid = document.querySelector('[data-grid]');
  var filters = document.querySelector('[data-filters]');
  if (!grid || !filters) return;

  var input = filters.querySelector('[data-search-input]');
  var chips = Array.prototype.slice.call(filters.querySelectorAll('[data-concern]'));
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.card'));
  var count = document.querySelector('[data-count]');
  var empty = document.querySelector('[data-empty]');

  var fold = function (s) {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
  };

  var params = new URLSearchParams(location.search);
  var concern = params.get('nhom') || '';
  if (!chips.some(function (c) { return c.dataset.concern === concern; })) concern = '';
  input.value = params.get('q') || '';

  function apply() {
    var words = fold(input.value).split(/\s+/).filter(Boolean);
    var shown = 0;
    cards.forEach(function (card) {
      var text = card.dataset.search;
      var ok = (!concern || card.dataset.concerns.split(' ').indexOf(concern) !== -1) &&
        words.every(function (w) { return text.indexOf(w) !== -1; });
      card.hidden = !ok;
      if (ok) shown++;
    });
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.concern === concern)); });
    count.textContent = shown + ' sản phẩm';
    empty.hidden = shown !== 0;

    var next = new URLSearchParams();
    if (concern) next.set('nhom', concern);
    if (input.value.trim()) next.set('q', input.value.trim());
    var qs = next.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
  }

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () { concern = chip.dataset.concern; apply(); });
  });
  input.addEventListener('input', apply);
  apply();
})();
