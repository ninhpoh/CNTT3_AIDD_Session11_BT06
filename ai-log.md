# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào và quyết gì |
|---|---|---|---|
| 1 | `Hoàn thành bài tập TDD Red → Green → Refactor cho tính năng hủy lịch trong dự án ex06/app... Đọc kỹ docs/criteria.md... Dừng lại để tôi kiểm tra và commit riêng các file test.` | Tạo `app/tests/cancel-rule.test.js` với 4 test cho 3 tiêu chí; chạy `npm test` (12 tests: 9 pass, 3 fail ở `2a`, `2b`, `3`); giải thích lý do từng test xanh/đỏ và dừng tại checkpoint. | Kiểm tra file test và kết quả lỗi đỏ đúng nguyên nhân thiếu kiểm tra thời gian bắt đầu. Commit riêng file test (`3a33b8a`) và xác nhận `ok r`. |
| 2 | `GREEN – Sửa code: Giao agent hoặc tự viết code xử lý quy tắc từ chối hủy lịch đã bắt đầu. Không sửa file test.` | Sửa `app/server/index.js` kiểm tra thời điểm bắt đầu `> now`; chạy `npm test` ra 11 pass, 1 fail (test `3` lỗi `409 !== 201` do đặt trùng `roomId: 1` ngày `today` với test `2b` vốn không còn bị hủy). | Yêu cầu kiểm tra lại không sửa test; sau khi xác nhận nguyên nhân trùng dữ liệu giữa test `2b` và `3`, đồng ý cho sửa `roomId: 2` ở test `3` (`sửa đi`). Chạy lại `npm test` 12/12 pass. Commit `cdf0f42`. |
| 3 | `REFACTOR – Dọn dẹp: Dọn phần code vừa thêm. Không thay đổi hành vi nghiệp vụ. Chạy lại toàn bộ test.` | Tách `isFutureBooking(booking, now)` và `cancelBookingsByIds(ids)` trong `app/server/index.js`; chạy lại `npm test` đạt 12/12 pass. | Đối chiếu `git diff` xác nhận không đổi hành vi nghiệp vụ, toàn bộ 12 test xanh. Commit `df9e391`. |

## 2. Kết quả test

| Mốc | Lệnh | Dòng tổng kết (tests, pass, fail) | Dòng lỗi chính | Commit |
|---|---|---|---|---|
| Trước khi làm | `cd app; npm test` | `tests 8, pass 8, fail 0` | Không có | *(trước `3a33b8a`)* |
| Đỏ (RED) | `cd app; npm test` | `tests 12, pass 9, fail 3` | Test `2a`, `2b`: `200 !== 409`; Test `3`: `cancelledIds` là `[7, 8, 9]` thay vì `[9]` | `3a33b8a` |
| Xanh (GREEN - lần 1) | `cd app; npm test` | `tests 12, pass 11, fail 1` | Test `3`: `409 !== 201` khi tạo chuỗi trùng `roomId: 1` với test `2b` | — |
| Xanh (GREEN - hoàn tất) | `cd app; npm test` | `tests 12, pass 12, fail 0` | Không có | `cdf0f42` |
| Dọn code (REFACTOR) | `cd app; npm test` | `tests 12, pass 12, fail 0` | Không có | `df9e391` |

## 3. Thử làm hỏng

| Làm hỏng chỗ nào | Test đỏ hay xanh | Mình làm gì tiếp |
|---|---|---|
| Trong `app/server/index.js`, sửa `isFutureBooking` từ `> now` thành `>= 0` (luôn trả `true` cho mọi lịch từ 1970 trở đi). | Đỏ (`tests 12, pass 9, fail 3`: test `2a`, `2b` lỗi `200 !== 409`, test `3` lỗi `[7, 8, 9]` thay vì `[9]`). | Khôi phục lại điều kiện `> now` và chạy lại `npm test`, xác nhận trở về `tests 12, pass 12, fail 0`. |

## 4. Một chỗ agent làm lệch hoặc làm thiếu

- **Lệch gì:** Ở giai đoạn **RED**, agent viết test `3` (`"Hủy các buổi còn lại" chỉ hủy những buổi chưa bắt đầu`) dùng mặc định `roomId: 1` cho ngày `today` (`00:00–23:59`), trùng phòng và khung giờ với test `2b`. Khi còn ở giai đoạn RED, test `2b` vẫn hủy được lịch nên test `3` tạo được dữ liệu mẫu; nhưng sang giai đoạn **GREEN**, test `2b` bị từ chối hủy (`409`) và giữ nguyên trạng thái `booked`, làm test `3` bị lỗi `409 !== 201` ngay ở bước tạo lịch.
- **Phát hiện bằng cách nào:** Khi chạy `npm test` sau khi cài đặt logic chặn hủy ở `app/server/index.js`, test `2a` và `2b` chuyển sang xanh nhưng test `3` báo lỗi `Expected values to be strictly equal: 409 !== 201` tại `tests/cancel-rule.test.js:68`.
- **Đã xử lý và kiểm lại ra sao:** Agent dừng lại báo cáo nguyên nhân thay vì tự ý sửa file test; sau khi được xác nhận cho phép sửa test (`sửa đi`), thêm `roomId: 2` cho test `3` trong `app/tests/cancel-rule.test.js` để tách biệt dữ liệu với test `2b`, rồi chạy lại `npm test` đạt `12/12` pass.

## 5. Giải thích bằng lời của mình

- **Test nào canh quy tắc, nó gửi gì và mong gì?**
  - Test `1` (`app/tests/cancel-rule.test.js`): tạo lịch ngày `2099-07-01` (`09:00–10:00`), gửi `PATCH /api/bookings/:id/cancel` với `{scope: 'single'}` và mong nhận HTTP `200`, trạng thái đổi thành `'cancelled'`.
  - Test `2a`: tạo lịch đã qua ngày `2020-01-01` (`09:00–10:00`), gửi `PATCH /api/bookings/:id/cancel` với `{scope: 'single'}` và mong nhận HTTP `409`, trạng thái giữ nguyên `'booked'`.
  - Test `2b`: tạo lịch ngày hôm nay (`00:00–23:59`, tức đã bắt đầu so với giờ hiện tại của máy chủ), gửi `PATCH /api/bookings/:id/cancel` với `{scope: 'single'}` và mong nhận HTTP `409`, trạng thái giữ nguyên `'booked'`.
  - Test `3`: tạo chuỗi lặp 3 tuần từ `today - 7 ngày` (`00:00–23:59` ở `roomId: 2`) gồm 1 buổi quá khứ, 1 buổi đã bắt đầu hôm nay và 1 buổi tương lai; gửi `PATCH /api/bookings/:pastId/cancel` với `{scope: 'following'}` và mong nhận HTTP `200` cùng `cancelledIds` chỉ chứa ID của buổi tương lai, 2 buổi kia vẫn là `'booked'`.
- **Bộ test còn chưa canh điều gì?**
  - Chưa test trường hợp biên chính xác đến phút/giây khi thời điểm bắt đầu **bằng đúng** thời gian hiện tại của máy chủ (`start === now`, phải bị từ chối vì quy tắc yêu cầu `>`).
  - Chưa test hành vi giao diện (`app/src/MyBookingsView.jsx`) khi server trả `409` (hiển thị thông báo lỗi tiếng Việt và giữ nguyên modal/trạng thái thẻ).
  - Chưa test trường hợp chuỗi lặp mà **không còn buổi nào** trong tương lai khi bấm `"Hủy các buổi còn lại"` (`cancelledIds: []`).
