import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bucketOf, formatDue, nextOccurrence, parseQuickAdd } from '../src/logic.ts';

const now = new Date(2026, 11, 23, 10, 0); // Wed 23 Dec 2026, 10:00

test('daily / weekly / weekdays repeat', () => {
  assert.equal(nextOccurrence('2026-12-23T09:00', 'daily', new Date(2026, 11, 23, 8, 0)), '2026-12-24T09:00');
  assert.equal(nextOccurrence('2026-12-23T09:00', 'weekly', new Date(2026, 11, 23, 8, 0)), '2026-12-30T09:00');
  // Friday -> Monday
  assert.equal(nextOccurrence('2026-12-25T09:00', 'weekdays', new Date(2026, 11, 25, 8, 0)), '2026-12-28T09:00');
});

test('monthly keeps day, clamps month end', () => {
  assert.equal(nextOccurrence('2027-01-31T09:00', 'monthly', new Date(2027, 0, 31, 8)), '2027-02-28T09:00');
  assert.equal(nextOccurrence('2027-02-28T09:00', 'monthly', new Date(2027, 1, 28, 8)), '2027-03-28T09:00');
});

test('late completion skips past occurrences', () => {
  assert.equal(nextOccurrence('2026-12-20T09:00', 'daily', now), '2026-12-24T09:00');
  assert.equal(nextOccurrence('2026-12-23T09:00', 'none', now), null);
});

test('buckets', () => {
  assert.equal(bucketOf('2026-12-22T18:00', now), 'overdue');
  assert.equal(bucketOf('2026-12-23T09:00', now), 'today');
  assert.equal(bucketOf('2026-12-23T18:00', now), 'today');
  assert.equal(bucketOf('2026-12-24T09:00', now), 'tomorrow');
  assert.equal(bucketOf('2026-12-29T09:00', now), 'upcoming');
  assert.equal(bucketOf('', now), 'someday');
  assert.equal(formatDue('2026-12-23T18:30', now), 'Today, 6:30 PM');
});

test('quick add parsing', () => {
  assert.deepEqual(parseQuickAdd('Call Ravi tomorrow at 5pm', now), { title: 'Call Ravi', due: '2026-12-24T17:00' });
  assert.deepEqual(parseQuickAdd('Pay rent today 6:30 pm', now), { title: 'Pay rent', due: '2026-12-23T18:30' });
  assert.deepEqual(parseQuickAdd('Standup at 9', now), { title: 'Standup', due: '2026-12-24T09:00' });
  assert.deepEqual(parseQuickAdd('Buy milk', now), { title: 'Buy milk', due: '' });
  assert.deepEqual(parseQuickAdd('Gym 18:00', now), { title: 'Gym', due: '2026-12-23T18:00' });
});
