import test from 'node:test';
import assert from 'node:assert/strict';
import { planDailyNotifications } from './notificationPlan.ts';

test('every train time yields 3 notifications at distinct hours', () => {
  for (const h of [7, 12, 18, 21]) {
    const plans = planDailyNotifications(h);
    assert.equal(plans.length, 3);
    assert.equal(new Set(plans.map((p) => p.hour)).size, 3);
    assert.ok(plans.every((p) => p.hour >= 0 && p.hour <= 23));
    assert.ok(plans.some((p) => p.hour === h));
  }
});
