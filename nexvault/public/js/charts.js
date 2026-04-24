/**
 * NexVault – Chart Module
 * Lightweight candlestick chart using Canvas API (no external charting lib required)
 * Falls back gracefully when data is absent.
 */
(function() {
  'use strict';

  /**
   * Initialize a candlestick chart in the given container element ID.
   * @param {string} containerId
   * @param {Array} data - [{time, open, high, low, close, volume}]
   */
  window.initCandlestickChart = function(containerId, data) {
    const container = document.getElementById(containerId);
    if (!container || !data || !data.length) return;

    const canvas = document.createElement('canvas');
    canvas.width = container.offsetWidth || 800;
    canvas.height = container.offsetHeight || 400;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    drawChart(ctx, data, canvas.width, canvas.height);

    // Redraw on resize
    const ro = new ResizeObserver(() => {
      canvas.width = container.offsetWidth;
      canvas.height = container.offsetHeight;
      drawChart(ctx, data, canvas.width, canvas.height);
    });
    ro.observe(container);

    // Expose update function
    container._chartUpdate = (newData) => {
      data = newData;
      drawChart(ctx, data, canvas.width, canvas.height);
    };
  };

  function drawChart(ctx, data, w, h) {
    const PAD = { top: 20, right: 60, bottom: 40, left: 10 };
    const chartW = w - PAD.left - PAD.right;
    const chartH = h - PAD.top - PAD.bottom;

    // Background
    ctx.fillStyle = 'transparent';
    ctx.clearRect(0, 0, w, h);

    // Grid lines
    const prices = data.flatMap(d => [d.high, d.low]);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const priceRange = maxP - minP || 1;

    const gridCount = 6;
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    for (let i = 0; i <= gridCount; i++) {
      const y = PAD.top + (chartH / gridCount) * i;
      ctx.beginPath(); ctx.moveTo(PAD.left, y); ctx.lineTo(PAD.left + chartW, y); ctx.stroke();

      const price = maxP - (priceRange / gridCount) * i;
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.font = '10px Inter, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(price.toFixed(2), PAD.left + chartW + 6, y + 4);
    }
    ctx.setLineDash([]);

    // Candles
    const candleW = Math.max(2, (chartW / data.length) * 0.6);
    const gap = chartW / data.length;

    data.forEach((candle, i) => {
      const x = PAD.left + i * gap + gap / 2;
      const yHigh = PAD.top + ((maxP - candle.high) / priceRange) * chartH;
      const yLow = PAD.top + ((maxP - candle.low) / priceRange) * chartH;
      const yOpen = PAD.top + ((maxP - candle.open) / priceRange) * chartH;
      const yClose = PAD.top + ((maxP - candle.close) / priceRange) * chartH;

      const isBull = candle.close >= candle.open;
      const color = isBull ? '#00E676' : '#f87171';

      // Wick
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.moveTo(x, yHigh); ctx.lineTo(x, yLow);
      ctx.stroke();

      // Body
      const bodyTop = Math.min(yOpen, yClose);
      const bodyH = Math.max(1, Math.abs(yClose - yOpen));
      ctx.fillStyle = isBull ? color : color;
      ctx.globalAlpha = isBull ? 0.8 : 0.6;
      ctx.fillRect(x - candleW / 2, bodyTop, candleW, bodyH);
      ctx.globalAlpha = 1;
    });

    // Time labels (every ~10 candles)
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = '10px Inter, monospace';
    ctx.textAlign = 'center';
    const step = Math.ceil(data.length / 8);
    data.forEach((d, i) => {
      if (i % step !== 0) return;
      const x = PAD.left + i * gap + gap / 2;
      const t = new Date(d.time * 1000);
      const label = `${t.getHours().toString().padStart(2,'0')}:${t.getMinutes().toString().padStart(2,'0')}`;
      ctx.fillText(label, x, h - 8);
    });
  }

  // ── Trading terminal chart integration ──────────────────
  window.initTradingChart = function(containerId, data) {
    initCandlestickChart(containerId, data);
  };
})();
