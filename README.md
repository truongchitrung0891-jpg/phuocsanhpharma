# Website Phước Sanh Pharma – nhãn hiệu Thùng Đỏ

Website giới thiệu sản phẩm thuốc y học cổ truyền của Công ty TNHH MTV Dược phẩm Phước Sanh Pharma.
Viết bằng Node.js (Express + EJS). Dữ liệu nằm trong file JSON, không cần database.

- Catalog sản phẩm theo 4 nhóm (viên nang, viên hoàn, thuốc nước, thuốc dùng ngoài), lọc theo 8 nhóm nhu cầu, tìm kiếm không dấu.
- Trang: Trang chủ, Giới thiệu, Sản phẩm, Chi tiết sản phẩm, Tin tức, Liên hệ.
- Nút Gọi điện, Zalo, Messenger luôn hiện trên mọi trang.
- Giữ nguyên đường dẫn của website WordPress cũ (`/san-pham/<tên>/`, `/danh-muc-san-pham/<nhóm>/`, `/gioi-thieu/`…), nên link cũ trên Google vẫn vào được.

## Chạy trên máy

Cần Node.js 18 trở lên.

```powershell
npm install
npm run dev
```

Mở http://localhost:3000. Server tự khởi động lại khi bạn sửa file.

## Sửa nội dung

| Muốn sửa | File |
|---|---|
| Số điện thoại, Zalo, Facebook, địa chỉ, lịch sử công ty | `data/company.json` |
| Tên, mô tả ngắn, nội dung sản phẩm | `data/products.json` |
| Nhóm nhu cầu ("Dạ dày, tiêu hóa"…) | `data/concerns.json` và trường `concerns` của từng sản phẩm |
| Tin tức | `data/news.json` |
| Màu sắc, kiểu chữ | `public/css/site.css` (phần `:root` ở đầu file) |
| Logo | `views/partials/seal.ejs` (hiện là dấu triện tạm) |

### Thêm ảnh sản phẩm

Đặt ảnh vào `public/images/san-pham/` với **đúng tên file** bên dưới. Nên dùng ảnh JPG nền trắng, khổ vuông 900×900 px, dưới 200 KB. Ảnh thêm của cùng sản phẩm đặt tên `<tên>-2.jpg`, `<tên>-3.jpg`… (tối đa 6), trang sản phẩm sẽ hiện thành bộ ảnh.
Sản phẩm nào chưa có ảnh, web tự vẽ hộp Thùng Đỏ mang tên sản phẩm.

| Tên file | Sản phẩm |
|---|---|
| `thuoc-stomaps-tri-trao-nguoc-da-day.jpg` | Stomaps |
| `bo-phe-tri-ho.jpg` | Bổ Phế Trị Ho |
| `ty-tien-phuong.jpg` | Tỷ Tiên Phương |
| `huong-sa-luc-quan.jpg` | Hương Sa Lục Quân |
| `phuoc-sanh-cam-mao-thong.jpg` | Cảm Mạo Thông |
| `tri-can-doan.jpg` | Trĩ Căn Đoạn |
| `thuoc-ho-tre-em-bo-phoi.jpg` | Thuốc Ho Trẻ Em Bổ Phổi (thuốc nước) |
| `giai-nhiet-tieu-ban-lo.jpg` | Giải Nhiệt Tiêu Ban Lộ (thuốc nước) |
| `kien-nhi-to.jpg` | Kiện Nhi Tố (thuốc nước) |
| `phong-thap-vai-gay.jpg` | Phong Thấp Vai Gáy |
| `luong-huyet-tieu-doc-gan.jpg` | Lương Huyết Tiêu Độc Gan |
| `an-than-bo-tam.jpg` | An Thần Bổ Tâm |
| `trang-duong-kien-than-tinh.jpg` | Tráng Dương Kiện Thận Tinh |
| `duong-nhan-to.jpg` | Dưỡng Nhan Tố |
| `sam-quy-bo-tam-huyet.jpg` | Sâm Quy Bổ Tâm Huyết |
| `luong-huyet-tieu-doc-gan-dang-nuoc.jpg` | Lương Huyết Tiêu Độc Gan (thuốc nước) |
| `huong-sa-luc-quan-vien-hoan.jpg` | Hương Sa Lục Quân (viên hoàn) |
| `con-xoa-bop-trat-da-thap-khop.jpg` | Cồn Xoa Bóp Trật Đả Thấp Khớp |
| `doc-hoat-tang-ky.jpg` | Độc Hoạt Tang Ký Sinh |

**Banner trang chủ:** ảnh nằm trong `public/images/banner/` (khổ 1280×569 px). Muốn thêm, bớt hoặc đổi thứ tự banner thì sửa `data/banners.json`: mỗi mục gồm đường dẫn ảnh (`image`), mô tả ảnh (`alt`) và trang mở ra khi bấm vào (`link`). Banner tự chuyển sau 6 giây.

Ảnh cho tin tức đặt trong `public/images/tin-tuc/<tên-bài>.jpg`. Tên bài lấy từ trường `slug` trong `data/news.json`.

## Đưa lên GitHub

1. Đăng ký tài khoản tại https://github.com/signup.
2. Bấm **New repository**, đặt tên (ví dụ `phuocsanh-website`), chọn **Private**, không tick thêm README. Bấm **Create repository**.
3. Trong thư mục dự án, chạy (thay `TEN-TAI-KHOAN` bằng tên tài khoản GitHub):

```powershell
git remote add origin https://github.com/TEN-TAI-KHOAN/phuocsanh-website.git
```

```powershell
git push -u origin main
```

Lần đầu push, Windows sẽ mở cửa sổ đăng nhập GitHub.

> File `.sql.gz` (bản sao lưu database cũ) **không được** đưa lên GitHub vì có thông tin khách hàng và mật khẩu đã mã hóa. `.gitignore` đã chặn sẵn.

## Đưa lên Vercel (miễn phí)

1. Đăng nhập vercel.com bằng tài khoản GitHub, chọn **Add New → Project**, Import repo `phuocsanhpharma`.
2. Giữ nguyên cấu hình (Vercel đọc `vercel.json`: lệnh `npm run build`, thư mục `dist`). Website không cần Environment Variables. Bấm **Deploy**.
3. **Settings → Domains**: thêm `phuocsanhpharma.com` và `www.phuocsanhpharma.com` (chọn chuyển www về tên miền chính).
4. Ở Mắt Bão, sửa bản ghi DNS theo đúng thông số Vercel hiển thị (thường là A `@` → `76.76.21.21`, CNAME `www` → `cname.vercel-dns.com`). Không xóa bản ghi MX/TXT của email.

Từ đó, mỗi lần push lên nhánh `main`, Vercel tự build và cập nhật website. `vercel.json` được `npm run build` tạo lại từ `src/redirects.js`; khi đổi chuyển hướng, nhớ build rồi commit kèm file này.

## Đưa lên Hostinger

Chọn **một** trong hai cách, tùy gói hosting.

### Cách 1 – Gói có Node.js (Business Web Hosting, Cloud) – khuyên dùng

1. hPanel → **Websites** → **Add website** → **Node.js Apps**.
2. Chọn **Import Git repository**, kết nối tài khoản GitHub và chọn repo `phuocsanh-website`.
3. Thiết lập:
   - Framework: **Express** (hoặc *Other*)
   - Node version: **20** hoặc **22**
   - Entry file: `server.js`
   - Build command: để trống. Install: `npm install`. Start: `npm start`
4. Gắn tên miền `phuocsanhpharma.com`, bật SSL.
5. Sau này mỗi lần `git push`, bấm **Redeploy**, hoặc bật tự động deploy nếu hPanel có.

Tên các mục trong hPanel có thể hơi khác theo thời điểm, nhưng các bước giữ nguyên.

### Cách 2 – Gói Shared/Premium (chỉ chạy PHP/HTML)

```powershell
npm run build
```

Lệnh này tạo thư mục `dist/` gồm toàn bộ trang HTML, ảnh, `sitemap.xml` và `.htaccess` (chuyển hướng link cũ, bắt buộc HTTPS).
Vào hPanel → **File Manager** → `public_html`, xóa (hoặc sao lưu) các file WordPress cũ, rồi upload **nội dung bên trong** `dist/`.
Mỗi lần sửa nội dung, chạy lại `npm run build` rồi upload lại.

### Trước khi chuyển tên miền khỏi WordPress cũ

- Sao lưu toàn bộ website WordPress (file và database).
- Tải thư mục `wp-content/uploads` về nếu cần lại ảnh cũ.
- Sau khi web mới chạy, khai báo lại `https://phuocsanhpharma.com/sitemap.xml` trong Google Search Console.

## Nhập lại dữ liệu từ WordPress (không bắt buộc)

```powershell
npm run import -- "C:\duong-dan\phuocsanhpha.sql.gz"
```

Lệnh này ghi đè `data/products.json`, `data/categories.json`, `data/concerns.json`, `data/news.json` từ bản sao lưu. Tên hiển thị và nhóm nhu cầu khai báo trong `scripts/import-wordpress.js`.

## Cấu trúc thư mục

```
server.js               Khởi động server (PORT mặc định 3000)
src/app.js              Các trang và đường dẫn
src/site.js             Nạp dữ liệu, hàm tiện ích
src/redirects.js        Chuyển hướng link cũ của WordPress
views/                  Giao diện EJS
public/                 CSS, JS, ảnh
data/                   Nội dung (JSON)
scripts/build-static.js Xuất HTML tĩnh ra dist/
scripts/import-wordpress.js  Nhập dữ liệu từ bản sao lưu WordPress
```
