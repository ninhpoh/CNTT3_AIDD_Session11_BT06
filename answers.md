# Giải thích quy trình TDD và cài đặt tính năng hủy lịch (`ex06/app`)

## 1. Quy tắc nghiệp vụ và tiêu chí kiểm thử

Theo `app/docs/criteria.md`, tính năng hủy lịch phải đảm bảo 3 tiêu chí:
1. Hủy lịch trong tương lai (`thời điểm bắt đầu > thời gian hiện tại của máy chủ`) thì được phép (`200`, đổi trạng thái sang `cancelled`).
2. Hủy lịch đã bắt đầu hoặc đã qua (`thời điểm bắt đầu <= thời gian hiện tại của máy chủ`) thì bị từ chối (`409`), trạng thái lịch vẫn là `booked` (`Đã đặt`).
3. `"Hủy các buổi còn lại"` (`scope: 'following'`) chỉ hủy những buổi chưa bắt đầu trong chuỗi lặp.

---

## 2. Quy trình Red → Green → Refactor

### Giai đoạn 1 — RED (`3a33b8a`)
- **Việc đã làm:** Tạo file `app/tests/cancel-rule.test.js` gồm 4 test case tương ứng 3 tiêu chí (`1`, `2a`, `2b`, `3`). Không sửa code chức năng.
- **Kết quả `npm test`:** `12` tests — `9` pass, `3` fail:
  - Test `1` **xanh ngay** vì endpoint cũ chưa kiểm tra thời gian nên cho phép hủy mọi lịch `booked`.
  - Test `2a` và `2b` **đỏ** (`200 !== 409`) vì server chưa từ chối lịch đã qua hoặc đã bắt đầu.
  - Test `3` **đỏ** (`cancelledIds` trả `[7, 8, 9]` thay vì `[9]`) vì truy vấn `scope === 'following'` chỉ lọc `date >= existing.date` mà không lọc theo thời điểm bắt đầu so với hiện tại.
- **Checkpoint:** Dừng lại để người dùng kiểm tra và commit riêng file test (`3a33b8a`).

### Giai đoạn 2 — GREEN (`cdf0f42`)
- **Việc đã làm:** Cập nhật `PATCH /api/bookings/:id/cancel` trong `app/server/index.js` để so sánh `new Date(\`${booking.date}T${booking.startTime}:00\`).getTime() > now`:
  - Hủy đơn lẻ: nếu không thỏa mãn thì trả `409` với `{error: 'Không thể hủy lịch đã bắt đầu hoặc đã qua'}`.
  - Hủy chuỗi (`scope === 'following'`): lọc các buổi có thời điểm bắt đầu `> now` rồi cập nhật `status = 'cancelled'` theo danh sách `cancelledIds`.
- **Vấn đề phát hiện khi chạy test:** Ở lần chạy đầu tiên của GREEN, `2a` và `2b` xanh nhưng test `3` lỗi `409 !== 201` ở bước tạo lịch mẫu (`POST /api/bookings`). Nguyên nhân là test `2b` giữ lại lịch `roomId: 1` ngày `today` (`00:00–23:59`) ở trạng thái `booked` (đúng nghiệp vụ), dẫn tới test `3` dùng cùng `roomId: 1` bị trùng phòng. Sau khi được người dùng xác nhận, cập nhật test `3` dùng `roomId: 2`.
- **Kết quả `npm test`:** `12` tests — `12` pass, `0` fail.

### Giai đoạn 3 — REFACTOR (`df9e391`)
- **Việc đã làm:** Tách logic trùng lặp trong `app/server/index.js` thành 2 helper:
  - `isFutureBooking(booking, now = Date.now())`: kiểm tra thời điểm bắt đầu lớn hơn thời điểm hiện tại.
  - `cancelBookingsByIds(ids)`: thực hiện `UPDATE bookings SET status = 'cancelled' WHERE id IN (...)` khi `ids.length > 0`.
- **Kết quả `npm test`:** `12` tests — `12` pass, `0` fail (hành vi nghiệp vụ giữ nguyên).

---

## 3. Liên kết giữa Server, UI và Test

- **Server (`app/server/index.js`):**
  - `PATCH /api/bookings/:id/cancel` nhận `{scope: 'single' | 'following'}`.
  - Trả `404` nếu không tìm thấy ID; trả `409` nếu hủy đơn lẻ mà lịch đã bắt đầu hoặc đã qua; trả `200` kèm `{ok: true, id, status: 'cancelled', cancelledIds}`.
- **UI (`app/src/MyBookingsView.jsx`):**
  - Hiển thị danh sách lịch đặt với nút `Hủy lịch` ở các thẻ `Đã đặt`, mở hộp thoại xác nhận (`Chỉ hủy buổi này` / `Hủy các buổi còn lại` nếu có `seriesId`).
  - Khi gọi API hủy, đọc `result.cancelledIds` để cập nhật đúng các thẻ đã được server chuyển sang `Đã hủy`, và hiển thị `result.error` nếu server trả lỗi `409`.
- **Test (`app/tests/cancel-rule.test.js` & `app/tests/booking-basics.test.js`):**
  - Dùng `startTestServer()` trong `app/tests/support/app-server.js` khởi chạy server thật với SQLite tạm, kiểm tra end-to-end qua HTTP API.
