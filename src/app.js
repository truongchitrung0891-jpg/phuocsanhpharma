const path = require('path');
const express = require('express');
const compression = require('compression');
const site = require('./site');
const redirects = require('./redirects');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));
app.disable('x-powered-by');
app.use(compression());

app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '7d', index: false }));

// Giữ dấu "/" cuối đường dẫn giống web WordPress cũ, để link cũ trên Google không đổi.
app.use((req, res, next) => {
  const [p, q] = req.originalUrl.split('?');
  if (req.method === 'GET' && !p.endsWith('/') && !path.extname(p)) {
    return res.redirect(301, p + '/' + (q ? '?' + q : ''));
  }
  next();
});

for (const [from, to] of redirects) app.get(from, (req, res) => res.redirect(301, to));

// Biến dùng chung cho mọi trang.
app.use((req, res, next) => {
  Object.assign(res.locals, site, {
    path: req.path,
    canonical: site.company.siteUrl + req.path,
    title: null,
    description: site.company.intro,
    ogImage: null,
  });
  next();
});

app.get('/', (req, res) => {
  res.render('home', { featured: site.products.slice(0, 8) });
});

app.get('/gioi-thieu/', (req, res) => {
  res.render('about', { title: 'Giới thiệu', description: `Câu chuyện của ${site.company.shortName} từ nhà thuốc Phước Sanh Đường năm 1952 đến nhà máy đạt chuẩn GMP-WHO.` });
});

app.get('/san-pham/', (req, res) => {
  res.render('products', {
    title: 'Sản phẩm',
    description: `${site.products.length} sản phẩm thuốc y học cổ truyền nhãn hiệu Thùng Đỏ: viên nang, viên hoàn, thuốc siro dạng lỏng.`,
    list: site.products,
    activeCategory: null,
  });
});

app.get('/danh-muc-san-pham/:cat/', (req, res, next) => {
  const cat = site.categories.find((c) => c.slug === req.params.cat);
  if (!cat) return next();
  res.render('products', {
    title: cat.name,
    description: `Các sản phẩm dạng ${cat.name.toLowerCase()} của ${site.company.shortName}.`,
    list: site.products.filter((p) => p.category === cat.slug),
    activeCategory: cat,
  });
});

app.get('/san-pham/:slug/', (req, res, next) => {
  const product = site.products.find((p) => p.slug === req.params.slug);
  if (!product) return next();
  res.render('product', {
    title: `${product.name}${product.category !== 'vien-nang' ? ` (${product.categoryName.toLowerCase()})` : ''}`,
    description: `${product.name}: ${product.summary.replace(/\.+$/, "")}. Sản phẩm của ${site.company.shortName}, nhãn hiệu Thùng Đỏ.`,
    ogImage: product.image,
    product,
    relatedProducts: site.related(product),
  });
});

app.get('/tin-tuc/', (req, res) => {
  res.render('news', { title: 'Tin tức', description: `Tin tức và hoạt động của ${site.company.shortName}.` });
});

app.get('/lien-he/', (req, res) => {
  res.render('contact', { title: 'Liên hệ', description: `Gọi ${site.contact.telLabel} để được tư vấn sản phẩm Phước Sanh. Địa chỉ: ${site.company.address}.` });
});

app.get('/sitemap.xml', (req, res) => {
  const urls = ['/', '/gioi-thieu/', '/san-pham/', '/tin-tuc/', '/lien-he/',
    ...site.categories.map((c) => `/danh-muc-san-pham/${c.slug}/`),
    ...site.products.map((p) => `/san-pham/${p.slug}/`),
    ...site.news.map((n) => `/${n.slug}/`)];
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${site.company.siteUrl}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
});

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${site.company.siteUrl}/sitemap.xml\n`);
});

// Bài viết cũ của WordPress nằm ngay dưới tên miền: /ten-bai-viet/
app.get('/:slug/', (req, res, next) => {
  const article = site.news.find((n) => n.slug === req.params.slug);
  if (!article) return next();
  res.render('article', { title: article.title, description: article.summary, ogImage: article.image, article });
});

app.use((req, res) => {
  res.status(404).render('404', { title: 'Không tìm thấy trang' });
});

module.exports = app;
