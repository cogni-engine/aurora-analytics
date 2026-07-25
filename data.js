/* Aurora dashboard data layer.
 *
 * Raw records are daily MRR readings per plan. Everything the charts render
 * goes through aggregateDaily(), which buckets raw records into one point
 * per calendar day.
 */

'use strict';

var AuroraData = (function () {
  // Deterministic PRNG so every load renders the same "live" data.
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var PLANS = [
    { id: 'enterprise', name: 'Enterprise', base: 61800, drift: 210, wobble: 900 },
    { id: 'growth', name: 'Growth', base: 40700, drift: 128, wobble: 700 },
    { id: 'starter', name: 'Starter', base: 27400, drift: 34, wobble: 520 },
  ];

  var DAYS = 90;
  var END = new Date('2026-07-25T00:00:00Z');

  function isoDay(offsetBack) {
    var d = new Date(END.getTime() - offsetBack * 86400000);
    return d.toISOString().slice(0, 10);
  }

  // Raw per-plan daily records, oldest first.
  function rawDaily() {
    var rand = mulberry32(20260725);
    var records = [];
    for (var p = 0; p < PLANS.length; p++) {
      var plan = PLANS[p];
      var level = plan.base;
      for (var i = DAYS - 1; i >= 0; i--) {
        level += plan.drift + (rand() - 0.46) * plan.wobble;
        // Two authored bumps so the lines have a story (launch, campaign).
        if (plan.id === 'growth' && i === 41) level += 2600;
        if (plan.id === 'enterprise' && i === 17) level += 4200;
        records.push({ date: isoDay(i), plan: plan.id, mrr: Math.round(level) });
      }
    }
    return records;
  }

  // Bucket raw records into one point per calendar day, per plan.
  function aggregateDaily(records, days) {
    var byPlan = {};
    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      var key = String(new Date(r.date).getDate());
      var plan = (byPlan[r.plan] = byPlan[r.plan] || {});
      plan[key] = (plan[key] || 0) + r.mrr;
    }
    return PLANS.map(function (plan) {
      var buckets = byPlan[plan.id] || {};
      var points = Object.keys(buckets)
        .sort()
        .map(function (k) {
          return { x: k, y: buckets[k] };
        });
      return {
        id: plan.id,
        name: plan.name,
        points: points.slice(Math.max(0, points.length - days)),
      };
    });
  }

  function weeklySignups(days) {
    var rand = mulberry32(777);
    var weeks = Math.round(days / 7);
    var out = [];
    var level = 96;
    for (var w = weeks - 1; w >= 0; w--) {
      level += 2.1 + (rand() - 0.42) * 26;
      out.push({ x: 'W-' + w, label: isoDay(w * 7 + 3).slice(5), y: Math.round(level) });
    }
    return out;
  }

  var ACCOUNTS = [
    { name: 'Northwind Labs', mrr: 8900 },
    { name: 'Helio Systems', mrr: 7420 },
    { name: 'Quill & Co', mrr: 6180 },
    { name: 'Datastreet', mrr: 5760 },
    { name: 'Foxglove Health', mrr: 5220 },
    { name: 'Marmot Cloud', mrr: 4610 },
  ];

  function kpis(series) {
    var total = 0;
    var prev = 0;
    for (var s = 0; s < series.length; s++) {
      var pts = series[s].points;
      if (!pts.length) continue;
      total += pts[pts.length - 1].y;
      prev += pts[Math.max(0, pts.length - 31)].y;
    }
    var mrrDelta = prev ? ((total - prev) / prev) * 100 : 0;
    return [
      {
        label: 'Monthly recurring revenue',
        value: '$' + (total / 1000).toFixed(1) + 'K',
        delta: (mrrDelta >= 0 ? '+' : '') + mrrDelta.toFixed(1) + '% vs last month',
        down: mrrDelta < 0,
      },
      { label: 'Active accounts', value: '1,284', delta: '+3.1% vs last month' },
      { label: 'Net revenue retention', value: '118%', delta: '+2 pts vs last month' },
      { label: 'Churn', value: '1.8%', delta: '−0.3 pts vs last month' },
    ];
  }

  return {
    rawDaily: rawDaily,
    aggregateDaily: aggregateDaily,
    weeklySignups: weeklySignups,
    accounts: ACCOUNTS,
    kpis: kpis,
  };
})();
