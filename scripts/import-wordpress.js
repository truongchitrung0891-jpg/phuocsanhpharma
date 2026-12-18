#!/usr/bin/env node
/**
 * Nhập dữ liệu từ bản sao lưu WordPress cũ (mysqldump .sql hoặc .sql.gz)
 * sang các file JSON trong thư mục data/.
 *
 *   node scripts/import-wordpress.js path/to/phuocsanhpha.sql.gz
 *
 * Chỉ đọc sản phẩm, danh mục, bài viết và trang Giới thiệu.
 * Không đọc tài khoản người dùng hay đơn hàng.
 * KHÔNG đưa file .sql vào git: nó chứa dữ liệu cá nhân của khách hàng.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { cleanClaims } = require('./clean-claims');

const file = process.argv[2];
if (!file) {
  console.error('Cách dùng: node scripts/import-wordpress.js <file.sql|file.sql.gz>');
  process.exit(1);
}
const raw = fs.readFileSync(file);
const sql = (file.endsWith('.gz') ? zlib.gunzipSync(raw) : raw).toString('utf8');
const OUT = path.join(__dirname, '..', 'data');

// ---------- Đọc bảng từ mysqldump ----------
function columns(table) {
  const m = sql.match(new RegExp('CREATE TABLE `' + table + '` \\(([\\s\\S]*?)\\n\\)'));
  if (!m) throw new Error('Không tìm thấy bảng ' + table);
  return [...m[1].matchAll(/^\s+`([^`]+)`/gm)].map((x) => x[1]);
}
function parseValues(s, i) {
  const rows = [];
  let row = [], cur = '', inStr = false, started = false;
  for (; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === '\\') {
        const n = s[++i];
        cur += ({ n: '\n', r: '\r', t: '\t', 0: '\0' })[n] ?? n;
      } else if (c === "'") inStr = false;
      else cur += c;
      continue;
    }
    if (c === "'") { inStr = true; started = true; }
    else if (c === '(' && !started) started = true;
    else if (c === ',') { if (started) { row.push(cur === 'NULL' ? null : cur); cur = ''; } }
    else if (c === ')') { row.push(cur === 'NULL' ? null : cur); rows.push(row); row = []; cur = ''; started = false; }
    else if (c === ';' && !started) break;
    else if (started && !/\s/.test(c)) cur += c;
  }
  return rows;
}
function table(name) {
  const cols = columns(name);
  const out = [];
  const re = new RegExp('INSERT INTO `' + name + '` VALUES ', 'g');
  let m;
  while ((m = re.exec(sql))) {
    for (const r of parseValues(sql, m.index + m[0].length)) {
      out.push(Object.fromEntries(cols.map((c, k) => [c, r[k]])));
    }
  }
  return out;
}

const posts = table('wp_posts');
const meta = table('wp_postmeta');
const terms = table('wp_terms');
const taxonomy = table('wp_term_taxonomy');
const rel = table('wp_term_relationships');

const metaOf = (id, key) => (meta.find((m) => m.post_id === id && m.meta_key === key) || {}).meta_value;

// ---------- Làm sạch HTML ----------
const BLOCK_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li', 'table', 'tbody', 'thead', 'tr', 'td', 'th', 'hr', 'div', 'section', 'address', 'blockquote', 'iframe']);
// Thẻ chứa chữ: bên trong không cần bọc <p> nữa.
const TEXT_CONTAINERS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'td', 'th', 'blockquote', 'address']);

/**
 * Tương đương wpautop của WordPress: chữ nằm ngoài thẻ khối được bọc <p>,
 * dòng trống tách đoạn, xuống dòng đơn thành <br>.
 */
function autop(html) {
  const tokens = html.replace(/\r/g, '').split(/(<[^>]+>)/);
  const out = [];
  let buf = '';
  let depth = 0;
  const flush = () => {
    const t = buf.replace(/^(\s|<br\s*\/?>)+|(\s|<br\s*\/?>)+$/g, '');
    if (text(t)) out.push(`<p>${t}</p>`);
    buf = '';
  };
  for (const tok of tokens) {
    if (!tok) continue;
    const m = tok.match(/^<(\/?)([a-z0-9]+)/i);
    const tag = m && m[2].toLowerCase();
    if (tag && BLOCK_TAGS.has(tag)) {
      if (depth === 0) flush();
      if (TEXT_CONTAINERS.has(tag)) {
        if (m[1]) { if (depth > 0) { depth--; out.push(tok); } }
        else if (tag === 'p' && depth > 0) { /* <p> lồng nhau: bỏ */ }
        else { depth++; out.push(tok); }
      } else out.push(tok);
      continue;
    }
    if (depth > 0) { out.push(tag ? tok : tok.replace(/\s*\n\s*/g, ' ')); continue; }
    if (tag) { buf += tok; continue; }
    const parts = tok.split(/\n\s*\n/);
    parts.forEach((part, i) => {
      if (i > 0) flush();
      buf += part.replace(/\s*\n\s*/g, '<br>');
    });
  }
  flush();
  return out
    .join('')
    .replace(/(<\/(?:p|h\d|li|ul|ol|table|tbody|thead|tr|td|th|blockquote)>|<hr\s*\/?>|<(?:ul|ol|table|tbody|thead|tr)>)/gi, '$1\n');
}

const ALLOWED = new Set(['h2', 'h3', 'h4', 'p', 'strong', 'b', 'em', 'i', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'br', 'hr', 'sup', 'blockquote', 'a', 'iframe']);

function sanitize(html) {
  let h = autop(html)
    .replace(/\[[a-z_]+[^\]]*\]/gi, '') // shortcode của theme cũ
    .replace(/\p{Extended_Pictographic}️?\s?/gu, '') // emoji trang trí
    .replace(/&nbsp;/g, ' ')
    .replace(/<(\/?)h1\b/gi, '<$1h2')
    .replace(/<(\/?)address\b/gi, '<$1p');
  h = h.replace(/<(\/?)([a-z0-9]+)([^>]*)>/gi, (all, slash, tag, attrs) => {
    tag = tag.toLowerCase();
    if (!ALLOWED.has(tag)) return '';
    if (slash) return `</${tag}>`;
    if (tag === 'a') {
      const href = (attrs.match(/href\s*=\s*"([^"]*)"/i) || [])[1] || '';
      if (!/^(https?:|\/|#|tel:|mailto:)/i.test(href)) return '<a>';
      const local = href.replace(/^https?:\/\/(www\.)?phuocsanhpharma\.com/i, '') || '/';
      return `<a href="${local}">`;
    }
    if (tag === 'iframe') {
      const src = (attrs.match(/src\s*=\s*"([^"]*)"/i) || [])[1] || '';
      if (!/^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\//i.test(src)) return '<iframe hidden>';
      return `<iframe src="${src}" title="Video" loading="lazy" allowfullscreen>`;
    }
    return `<${tag}>`;
  });
  return h
    .replace(/<iframe hidden><\/iframe>/g, '')
    .replace(/<a>([\s\S]*?)<\/a>/g, '$1')
    .replace(/\s*\(\s*\)/g, '') // dấu ngoặc rỗng còn lại sau khi link trích dẫn bị xóa
    .replace(/<p>\s*(<br>\s*)*<\/p>/g, '')
    .replace(/<(strong|b|em)>\s*<\/\1>/g, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

// ---------- Tách mục "Đối tượng sử dụng" và "Hướng dẫn sử dụng" ----------
const foldVi = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

/** Chia HTML đã làm sạch thành các khối cấp cao nhất (p, h2, ul, table…). */
function topBlocks(html) {
  const blocks = [];
  const re = /<(\/?)(p|h[2-4]|ul|ol|table|blockquote|hr)\b[^>]*>/gi;
  let depth = 0, start = 0, m;
  while ((m = re.exec(html))) {
    const tag = m[2].toLowerCase();
    if (tag === 'hr') { if (depth === 0) blocks.push({ tag: 'hr', html: m[0] }); continue; }
    if (!m[1]) { if (depth === 0) start = m.index; depth++; }
    else if (depth > 0 && --depth === 0) {
      const open = html.slice(start).match(/^<([a-z0-9]+)/i)[1].toLowerCase();
      blocks.push({ tag: open, html: html.slice(start, m.index + m[0].length) });
    }
  }
  return blocks;
}

/** Tiêu đề: thẻ h2–h4, hoặc đoạn ngắn chỉ gồm chữ đậm/nghiêng. */
function headingText(b) {
  if (/^h[2-4]$/.test(b.tag)) return text(b.html);
  if (b.tag !== 'p') return null;
  const all = text(b.html);
  const marked = text((b.html.match(/<(strong|b|em)>[\s\S]*?<\/\1>/g) || []).join(' '));
  if (!marked || all.length > 80) return null;
  return all.replace(marked, '').replace(/[\s:.\-–]/g, '') === '' ? all : null;
}

const AUDIENCE = /^doi tuong/;
const USAGE = /^(huong dan su dung|cach dung|lieu dung)/;
const OTHER = /^(cong dung|chu tri|chong ch|luu y|uu diem|dac diem|thanh phan|quy cach|hinh thuc|dang bao che|thong tin|lien he|moi chi tiet|thong diep|bao quan|loi khuyen|cong ty|hanh dong|gioi thieu|co che)/;

/** "TRẺ EM DƯỚI 5 TUỔI" -> "Trẻ em dưới 5 tuổi" cho đoạn/mục viết hoa toàn bộ. */
function calmCaps(html) {
  return html.replace(/(<(?:p|li|h[2-4])>)([\s\S]*?)(<\/(?:p|li|h[2-4])>)/g, (all, open, inner, close) => {
    const t = text(inner);
    if (!/[A-ZÀ-Ỹ]/.test(t) || t !== t.toUpperCase()) return all;
    let first = true;
    const lowered = inner.replace(/(^|>)([^<]+)/g, (m, gt, s) => {
      let out = s.toLowerCase();
      if (first && /\S/.test(out)) { out = out.replace(/\S/, (c) => c.toUpperCase()); first = false; }
      return gt + out;
    });
    return open + lowered.replace(/\b(gmp|who|gsp|glp)\b/gi, (x) => x.toUpperCase()) + close;
  });
}

function extractSections(html) {
  const sections = { audience: [], usage: [] };
  let current = null;
  for (const b of topBlocks(html)) {
    if (b.tag === 'hr') continue;
    const h = headingText(b);
    const key = h && foldVi(h).replace(/^[^a-z]+/, '');
    if (key && AUDIENCE.test(key)) { current = { title: h.replace(/[:\s]+$/, ''), body: [] }; sections.audience.push(current); continue; }
    if (key && USAGE.test(key)) { current = { title: h.replace(/[:\s]+$/, ''), body: [] }; sections.usage.push(current); continue; }
    if (key && (OTHER.test(key) || /^h[2-4]$/.test(b.tag))) { current = null; continue; }
    if (current) current.body.push(b.html);
  }
  const render = (list, sub) => calmCaps(list
    .filter((s) => s.body.length)
    .map((s) => (sub ? `<h3>${calmCaps(`<h3>${s.title}</h3>`).slice(4, -5)}</h3>\n` : '') + s.body.join('\n'))
    .join('\n'));
  return {
    audience: render(sections.audience, false),
    usage: render(sections.usage, sections.usage.filter((s) => s.body.length).length > 1),
  };
}

const text = (html) => (html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/** "TRÀO NGƯỢC DẠ DÀY , ÓI NÔN" -> "Trào ngược dạ dày, ói nôn" */
function sentence(s) {
  s = text(s).replace(/\s+,/g, ',').replace(/,(?=\S)/g, ', ').replace(/[,\s]+$/, '');
  if (!s) return '';
  if (s === s.toUpperCase()) s = s.toLowerCase();
  s = s.replace(/\b(gmp|who|gsp|glp)\b/gi, (m) => m.toUpperCase()); // giữ chữ viết tắt
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------- Danh mục ----------
const cats = taxonomy
  .filter((t) => t.taxonomy === 'product_cat')
  .map((t) => {
    const term = terms.find((x) => x.term_id === t.term_id);
    return { ttid: t.term_taxonomy_id, slug: term.slug, name: term.name };
  });
// Nhóm riêng cho thuốc dùng ngoài (web cũ để chung trong Viên Nang).
cats.push({ slug: 'thuoc-dung-ngoai', name: 'Thuốc Dùng Ngoài' });
// Đổi tên nhóm (giữ slug cũ để link cũ vẫn chạy): "Thuốc Nước" → "Thuốc Siro Dạng Lỏng" (18/12/2026).
const CATEGORY_NAMES = { 'thuoc-nuoc': 'Thuốc Siro Dạng Lỏng' };
for (const c of cats) if (CATEGORY_NAMES[c.slug]) c.name = CATEGORY_NAMES[c.slug];

// ---------- Sản phẩm ----------
// Sản phẩm không còn đưa lên website: 112 Rhinips, 131 Kim Tiền Thảo (link cũ chuyển hướng trong src/redirects.js).
const EXCLUDED = new Set([112, 131]);
// Sửa danh mục so với web cũ: 399 Cồn Xoa Bóp là thuốc dùng ngoài; 148 Dưỡng Nhan Tố, 376 Sâm Quy Bổ Tâm Huyết là siro.
const CATEGORY_OVERRIDE = { 399: 'thuoc-dung-ngoai', 148: 'thuoc-nuoc', 376: 'thuoc-nuoc' };
// Tên ngắn gọn để hiển thị (tên gốc trên WordPress viết hoa lẫn lộn).
const NAMES = {
  85: 'Stomaps', 115: 'Bổ Phế Trị Ho', 118: 'Tỷ Tiên Phương',
  123: 'Hương Sa Lục Quân', 124: 'Cảm Mạo Thông', 127: 'Trĩ Căn Đoạn',
  132: 'Thuốc Ho Trẻ Em Bổ Phổi', 134: 'Giải Nhiệt Tiêu Ban Lộ', 137: 'Kiện Nhi Tố',
  139: 'Phong Thấp Vai Gáy', 141: 'Lương Huyết Tiêu Độc Gan', 145: 'An Thần Bổ Tâm',
  146: 'Tráng Dương Kiện Thận Tinh', 148: 'Dưỡng Nhan Tố', 376: 'Sâm Quy Bổ Tâm Huyết',
  394: 'Lương Huyết Tiêu Độc Gan', 396: 'Hương Sa Lục Quân', 399: 'Cồn Xoa Bóp Trật Đả Thấp Khớp',
  401: 'Độc Hoạt Tang Ký Sinh',
};
// Công dụng chép từ hộp thuốc (ảnh nền trắng, 30/11/2026): tác dụng + chỉ định/chủ trị.
const INDICATIONS = {
  118: { effect: 'Khu phong thanh nhiệt, giải biểu.', label: 'Chỉ định', text: 'Cảm sốt, nhức đầu, nghẹt mũi, viêm mũi do nhiệt.' },
  85: { label: 'Chỉ định', text: 'Đau dạ dày, đau vùng thượng vị, đau nôn, ăn uống khó tiêu, đầy hơi, sình bụng, tiêu chảy do hàn.' },
  115: { effect: 'Thanh phế, dưỡng âm.', label: 'Chỉ định', text: 'Ho khan, ho có đàm, cảm ho, khan tiếng.' },
  123: { effect: 'Hành khí chỉ thống, giáng nghịch hóa đàm.', label: 'Chỉ định', text: 'Ăn uống khó tiêu, bụng chướng, đau bụng nôn ói, tiêu chảy do hàn.' },
  396: { effect: 'Ích khí kiện tỳ, lý khí chỉ thống.', label: 'Chỉ định', text: 'Thuốc dùng cho các trường hợp ăn uống khó tiêu, bụng chướng, đau bụng nôn ói, tiêu chảy do hàn.' },
  124: { label: 'Chỉ định', text: 'Ngoại cảm phong hàn và thấp, biểu hiện: sốt, sợ lạnh, đau đầu, không có mồ hôi, thân mình chân tay đau mỏi ê ẩm, miệng đắng, hơi khát.' },
  127: { effect: 'Lương huyết, chỉ huyết, thanh nhiệt đại tràng.', label: 'Chỉ định', text: 'Thanh nhiệt ở đại trường cầm máu, sơ phong hạ khí. Thuốc dùng cho các trường hợp trĩ nội, trĩ ngoại, đại tiện ra máu, táo bón, viêm sưng vùng hậu môn đau rát.' },
  132: { label: 'Chỉ định', text: 'Các chứng ho gió, ho lâu ngày đờm đặc, mát phổi, cảm ho, khò khè, sổ mũi.' },
  134: { effect: 'Sơ phong, thanh nhiệt, giải biểu, chỉ khái.', label: 'Chỉ định', text: 'Trẻ em nóng, ho, sổ mũi, cảm sốt, phát ban.' },
  137: { effect: 'Kiện tỳ ích khí, hòa vị tiêu thực, dưỡng âm.', label: 'Chỉ định', text: 'Trẻ em đổ mồ hôi trộm, gầy ốm xanh xao, biếng ăn, khó ngủ.' },
  139: { effect: 'Ích khí hoạt huyết, khu phong trừ thấp.', label: 'Chỉ định', text: 'Phong thấp tý, vai gáy tay đau, chân tay tê dại.' },
  141: { effect: 'Tả thực hỏa ở can đởm, thanh thấp nhiệt.', label: 'Chỉ định', text: 'Mề đay, phong ngứa, mụn nhọt, táo bón, vàng da, tiểu vàng.' },
  394: { label: 'Chủ trị', text: 'Mề đay, phong ngứa, mụn nhọt, táo bón, vàng da, tiểu vàng.' },
  146: { effect: 'Kiện tỳ, ích khí bổ thận.', label: 'Chỉ định', text: 'Các trường hợp có biểu hiện thận dương hư như đau lưng, mỏi gối, yếu sinh lý, di tinh, mộng tinh, tiểu nhiều, khí suy, mệt mỏi.' },
  145: { effect: 'Bổ tâm an thần.', label: 'Chỉ định', text: 'Dùng trong các trường hợp tim đập nhanh, đánh trống ngực, hay quên, mất ngủ, ngủ hay mê, táo bón.' },
  148: { effect: 'Lương huyết, bổ huyết.', label: 'Chỉ định', text: 'Huyết hư, da thâm đen, sắc mặt bệch không đẹp, kinh muộn lượng ít, sắc nhạt, thanh phiền ít ngủ, nóng nảy.' },
  376: { effect: 'Dưỡng tâm, an thần, bổ tâm tỳ, bổ huyết.', label: 'Chỉ định', text: 'Hồi hộp, xây xẩm, chóng mặt, mệt mỏi, nằm hay ngồi lâu đứng dậy thấy choáng váng, trong người bứt rứt khó chịu, nóng nảy.' },
  401: { label: 'Chủ trị', text: 'Can thận đều hư, phong hàn thấp tý, thắt lưng đầu gối đau nhức, khớp co duỗi khó khăn, đau thần kinh tọa, thoái hóa cột sống.' },
};

// Mô tả ngắn cho sản phẩm thiếu "excerpt" trên web cũ.
const SUMMARY_FALLBACK = { 376: 'Bổ khí huyết, dưỡng tâm, hỗ trợ người suy nhược, thiếu máu' };

// Nhóm vấn đề sức khỏe để khách tìm nhanh.
const CONCERNS = [
  { slug: 'da-day', name: 'Dạ dày, tiêu hóa', ids: [85, 123, 396] },
  { slug: 'xoang-mui', name: 'Xoang, mũi, cảm', ids: [118, 124] },
  { slug: 'ho-phoi', name: 'Ho, phổi', ids: [115, 132] },
  { slug: 'xuong-khop', name: 'Xương khớp', ids: [139, 399, 401] },
  { slug: 'gan-da', name: 'Gan, da, mụn', ids: [141, 394, 148] },
  { slug: 'than-tiet-nieu', name: 'Thận, tiết niệu', ids: [146, 127] },
  { slug: 'tre-em', name: 'Trẻ em', ids: [132, 134, 137] },
  { slug: 'tam-than', name: 'Tâm, thần kinh, khí huyết', ids: [145, 376] },
];

const products = posts
  .filter((p) => p.post_type === 'product' && p.post_status === 'publish' && !EXCLUDED.has(Number(p.ID)))
  .sort((a, b) => Number(a.menu_order) - Number(b.menu_order) || Number(a.ID) - Number(b.ID))
  .map((p) => {
    const id = Number(p.ID);
    const cat = rel
      .filter((r) => r.object_id === p.ID)
      .map((r) => cats.find((c) => c.ttid === r.term_taxonomy_id))
      .find(Boolean);
    const thumb = posts.find((x) => x.ID === metaOf(p.ID, '_thumbnail_id'));
    // Trang sản phẩm chỉ hiện "Đối tượng sử dụng" và "Hướng dẫn sử dụng", bỏ phần giới thiệu.
    const { audience, usage } = extractSections(sanitize(p.post_content));
    return {
      id,
      slug: p.post_name,
      name: NAMES[id] || sentence(p.post_title),
      originalTitle: text(p.post_title),
      category: CATEGORY_OVERRIDE[id] || (cat ? cat.slug : null),
      concerns: CONCERNS.filter((c) => c.ids.includes(id)).map((c) => c.slug),
      // Có công dụng chép từ hộp thì dùng làm mô tả ngắn, chưa có thì lấy mô tả của web cũ.
      summary: (INDICATIONS[id] && INDICATIONS[id].text) || sentence(p.post_excerpt) || SUMMARY_FALLBACK[id] || '',
      effect: (INDICATIONS[id] && INDICATIONS[id].effect) || null,
      indicationLabel: (INDICATIONS[id] && INDICATIONS[id].label) || null,
      image: `/images/san-pham/${p.post_name}.jpg`,
      oldImageUrl: thumb ? thumb.guid : null,
      audience,
      usage,
      updated: p.post_modified.slice(0, 10),
    };
  });

// ---------- Tin tức ----------
const news = posts
  .filter((p) => p.post_type === 'post' && p.post_status === 'publish')
  .sort((a, b) => b.post_date.localeCompare(a.post_date))
  .map((p) => {
    const thumb = posts.find((x) => x.ID === metaOf(p.ID, '_thumbnail_id'));
    return {
      slug: p.post_name,
      title: sentence(p.post_title),
      date: p.post_date.slice(0, 10),
      summary: text(p.post_excerpt) || text(p.post_content).slice(0, 220).replace(/\s\S*$/, '') + '…',
      image: `/images/tin-tuc/${p.post_name}.jpg`,
      oldImageUrl: thumb ? thumb.guid : null,
      // Bỏ câu "nhà máy đầu tiên…" và các khẳng định hiệu quả (xem clean-claims.js).
      content: cleanClaims(sanitize(p.post_content)),
    };
  });

// Trang Giới thiệu cũ được soạn lại thủ công trong data/company.json.

fs.mkdirSync(OUT, { recursive: true });
const write = (name, data) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(data, null, 2) + '\n');
write('categories.json', cats.map(({ slug, name }) => ({ slug, name })));
write('concerns.json', CONCERNS.map(({ slug, name }) => ({ slug, name })));
write('products.json', products);
write('news.json', news);

console.log(`Đã nhập ${products.length} sản phẩm, ${cats.length} danh mục, ${news.length} bài viết vào data/`);
