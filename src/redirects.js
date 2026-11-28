// Chuyển hướng 301 từ các trang của website WordPress cũ không còn trên web mới.
// Dùng chung cho server Express và file .htaccess của bản xuất tĩnh.
module.exports = [
  ['/trang-chu/', '/'],
  ['/gio-hang/', '/san-pham/'],
  ['/thanh-toan/', '/san-pham/'],
  ['/tai-khoan/', '/lien-he/'],
  ['/dai-ly-chinh-hang/', '/lien-he/'],
  ['/shop/', '/san-pham/'],
  ['/category/tin-tuc/', '/tin-tuc/'],
  ['/tag/gmp-who/', '/tin-tuc/'],
  ['/tag/phuoc-sanh-pharma/', '/tin-tuc/'],
  // Sản phẩm đã ngừng giới thiệu trên website
  ['/san-pham/rhinips-viem-xoang-viem-mui-di-ung/', '/san-pham/'],
  ['/san-pham/kim-tien-thao/', '/san-pham/'],
];
