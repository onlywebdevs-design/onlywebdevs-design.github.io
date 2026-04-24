/**
 * NexVault – Trading Terminal Client Module
 * Handles: order form, SSE price stream, position management, chart updates
 */
(function() {
  'use strict';

  if (typeof CURRENT_ASSET === 'undefined') return;

  // ── Init chart ────────────────────────────────────────────
  if (typeof CHART_DATA !== 'undefined' && typeof initTradingChart !== 'undefined') {
    initTradingChart('tradingChart', CHART_DATA);
  }

  // ── Side toggle ───────────────────────────────────────────
  const btnBuy  = document.getElementById('btnBuy');
  const btnSell = document.getElementById('btnSell');
  const sideInput = document.getElementById('orderSide');
  const placeBtn  = document.getElementById('placeOrderBtn');

  [btnBuy, btnSell].forEach(btn => {
    btn?.addEventListener('click', () => {
      [btnBuy, btnSell].forEach(b => b?.classList.remove('active'));
      btn.classList.add('active');
      const side = btn.dataset.side;
      sideInput.value = side;
      placeBtn.textContent = `PLACE ${side.toUpperCase()} ORDER`;
    });
  });

  // ── Leverage display ──────────────────────────────────────
  const levSlider  = document.getElementById('orderLeverage');
  const levDisplay = document.getElementById('levDisplay');
  levSlider?.addEventListener('input', () => {
    levDisplay.textContent = levSlider.value + 'x';
    updateMarginPreview();
  });

  // ── Quantity input ────────────────────────────────────────
  document.getElementById('orderQty')?.addEventListener('input', updateMarginPreview);

  // ── Margin preview ─────────────────────────────────────────
  let currentPrice = typeof priceData !== 'undefined' ? parseFloat(priceData?.price || 0) : 0;

  function updateMarginPreview() {
    const qty = parseFloat(document.getElementById('orderQty')?.value || 0);
    const lev = parseInt(levSlider?.value || 1, 10);
    if (!qty || !currentPrice) return;

    const notional = qty * currentPrice;
    const margin = notional / lev;
    const fee = notional * 0.001;

    document.getElementById('estNotional').textContent = '$' + notional.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    document.getElementById('estMargin').textContent = '$' + margin.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    document.getElementById('estFee').textContent = '$' + fee.toFixed(4);
  }

  // ── Asset selector ────────────────────────────────────────
  document.getElementById('assetSelector')?.addEventListener('change', function() {
    const symbol = this.value;
    window.location.href = `/trading?symbol=${encodeURIComponent(symbol)}`;
  });

  // ── Timeframe buttons ─────────────────────────────────────
  document.querySelectorAll('.nv-tf-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nv-tf-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // ── Order form submit ─────────────────────────────────────
  const orderForm = document.getElementById('orderForm');
  orderForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('placeOrderBtn');
    btn.disabled = true;
    btn.textContent = 'Placing...';

    try {
      const payload = {
        assetId: document.getElementById('orderAssetId').value,
        side: sideInput.value,
        quantity: document.getElementById('orderQty').value,
        leverage: levSlider?.value || 1,
        stopLoss: document.getElementById('orderSL')?.value || null,
        takeProfit: document.getElementById('orderTP')?.value || null,
      };

      const resp = await fetch('/trading/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CSRF-Token': typeof CSRF !== 'undefined' ? CSRF : '',
        },
        body: JSON.stringify(payload),
      });

      const data = await resp.json();

      if (data.success) {
        showToast(`Trade opened at $${parseFloat(data.trade.entry_price).toLocaleString()}`, 'success');
        // Update balance display
        const balanceResp = await fetch('/api/v1/balance');
        if (balanceResp.ok) {
          const { data: bal } = await balanceResp.json();
          const balEl = document.getElementById('orderBalance');
          if (balEl) balEl.textContent = '$' + parseFloat(bal.available).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
        }
        // Refresh position list
        refreshPositions();
      } else {
        showToast(data.error || 'Order failed', 'error');
      }
    } catch (err) {
      showToast('Network error – please retry', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = `PLACE ${sideInput.value.toUpperCase()} ORDER`;
    }
  });

  // ── Close position buttons ─────────────────────────────────
  document.querySelectorAll('.close-position-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Close this position?')) return;
      try {
        const resp = await fetch(`/trading/close/${btn.dataset.id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CSRF-Token': CSRF },
        });
        const data = await resp.json();
        if (data.success) {
          const pnlLabel = data.pnl >= 0 ? `+$${data.pnl.toFixed(2)}` : `-$${Math.abs(data.pnl).toFixed(2)}`;
          showToast(`Position closed. P&L: ${pnlLabel}`, data.pnl >= 0 ? 'success' : 'error');
          btn.closest('[data-position-id]')?.remove();
        } else {
          showToast(data.error || 'Failed to close', 'error');
        }
      } catch { showToast('Network error', 'error'); }
    });
  });

  // ── SSE Price stream ──────────────────────────────────────
  const evtSrc = new EventSource('/trading/stream');
  evtSrc.onmessage = (e) => {
    try {
      const prices = JSON.parse(e.data);
      const current = prices.find(p => p.id === CURRENT_ASSET.id);
      if (!current) return;

      currentPrice = current.price;
      updateMarginPreview();

      const priceEl = document.getElementById('currentPrice');
      const changeEl = document.getElementById('priceChange');
      if (priceEl) priceEl.textContent = '$' + current.price.toLocaleString('en-US', {minimumFractionDigits: 2});
      if (changeEl) {
        changeEl.textContent = (current.change24h >= 0 ? '+' : '') + current.change24h.toFixed(2) + '%';
        changeEl.className = `text-sm font-mono ${current.change24h >= 0 ? 'text-emerald' : 'text-red-400'}`;
      }
    } catch {}
  };

  // ── Refresh positions list ────────────────────────────────
  function refreshPositions() {
    setTimeout(() => {
      const listEl = document.getElementById('openPositionsList');
      if (!listEl) return;
      fetch('/api/v1/balance').then(r => r.json()).then(d => {
        const balEl = document.getElementById('orderBalance');
        if (balEl && d.data) balEl.textContent = '$' + parseFloat(d.data.available).toLocaleString('en-US', {minimumFractionDigits: 2});
      }).catch(() => {});
    }, 500);
  }

  // ── Toast notification ────────────────────────────────────
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `nv-flash nv-flash-${type === 'success' ? 'success' : 'error'} fixed bottom-6 right-6 z-50 max-w-sm shadow-xl`;
    toast.style.animation = 'slideUp 0.3s ease';
    toast.innerHTML = `<span>${message}</span>`;
    document.body.appendChild(toast);
    if (typeof gsap !== 'undefined') {
      gsap.from(toast, { y: 20, opacity: 0, duration: 0.3 });
      gsap.to(toast, { opacity: 0, y: -10, duration: 0.3, delay: 3, onComplete: () => toast.remove() });
    } else {
      setTimeout(() => toast.remove(), 3500);
    }
  }

  window.NVTrading = { showToast };
})();
