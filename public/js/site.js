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
