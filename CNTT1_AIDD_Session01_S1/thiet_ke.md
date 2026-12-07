# Thiết kế script `truoc_khi_giao.js` (Bài S1)

## 1. Mục tiêu và nguyên tắc thiết kế

Script `truoc_khi_giao.js` tự động hóa bước kiểm tra an toàn trước khi giao việc cho agent:
- **Không làm thay đổi repo:** Chỉ dùng các lệnh đọc trạng thái (`git status`, `git log`, `npm test`), không tạo file, không stage, không commit.
- **Nhận đường dẫn linh hoạt:** Nhận `<thư mục>` qua `process.argv[2]`; nếu bỏ trống thì mặc định dùng thư mục làm việc hiện tại (`process.cwd()`).
- **Mã thoát rõ ràng:** Trả về `0` khi đủ điều kiện giao việc; trả về `1` nếu vi phạm bất kỳ điều kiện chặn nào.
- **Đúng phạm vi lệnh Git:** Chỉ sử dụng `git status` (kèm `--short`, `--ignored --short`) và `git log -n 1 --oneline` thuộc nhóm lệnh Git cơ bản đã học.

---

## 2. Thứ tự kiểm tra, điều kiện và lý do

| Thứ tự | Hạng mục kiểm tra | Lệnh thực thi | Điều kiện đạt | Lý do thiết kế |
|---|---|---|---|---|
| 1 | Thư mục tồn tại | `fs.existsSync` & `isDirectory()` | Đường dẫn trỏ tới thư mục hợp lệ | Tránh chạy lệnh Git/npm trên đường dẫn sai hoặc tệp đơn lẻ; dừng sớm ngay. |
| 2 | Là Git repository | `git status --short` | `code === 0` | Nếu chưa `git init`, mọi thao tác commit/rollback sau khi giao việc cho agent đều không khả dụng; dừng sớm. |
| 3 | Có ít nhất 1 commit | `git log -n 1 --oneline` | `code === 0` và output khác rỗng | Repo mới `git init` chưa có commit thì chưa có mốc sạch để `git diff` hoặc `git restore` khi agent sửa hỏng. |
| 4 | Working tree sạch | `git status --short` | Output sau `trim()` bằng `""` | Nếu còn file chưa commit hoặc file mới untracked, thay đổi của người dùng sẽ bị trộn lẫn với diff của agent. |
| 5 | Nhắc file bị `.gitignore` bỏ qua | `git status --ignored --short` | Lọc các dòng bắt đầu bằng `!! ` | File như `.env`, `logs/` nằm ngoài Git không chặn giao việc, nhưng cần nhắc tên để tránh lộ hoặc hiểu nhầm trạng thái sạch. |
| 6 | Chạy bộ test của dự án | `npm test` | `code === 0`, `tests >= 1`, `fail === 0` | Theo Lesson 02: không chỉ nhìn `exit code === 0` hay `fail === 0` vì có thể `tests === 0` (chặng kiểm tra rỗng). Bắt buộc xác nhận có ít nhất 1 test chạy và 0 test lỗi. |

---

## 3. Các tình huống tự thử và kết quả thực tế

Thử nghiệm trên bộ repo mẫu dựng từ ứng dụng `todo-app` (4 test):

| Tình huống | Thiết lập thử nghiệm | Kết quả in ra (tóm tắt) | Mã thoát | Đạt kỳ vọng? |
|---|---|---|---|---|
| **1. Không phải repo Git** | Thư mục `todo-app` chưa `git init` | `[CHẶN] Không phải repo Git hợp lệ.` | `1` | Đạt |
| **2. Repo chưa có commit** | Đã `git init` nhưng chưa `git commit` | `[ĐẠT] Là repo Git hợp lệ.` -> `[CHẶN] Repo chưa có commit nào.` -> `[CHẶN] Working tree chưa sạch` -> `CHƯA ĐƯỢC GIAO VIỆC.` | `1` | Đạt |
| **3. Working tree còn thay đổi** | Đã có 1 commit, thêm file `README.md` chưa commit | `[ĐẠT] Đã có commit` -> `[CHẶN] Working tree chưa sạch: ?? README.md` -> `CHƯA ĐƯỢC GIAO VIỆC.` | `1` | Đạt |
| **4. `npm test` chạy 0 test** | Repo sạch, sửa `package.json` thành `node --test test/*.spec.js` | `[ĐẠT] Working tree sạch` -> `[CHẶN] npm test không chạy được test nào (tests: 0).` -> `CHƯA ĐƯỢC GIAO VIỆC.` | `1` | Đạt |
| **5. Repo sạch + có file `.gitignore`** | Repo sạch, có `.gitignore` bỏ qua `.env` và `logs/`, 4/4 test qua | `[ĐẠT] Working tree sạch` -> `[NHẮC] Có mục bị .gitignore bỏ qua (không chặn): .env, logs/` -> `[ĐẠT] npm test: 4 test chạy, 4 qua, 0 lỗi.` -> `ĐƯỢC PHÉP GIAO VIỆC.` | `0` | Đạt |
| **6. Không truyền tham số thư mục** | `cd` vào repo sạch ở tình huống 5 và chạy `node truoc_khi_giao.js` | Tự động dùng `process.cwd()`, nhắc `.env, logs/`, `npm test` 4/4 qua -> `ĐƯỢC PHÉP GIAO VIỆC.` | `0` | Đạt |
