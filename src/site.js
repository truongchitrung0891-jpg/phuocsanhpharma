// Nạp dữ liệu từ data/*.json và các hàm tiện ích dùng chung cho giao diện.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const read = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', name), 'utf8'));

const company = read('company.json');
const categories = read('categories.json');
const concerns = read('concerns.json');
const news = read('news.json');

/** Ảnh có trong public/ thì dùng, chưa có thì giao diện vẽ hộp thuốc minh họa. */
const imageIfExists = (url) => (url && fs.existsSync(path.join(PUBLIC, url)) ? url : null);

/** Ảnh sản phẩm: <slug>.jpg là ảnh chính, thêm <slug>-2.jpg, <slug>-3.jpg… cho bộ ảnh. */
const productImages = (slug) => {
  const list = [];
  for (let i = 1; i <= 6; i++) {
    const url = imageIfExists(`/images/san-pham/${slug}${i === 1 ? '' : `-${i}`}.jpg`);
    if (url) list.push(asset(url)); else if (i > 1) break; // asset(): thêm ?v= để ảnh thay mới không bị cache cũ
  }
  return list;
};

const products = read('products.json').map((p) => ({
  ...p,
  images: productImages(p.slug),
  image: productImages(p.slug)[0] || null,
  categoryName: (categories.find((c) => c.slug === p.category) || {}).name || '',
}));
news.forEach((n) => { n.image = imageIfExists(n.image); });

/** 0911748758 -> "0911 748 758"; 02723850114 -> "0272 3850 114" */
function formatPhone(p) {
  const d = String(p).replace(/\D/g, '');
  if (d.length === 10) return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  if (d.length === 11) return `${d.slice(0, 4)} ${d.slice(4, 8)} ${d.slice(8)}`;
  return p;
}

/** Bỏ dấu để tìm kiếm: "Kim Tiền Thảo" -> "kim tien thao" */
const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

function formatDate(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

const contact = {
  tel: `tel:${company.salesPhone}`,
  telLabel: formatPhone(company.salesPhone),
  officeTel: `tel:${company.officePhone}`,
  officeLabel: formatPhone(company.officePhone),
  zalo: `https://zalo.me/${company.zalo}`,
  messenger: company.messenger,
  facebook: company.facebook,
  mapEmbed: `https://maps.google.com/maps?q=${encodeURIComponent(company.address)}&z=15&output=embed`,
  mapLink: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(company.address)}`,
};

const nav = [
  { href: '/', label: 'Trang chủ' },
  { href: '/gioi-thieu/', label: 'Giới thiệu' },
  { href: '/san-pham/', label: 'Sản phẩm' },
  { href: '/tin-tuc/', label: 'Tin tức' },
  { href: '/lien-he/', label: 'Liên hệ' },
];

/** Ngắt tên sản phẩm thành các dòng ngắn để vẽ lên hộp thuốc minh họa. */
function wrapName(name, max = 11) {
  const lines = [];
  for (const word of name.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + word).length <= max) lines[lines.length - 1] = last + ' ' + word;
    else lines.push(word);
  }
  return lines;
}

/** Sản phẩm liên quan: cùng nhóm nhu cầu trước, rồi cùng dạng bào chế. */
function related(product, n = 4) {
  const score = (p) => p.concerns.filter((c) => product.concerns.includes(c)).length * 2 + (p.category === product.category ? 1 : 0);
  return products
    .filter((p) => p.id !== product.id)
    .map((p) => ({ p, s: score(p) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map((x) => x.p);
}

/** Số phiên bản theo thời điểm sửa file, để trình duyệt tải lại CSS/JS mới sau mỗi lần cập nhật. */
function asset(url) {
  try {
    return `${url}?v=${Math.floor(fs.statSync(path.join(PUBLIC, url)).mtimeMs / 1000).toString(36)}`;
  } catch {
    return url;
  }
}

/** Banner trang chủ: sửa danh sách trong data/banners.json, ảnh đặt trong public/images/banner/. */
const banners = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'banners.json'), 'utf8'))
  .filter((b) => fs.existsSync(path.join(PUBLIC, b.image)));

module.exports = { asset, banners, company, categories, concerns, products, news, contact, nav, formatPhone, formatDate, fold, related, wrapName };
