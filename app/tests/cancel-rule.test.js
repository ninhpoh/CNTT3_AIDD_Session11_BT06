import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {startTestServer} from './support/app-server.js';

let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.stop(); });

const formatLocalDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

test('1. hủy lịch trong tương lai thì được', async () => {
  await app.book({date: '2099-07-01', startTime: '09:00', endTime: '10:00', title: 'Lịch tương lai'});
  const target = (await app.listBookings()).find((item) => item.title === 'Lịch tương lai');

  const response = await app.api(`/api/bookings/${target.id}/cancel`, 'PATCH', {scope: 'single'});

  assert.equal(response.status, 200);
  const saved = (await app.listBookings()).find((item) => item.id === target.id);
  assert.equal(saved.status, 'cancelled');
});

test('2a. hủy lịch đã qua thì bị từ chối (409), lịch vẫn Đã đặt', async () => {
  await app.book({date: '2020-01-01', startTime: '09:00', endTime: '10:00', title: 'Lịch đã qua'});
  const target = (await app.listBookings()).find((item) => item.title === 'Lịch đã qua');

  const response = await app.api(`/api/bookings/${target.id}/cancel`, 'PATCH', {scope: 'single'});

  assert.equal(response.status, 409);
  const saved = (await app.listBookings()).find((item) => item.id === target.id);
  assert.equal(saved.status, 'booked');
});

test('2b. hủy lịch đã bắt đầu (đang diễn ra) thì bị từ chối (409), lịch vẫn Đã đặt', async () => {
  const today = formatLocalDate(new Date());
  await app.book({date: today, startTime: '00:00', endTime: '23:59', title: 'Lịch đang diễn ra'});
  const target = (await app.listBookings()).find((item) => item.title === 'Lịch đang diễn ra');

  const response = await app.api(`/api/bookings/${target.id}/cancel`, 'PATCH', {scope: 'single'});

  assert.equal(response.status, 409);
  const saved = (await app.listBookings()).find((item) => item.id === target.id);
  assert.equal(saved.status, 'booked');
});

test('3. "Hủy các buổi còn lại" chỉ hủy những buổi chưa bắt đầu', async () => {
  const now = new Date();
  const lastWeek = formatLocalDate(addDays(now, -7));

  const createRes = await app.book({
    roomId: 2,
    date: lastWeek,
    startTime: '00:00',
    endTime: '23:59',
    title: 'Chuỗi qua hiện tại',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(createRes.status, 201);

  const series = (await app.listBookings()).filter((item) => item.title === 'Chuỗi qua hiện tại');
  assert.equal(series.length, 3);
  const [pastSession, startedTodaySession, futureSession] = series;

  const response = await app.api(`/api/bookings/${pastSession.id}/cancel`, 'PATCH', {scope: 'following'});

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.cancelledIds, [futureSession.id]);

  const updated = (await app.listBookings()).filter((item) => item.title === 'Chuỗi qua hiện tại');
  assert.equal(updated.find((item) => item.id === pastSession.id).status, 'booked');
  assert.equal(updated.find((item) => item.id === startedTodaySession.id).status, 'booked');
  assert.equal(updated.find((item) => item.id === futureSession.id).status, 'cancelled');
});
