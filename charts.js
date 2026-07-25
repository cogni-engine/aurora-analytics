/* Aurora dashboard — hand-rolled SVG charts (line + bar) with hover layer. */

'use strict';

var AuroraCharts = (function () {
  var NS = 'http://www.w3.org/2000/svg';
  var PAD = { top: 12, right: 84, bottom: 26, left: 46 };

  function el(tag, attrs) {
    var node = document.createElementNS(NS, tag);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  function seriesColor(i) {
    var styles = getComputedStyle(document.documentElement);
    return styles.getPropertyValue('--series-' + (i + 1)).trim();
  }

  function fmtMoney(v) {
    return '$' + (v / 1000).toFixed(1) + 'K';
  }

  function fmtDate(iso) {
    var d = new Date(iso + 'T00:00:00Z');
    if (isNaN(d)) return iso;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  }

  function niceTicks(max) {
    var raw = max / 4;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var step = Math.ceil(raw / mag) * mag;
    var out = [];
    for (var v = 0; v <= max + step * 0.5; v += step) out.push(v);
    return out;
  }

  var tooltip = null;
  function tip() {
    return (tooltip = tooltip || document.getElementById('tooltip'));
  }
  function showTip(html, cx, cy) {
    var t = tip();
    if (!t) return;
    t.innerHTML = html;
    t.hidden = false;
    var r = t.getBoundingClientRect();
    var x = Math.min(cx + 14, window.innerWidth - r.width - 8);
    var y = Math.max(8, cy - r.height - 12);
    t.style.left = x + 'px';
    t.style.top = y + 'px';
  }
  function hideTip() {
    var t = tip();
    if (t) t.hidden = true;
  }

  /* Multi-series line chart with crosshair + shared tooltip. */
  function lineChart(host, series) {
    host.innerHTML = '';
    var w = host.clientWidth || 600;
    var h = host.clientHeight || 280;
    var svg = el('svg', { viewBox: '0 0 ' + w + ' ' + h });
    host.appendChild(svg);

    var innerW = w - PAD.left - PAD.right;
    var innerH = h - PAD.top - PAD.bottom;
    var n = 0;
    var maxY = 0;
    series.forEach(function (s) {
      n = Math.max(n, s.points.length);
      s.points.forEach(function (p) {
        maxY = Math.max(maxY, p.y);
      });
    });
    if (!n) return;
    maxY *= 1.08;

    var x = function (i) {
      return PAD.left + (n <= 1 ? 0 : (i / (n - 1)) * innerW);
    };
    var y = function (v) {
      return PAD.top + innerH - (v / maxY) * innerH;
    };

    // Grid + y labels (recessive; no top border).
    niceTicks(maxY).forEach(function (v) {
      if (v === 0 || y(v) < PAD.top) return;
      svg.appendChild(el('line', { class: 'grid-line', x1: PAD.left, x2: PAD.left + innerW, y1: y(v), y2: y(v) }));
      var label = el('text', { class: 'tick-label', x: PAD.left - 8, y: y(v) + 3.5, 'text-anchor': 'end' });
      label.textContent = fmtMoney(v);
      svg.appendChild(label);
    });
    svg.appendChild(el('line', { class: 'axis-line', x1: PAD.left, x2: PAD.left + innerW, y1: y(0), y2: y(0) }));

    // X ticks: ~6 evenly spaced.
    var step = Math.max(1, Math.round(n / 6));
    var ref = series[0].points;
    for (var i = 0; i < n; i += step) {
      var label = el('text', { class: 'tick-label', x: x(i), y: PAD.top + innerH + 17, 'text-anchor': 'middle' });
      label.textContent = fmtDate(ref[i].x);
      svg.appendChild(label);
    }

    // Series paths (2px) + line-end direct labels.
    series.forEach(function (s, si) {
      var d = s.points
        .map(function (p, i) {
          return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.y).toFixed(1);
        })
        .join(' ');
      svg.appendChild(el('path', { d: d, fill: 'none', stroke: seriesColor(si), 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      var last = s.points[s.points.length - 1];
      var endLabel = el('text', {
        class: 'series-label',
        x: x(s.points.length - 1) + 8,
        y: y(last.y) + 4,
        fill: seriesColor(si),
      });
      endLabel.textContent = s.name;
      svg.appendChild(endLabel);
    });

    // Hover layer: crosshair + dots + shared tooltip.
    var hover = el('g', { class: 'hover-layer' });
    svg.appendChild(hover);
    var overlay = el('rect', { x: PAD.left, y: PAD.top, width: innerW, height: innerH, fill: 'transparent' });
    svg.appendChild(overlay);

    overlay.addEventListener('mousemove', function (ev) {
      var rect = svg.getBoundingClientRect();
      var px = ((ev.clientX - rect.left) / rect.width) * w;
      var i = Math.round(((px - PAD.left) / innerW) * (n - 1));
      i = Math.max(0, Math.min(n - 1, i));
      hover.innerHTML = '';
      hover.appendChild(el('line', { class: 'crosshair', x1: x(i), x2: x(i), y1: PAD.top, y2: PAD.top + innerH }));
      var rows = '';
      series.forEach(function (s, si) {
        var p = s.points[i];
        if (!p) return;
        hover.appendChild(el('circle', { cx: x(i), cy: y(p.y), r: 4, fill: seriesColor(si), stroke: 'var(--surface)', 'stroke-width': 2 }));
        rows += '<div class="t-row"><span class="swatch" style="background:' + seriesColor(si) + '"></span>' + s.name + '<span class="v">' + fmtMoney(p.y) + '</span></div>';
      });
      showTip('<div class="t-date">' + fmtDate(ref[i].x) + '</div>' + rows, ev.clientX, ev.clientY);
    });
    overlay.addEventListener('mouseleave', function () {
      hover.innerHTML = '';
      hideTip();
    });
  }

  /* Single-series bar chart: 4px rounded tops, 2px gaps, per-bar tooltip. */
  function barChart(host, points) {
    host.innerHTML = '';
    var w = host.clientWidth || 600;
    var h = host.clientHeight || 210;
    var svg = el('svg', { viewBox: '0 0 ' + w + ' ' + h });
    host.appendChild(svg);

    var pad = { top: 10, right: 12, bottom: 26, left: 34 };
    var innerW = w - pad.left - pad.right;
    var innerH = h - pad.top - pad.bottom;
    var maxY = 0;
    points.forEach(function (p) {
      maxY = Math.max(maxY, p.y);
    });
    if (!maxY) return;
    maxY *= 1.12;

    var y = function (v) {
      return pad.top + innerH - (v / maxY) * innerH;
    };

    niceTicks(maxY).forEach(function (v) {
      if (v === 0 || y(v) < pad.top) return;
      svg.appendChild(el('line', { class: 'grid-line', x1: pad.left, x2: pad.left + innerW, y1: y(v), y2: y(v) }));
      var label = el('text', { class: 'tick-label', x: pad.left - 7, y: y(v) + 3.5, 'text-anchor': 'end' });
      label.textContent = v;
      svg.appendChild(label);
    });
    svg.appendChild(el('line', { class: 'axis-line', x1: pad.left, x2: pad.left + innerW, y1: y(0), y2: y(0) }));

    var slot = innerW / points.length;
    var barW = Math.max(6, slot - 2); // 2px surface gap between bars
    var color = seriesColor(1);

    points.forEach(function (p, i) {
      var bx = pad.left + i * slot + (slot - barW) / 2;
      var by = y(p.y);
      var bh = Math.max(2, pad.top + innerH - by);
      var r = Math.min(4, barW / 2);
      // Rounded data-end (top) only; square base anchored to the baseline.
      var d =
        'M' + bx + ' ' + (by + bh) +
        ' L' + bx + ' ' + (by + r) +
        ' Q' + bx + ' ' + by + ' ' + (bx + r) + ' ' + by +
        ' L' + (bx + barW - r) + ' ' + by +
        ' Q' + (bx + barW) + ' ' + by + ' ' + (bx + barW) + ' ' + (by + r) +
        ' L' + (bx + barW) + ' ' + (by + bh) + ' Z';
      var bar = el('path', { d: d, fill: color });
      svg.appendChild(bar);
      bar.addEventListener('mousemove', function (ev) {
        bar.setAttribute('opacity', '0.85');
        showTip('<div class="t-date">Week of ' + p.label + '</div><div class="t-row">Signups<span class="v">' + p.y + '</span></div>', ev.clientX, ev.clientY);
      });
      bar.addEventListener('mouseleave', function () {
        bar.removeAttribute('opacity');
        hideTip();
      });
      if (i % 2 === 0) {
        var label = el('text', { class: 'tick-label', x: bx + barW / 2, y: pad.top + innerH + 17, 'text-anchor': 'middle' });
        label.textContent = p.label;
        svg.appendChild(label);
      }
    });
  }

  return { lineChart: lineChart, barChart: barChart };
})();
