#!/usr/bin/env node
/**
 * Xuất toàn bộ website thành HTML tĩnh trong thư mục dist/.
 * Dùng khi gói hosting không chạy được Node.js (gói Shared/Premium của Hostinger):
 * chỉ cần upload nội dung dist/ vào public_html.
 * Vercel cũng chạy lệnh này rồi đăng thư mục dist/ (xem vercel.json).
 *
 *   npm run build
 */
const fs = require('fs');
const path = require('path');
const app = require('../src/app');
const site = require('../src/site');
const redirects = require('../src/redirects');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const pages = [
  '/', '/gioi-thieu/', '/san-pham/', '/tin-tuc/', '/lien-he/',
  ...site.categories.map((c) => `/danh-muc-san-pham/${c.slug}/`),
  ...site.products.map((p) => `/san-pham/${p.slug}/`),
  ...site.news.map((n) => `/${n.slug}/`),
];

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, entry.name);
    const b = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(a, b);
    else fs.copyFileSync(a, b);
  }
}

function htaccess() {
  return [
    '# Tạo tự động bởi scripts/build-static.js',
    'Options -Indexes',
    'DirectoryIndex index.html',
    'ErrorDocument 404 /404.html',
    '',
    '<IfModule mod_rewrite.c>',
    'RewriteEngine On',
    '# Bắt buộc HTTPS',
    'RewriteCond %{HTTPS} off',
    'RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]',
    '# Bỏ www',
    'RewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]',
    'RewriteRule ^ https://%1%{REQUEST_URI} [L,R=301]',
    '# Đường dẫn cũ của WordPress',
    ...redirects.map(([from, to]) => `RewriteRule ^${from.slice(1).replace(/\/$/, '')}/?$ ${to} [L,R=301]`),
    '</IfModule>',
    '',
    '<IfModule mod_expires.c>',
    'ExpiresActive On',
    'ExpiresByType text/css "access plus 7 days"',
    'ExpiresByType application/javascript "access plus 7 days"',
    'ExpiresByType image/jpeg "access plus 30 days"',
    'ExpiresByType image/png "access plus 30 days"',
    'ExpiresByType image/webp "access plus 30 days"',
    'ExpiresByType image/svg+xml "access plus 30 days"',
    '</IfModule>',
    '',
  ].join('\n');
}

/** vercel.json: cấu hình cho Vercel, chuyển hướng lấy từ src/redirects.js để luôn khớp với .htaccess. */
function vercelConfig() {
  return {
    $comment: 'Tạo tự động bởi scripts/build-static.js – sửa chuyển hướng trong src/redirects.js',
    framework: null,
    buildCommand: 'npm run build',
    outputDirectory: 'dist',
    trailingSlash: true,
    // Mỗi link cũ ghi cả dạng có và không có dấu "/" cuối cho chắc khớp.
    redirects: redirects.flatMap(([from, to]) => [from.replace(/\/$/, ''), from].map((source) => ({ source, destination: to, permanent: true }))),
    headers: [
      { source: '/(css|js)/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
      { source: '/images/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] },
    ],
  };
}

(async () => {
  // Trên máy: cập nhật vercel.json (Vercel đọc file này trước khi build nên phải commit kèm).
  if (!process.env.VERCEL) fs.writeFileSync(path.join(ROOT, 'vercel.json'), JSON.stringify(vercelConfig(), null, 2) + '\n');
  fs.rmSync(DIST, { recursive: true, force: true });
  copyDir(path.join(ROOT, 'public'), DIST);

  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = async (url, expect = 200) => {
    const res = await fetch(base + url, { redirect: 'manual' });
    if (res.status !== expect) throw new Error(`${url} trả về ${res.status}`);
    return res.text();
  };

  try {
    for (const page of pages) {
      const out = path.join(DIST, page, 'index.html');
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, await get(page));
    }
    fs.writeFileSync(path.join(DIST, '404.html'), await get('/khong-ton-tai/', 404));
    fs.writeFileSync(path.join(DIST, 'sitemap.xml'), await get('/sitemap.xml'));
    fs.writeFileSync(path.join(DIST, 'robots.txt'), await get('/robots.txt'));
    fs.writeFileSync(path.join(DIST, '.htaccess'), htaccess());
    console.log(`Đã xuất ${pages.length} trang vào dist/`);
  } finally {
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
