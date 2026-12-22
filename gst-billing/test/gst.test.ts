import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeInvoice, amountInWords, formatINR, isValidGstin, stateFromGstin, numberToWordsIN } from '../src/gst.ts';

test('intra-state splits CGST/SGST and rounds total', () => {
  const r = computeInvoice([{ qty: 3, rate: 99.99, gstRate: 18 }, { qty: 1, rate: 50, gstRate: 5 }], false);
  assert.equal(r.taxable, 349.97);
  assert.equal(Math.round((r.cgst + r.sgst)*100)/100, 56.49);
  assert.equal(r.igst, 0);
  assert.equal(r.beforeRound, 406.46);
  assert.equal(r.grandTotal, 406);
  assert.equal(r.roundOff, -0.46);
});
test('odd paise split keeps tax exact', () => {
  const r = computeInvoice([{ qty: 1, rate: 10.01, gstRate: 5 }], false);
  assert.equal(r.cgst + r.sgst, 0.5);
});
test('inter-state uses IGST', () => {
  const r = computeInvoice([{ qty: 2, rate: 1000, gstRate: 18 }], true);
  assert.equal(r.igst, 360);
  assert.equal(r.cgst, 0);
  assert.equal(r.grandTotal, 2360);
});
test('tax disabled for unregistered business', () => {
  const r = computeInvoice([{ qty: 2, rate: 1000, gstRate: 18 }], false, false);
  assert.equal(r.grandTotal, 2000);
});
test('words and format', () => {
  assert.equal(numberToWordsIN(125000), 'One Lakh Twenty Five Thousand');
  assert.equal(numberToWordsIN(10010101), 'One Crore Ten Thousand One Hundred One');
  assert.equal(amountInWords(406), 'Rupees Four Hundred Six Only');
  assert.equal(amountInWords(12.5), 'Rupees Twelve and Fifty Paise Only');
  assert.equal(formatINR(1234567.5), '₹12,34,567.50');
  assert.equal(formatINR(999), '₹999.00');
});
test('gstin', () => {
  assert.ok(isValidGstin('27AAPFU0939F1ZV'));
  assert.ok(!isValidGstin('27AAPFU0939F1Z'));
  assert.equal(stateFromGstin('27aapfu0939f1zv'), '27');
});
