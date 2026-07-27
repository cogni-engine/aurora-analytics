/* Aurora dashboard — page wiring: KPIs, charts, filters, theme. */

'use strict';

(function () {
  var PLAN_NAMES = ['Enterprise', 'Growth', 'Starter'];
  var raw = AuroraData.rawDaily();

  function renderKpis(series) {
    var host = document.getElementById('kpis');
    host.innerHTML = '';
    AuroraData.kpis(series).forEach(function (k) {
      var tile = document.createElement('div');
      tile.className = 'kpi';
      tile.innerHTML =
        '<div class="label">' + k.label + '</div>' +
        '<div class="value">' + k.value + '</div>' +
        '<div class="delta' + (k.down ? ' down' : '') + '">' + k.delta + '</div>';
      host.appendChild(tile);
    });
  }

  function renderLegend(series) {
    var host = document.getElementById('mrr-legend');
    host.innerHTML = '';
    series.forEach(function (s, i) {
      var item = document.createElement('span');
      item.className = 'item';
      item.innerHTML =
        '<span class="swatch" style="background: var(--series-' + (i + 1) + ')"></span>' + s.name;
      host.appendChild(item);
    });
  }

  function renderAccounts() {
    var host = document.getElementById('accounts');
    host.innerHTML = '';
    AuroraData.accounts.forEach(function (a) {
      var li = document.createElement('li');
      li.innerHTML =
        '<span class="name"><span class="dot"></span>' + a.name + '</span>' +
        '<span class="amount">$' + a.mrr.toLocaleString('en-US') + '/mo</span>';
      host.appendChild(li);
    });
  }

  /* Accounts panel -> CSV download (finance pulls this into their BI tool). */
  function accountsCsv() {
    var rows = [['account', 'mrr_usd_per_month']];
    AuroraData.accounts.forEach(function (a) {
      rows.push([a.name, a.mrr]);
    });
    return rows
      .map(function (r) {
        return r
          .map(function (v) {
            v = String(v);
            return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
          })
          .join(',');
      })
      .join('\n');
  }

  document.getElementById('export-csv').addEventListener('click', function () {
    var blob = new Blob([accountsCsv()], { type: 'text/csv;charset=utf-8' });
    var link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'aurora-top-accounts.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  });

  function render() {
    var days = Number(document.getElementById('range').value);
    var series = AuroraData.aggregateDaily(raw, days);
    for (var i = 0; i < series.length; i++) series[i].name = PLAN_NAMES[i];
    renderKpis(series);
    renderLegend(series);
    AuroraCharts.lineChart(document.getElementById('mrr-chart'), series);
    AuroraCharts.barChart(document.getElementById('signups-chart'), AuroraData.weeklySignups(days));
    renderAccounts();
  }

  // Theme: honor the OS by default; the toggle (and ?theme=) overrides.
  var params = new URLSearchParams(location.search);
  var theme =
    params.get('theme') ||
    (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light');
  document.documentElement.setAttribute('data-theme', theme);

  document.getElementById('theme').addEventListener('click', function () {
    var next =
      document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    render();
  });
  document.getElementById('range').addEventListener('change', render);
  window.addEventListener('resize', render);

  render();
})();
