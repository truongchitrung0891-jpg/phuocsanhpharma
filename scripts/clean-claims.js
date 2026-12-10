// Gỡ các câu khẳng định "hiệu quả", "an tâm", "vô trùng"... trong bài tin cũ,
// để nội dung không vi phạm quy định quảng cáo thuốc (Luật Quảng cáo, Luật Dược).
// Dùng chung cho importer và chạy trực tiếp: `node scripts/clean-claims.js` sửa data/news.json.
const cleanClaims = (html) => html
  // "Một trong những nhà máy đầu tiên… tại tỉnh Long An." (bỏ theo yêu cầu)
  .replace(/\s*Một\s+trong\s+những\s+nhà\s+máy\s+đầu\s+tiên[^.<]*\./g, '')
  .replace(/\s*với\s+mong\s+muốn\s+trở\s+thành\s+một\s+trong\s+những\s+nhà\s+máy\s+đầu\s+tiên[^.<]*/g, '')
  // Đoạn "phòng sạch… vô trùng… Bạn sẽ an tâm về chất lượng cũng như hiệu quả của thuốc."
  .replace(
    /Riêng\s+đối\s+với\s+ngành\s+sản\s+xuất\s+Dược\s+phẩm[\s\S]*?hiệu\s+quả\s+của\s+thuốc\.\s*/g,
    'Riêng đối với ngành sản xuất dược phẩm, nhà máy đạt GMP phải sản xuất trong điều kiện được kiểm soát về vệ sinh và môi trường để bảo đảm chất lượng thuốc đồng nhất giữa các lô.',
  )
  // "những sản phẩm chất lượng cao, hiệu quả với giá thành hợp lý"
  .replace(/những\s+sản\s+phẩm\s+chất\s+lượng\s+cao,\s*hiệu\s+quả\s+với\s+giá\s+thành/g, 'những sản phẩm với giá thành');

module.exports = { cleanClaims };

if (require.main === module) {
  const fs = require('fs');
  const path = require('path');
  const file = path.join(__dirname, '..', 'data', 'news.json');
  const news = JSON.parse(fs.readFileSync(file, 'utf8'));
  news.forEach((n) => { n.content = cleanClaims(n.content); });
  fs.writeFileSync(file, JSON.stringify(news, null, 2) + '\n');
  console.log(`Đã làm sạch ${news.length} bài viết.`);
}
