/* Global Privacy Control honor shim.
 * Spec: https://w3c.github.io/gpc/
 *
 * When a user agent signals GPC (navigator.globalPrivacyControl === true),
 * this site treats it as an opt-out preference signal under CCPA/CPRA
 * (Cal. Civ. Code section 1798.135) and an objection signal under GDPR.
 *
 * Effects when GPC is detected:
 *   1. Sets GA4 ga-disable kill switches for both measurement IDs.
 *   2. Persists wt_consent cookie as declined so any consent-managed page
 *      doesn't re-prompt or re-enable analytics on this or future visits.
 *   3. Clears existing GA / Vercel tracking cookies on root path and the
 *      apex domain.
 *   4. Removes any /_vercel/insights/script.js tag from the DOM and watches
 *      briefly for late insertions (MutationObserver).
 *
 * Must load synchronously and BEFORE any tracking script. Insert via
 *   <script src="js/gpc-honor.js"></script>
 * at the very top of <head>.
 */
(function () {
    'use strict';

    if (typeof navigator === 'undefined' || navigator.globalPrivacyControl !== true) {
        return;
    }

    window.__bgGpcActive = true;

    // GA4 kill switches — effective even after gtag.js loads
    window['ga-disable-G-9MLPXGGNXR'] = true;
    window['ga-disable-GT-K8KGCV74'] = true;

    // Persist wt_consent = declined so consent manager honors GPC across visits
    try {
        var consentValue = JSON.stringify({ consent: false, version: 1, expiry: Date.now() + 31536000000 });
        document.cookie = 'wt_consent=' + encodeURIComponent(consentValue) + '; path=/; max-age=31536000; SameSite=Lax';
    } catch (e) {}

    // Clear existing tracking cookies on every reasonable scope
    var trackingPrefixes = ['_ga', '_gid', '_gat', '_gcl', '_vercel', '_vis_opt'];
    var hostname = location.hostname;
    var parts = hostname.split('.');
    var parentDomain = parts.length >= 2 ? '.' + parts.slice(-2).join('.') : null;

    document.cookie.split(';').forEach(function (c) {
        var name = c.split('=')[0].trim();
        if (!trackingPrefixes.some(function (p) { return name.indexOf(p) === 0; })) return;
        document.cookie = name + '=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
        document.cookie = name + '=; path=/; domain=' + hostname + '; expires=Thu, 01 Jan 1970 00:00:00 GMT';
        if (parentDomain) {
            document.cookie = name + '=; path=/; domain=' + parentDomain + '; expires=Thu, 01 Jan 1970 00:00:00 GMT';
        }
    });

    // Block tracking script tags entirely so no third-party request fires.
    // Patterns matched: Vercel Insights, Google Analytics / Tag Manager,
    // and DoubleClick. Catches both already-parsed tags and those inserted
    // mid-parse via a short-lived MutationObserver.
    var blockedSrcPatterns = [
        '/_vercel/insights',
        'googletagmanager.com',
        'google-analytics.com',
        'doubleclick.net',
        'googleadservices.com'
    ];
    function isBlockedSrc(src) {
        if (!src) return false;
        for (var i = 0; i < blockedSrcPatterns.length; i++) {
            if (src.indexOf(blockedSrcPatterns[i]) !== -1) return true;
        }
        return false;
    }
    function neuter(scriptEl) {
        if (!scriptEl) return;
        try { scriptEl.removeAttribute('src'); scriptEl.textContent = ''; } catch (e) {}
        try { scriptEl.parentNode && scriptEl.parentNode.removeChild(scriptEl); } catch (e) {}
    }
    function killExisting() {
        var nodes = document.querySelectorAll('script[src]');
        for (var i = 0; i < nodes.length; i++) {
            if (isBlockedSrc(nodes[i].src || nodes[i].getAttribute('src'))) {
                neuter(nodes[i]);
            }
        }
    }
    killExisting();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', killExisting);
    }
    if (typeof MutationObserver === 'function') {
        var mo = new MutationObserver(function (records) {
            records.forEach(function (r) {
                r.addedNodes && r.addedNodes.forEach(function (n) {
                    if (n && n.tagName === 'SCRIPT' && isBlockedSrc(n.src || n.getAttribute && n.getAttribute('src'))) {
                        neuter(n);
                    }
                });
            });
        });
        try { mo.observe(document.documentElement || document, { childList: true, subtree: true }); } catch (e) {}
        setTimeout(function () { try { mo.disconnect(); } catch (e) {} }, 5000);
    }
})();
