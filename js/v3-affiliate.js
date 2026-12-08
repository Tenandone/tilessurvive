(function () {
  'use strict';
  if (!document.documentElement.hasAttribute('data-v3-affiliate') || window.TS_V3_AFFILIATE) return;
  var TEN = 'https://www.lootbar.com/ko/shop/ten/top-up/tiles-survive';
  var OLD_KEY = 'tiles.v3.analyticsConsent', OBJECTION_KEY = 'tiles.analytics.objection.v1';
  var CHOICE = 'tiles.analytics.choice.v2', LIFETIME = 180 * 86400;
  var GA_ID = 'G-Z2MJ6TXZHK', HISTORICAL_IDS = ['G-TMGDGSEWW6','G-Z2MJ6TZXHK'];
  var SCHEMA = window.TS_ANALYTICS_SCHEMA;
  if (!SCHEMA) return;
  var requestedIds = window.TS_V3_GA_IDS === undefined ? [GA_ID] : window.TS_V3_GA_IDS;
  var idsValid = Array.isArray(requestedIds) && requestedIds.length === 1 && requestedIds[0] === GA_ID;
  var LOCALES = new Set(SCHEMA.locales), FEATURES = new Set(SCHEMA.features), ACTIONS = new Set(SCHEMA.actions), PLACEMENTS = new Set(SCHEMA.placements);
  var TEN_PLACEMENTS = new Set(['banner','footer','guide','additional_coupon','bookmark']);
  var TEN_ACTIONS = new Set(['code_copy','url_copy','bookmark_help']);
  var gaReady = false, loading = false, pageSent = false, guideSent = false, landingSent = false;
  var choice = '', expires = 0, unavailable = false, expiryTimer, granted = false;
  var CMP_VETO = 'tiles.analytics.storageVeto.v1', savedVeto = false;
  var cmpBlocked = false, cmpListening = false, localVeto = false;
  // Static hosting provides no trusted visitor subdivision. No region qualifies
  // for an implicit grant. Locale and user-agent settings never establish one.
  function readChoice() {
    choice = ''; expires = 0; unavailable = false;
    if (localVeto) { choice = 'denied'; return; }
    try {
      var store = window.localStorage;
      savedVeto = store.getItem(CMP_VETO) === 'true';
      if (store.getItem(OBJECTION_KEY) === 'true') {choice = 'denied'; return;}
      var raw = store.getItem(CHOICE);
      if (!raw) {if (store.getItem(OLD_KEY) === 'denied') choice = 'denied'; return;}
      var item = JSON.parse(raw), now = Date.now();
      if (item && item.decision === 'denied') choice = 'denied';
      if (item && item.decision === 'granted' && Number.isSafeInteger(item.at) &&
          item.at <= now && item.at + LIFETIME * 1000 > now) {
        choice = 'granted'; expires = item.at + LIFETIME * 1000;
      }
    } catch (_) { unavailable = true; }
  }
  function scheduleExpiry() {
    clearTimeout(expiryTimer);
    if (expires) expiryTimer = setTimeout(refresh, Math.min(2147483647, Math.max(1, expires - Date.now())));
  }
  function refresh() { readChoice(); applyPreference(); }
  function uiVersion(){var home=document.querySelector('[data-v5-home]'),version=home&&home.getAttribute('data-ui-version');return ['v6','v6.1'].includes(version)?version:'v5';}
  var parked = false, loadFailed = false, configured = false;
  function privacySignal() {
    var nav = window.navigator || {}, dnt = nav.doNotTrack || window.doNotTrack || nav.msDoNotTrack;
    return nav.globalPrivacyControl === true || dnt === '1' || dnt === 'yes';
  }
  function blocked() {
    var test = false;try { test = new URLSearchParams(location.search).get('analytics_test') === '1'; } catch (_) {}
    return unavailable || cmpBlocked || savedVeto || privacySignal() || (window.navigator || {}).webdriver === true || test;
  }
  function restricted() {
    return parked || loadFailed || choice !== 'granted' || Date.now() >= expires || blocked();
  }
  function enabled() { return production() && idsValid && !restricted() && !!pageMetadata(); }
  function syncGACollection() {
    window['ga-disable-' + GA_ID] = !enabled();
    HISTORICAL_IDS.forEach(function (id) { window['ga-disable-' + id] = true; });
  }
  // A publisher-controlled canonical path is used, never user query/hash data.
  function pageMetadata() {
    var link = document.querySelector('link[rel="canonical"]');
    if (!link) return null;
    try { var url = new URL(link.href, location.origin);return url.origin === 'https://tilessurvive.net' ? SCHEMA.classify(url.pathname) : null; } catch (_) { return null; }
  }
  function pageType() { var meta=pageMetadata();return meta ? meta.page_type : 'content'; }
  function safePath() { var meta=pageMetadata();return meta ? meta.page : ''; }
  // Match entire trusted hosts, never copy a path, search term or campaign.
  function searchOrigin() {
    try {
      var u = new URL(document.referrer), h = u.hostname;
      if (!/^https?:$/.test(u.protocol) || u.port || u.username || u.password) return '';
      if (/^(?:www\.)?google\.(?:com|co\.(?:kr|jp|uk|in|nz|id|th|za)|com\.(?:au|br|mx|tw|tr|hk|sg|vn|ar)|ca|de|fr|es|it|pl|nl|se|ch|at|be|fi|no|dk|pt|ie|cz|ru|gr|cl|ro|hu)$/.test(h) ||
          /^(?:(?:www\.)?(?:bing\.com|duckduckgo\.com|baidu\.com|yandex\.(?:com|ru))|(?:m\.)?search\.(?:naver\.com|daum\.net|yahoo\.(?:com|co\.jp)))$/.test(h)) return 'https://' + h + '/';
    } catch (_) {}
    return '';
  }
  function sourceCategory() {
    if (!document.referrer) return 'direct';
    try {
      var host = new URL(document.referrer).hostname.toLowerCase();
      if (host === location.hostname || host === 'tilessurvive.net' || host === 'www.tilessurvive.net') return 'internal';
      if (searchOrigin()) return 'search';
      if (/(^|\.)(facebook\.com|instagram\.com|reddit\.com|youtube\.com|t\.co|x\.com|discord\.com|kakao\.com)$/.test(host)) return 'social';
      return 'external';
    } catch (_) { return 'external'; }
  }
  function production() { return location.hostname === 'tilessurvive.net'; }
  function base() {
    return Object.assign({}, pageMetadata(), {site_language: pageMetadata().language, source_category: sourceCategory(), measurement_version: 'global-1', campaign: 'lootbar_ten'});
  }
  function setAnalytics(value) {
    if (granted === value) return;
    window.gtag('consent', 'update', {analytics_storage: value ? 'granted' : 'denied'});
    granted = value;
  }
  function clearAnalyticsCookies() {
    if (!production()) return;
    ['_ga', '_ga_' + GA_ID.slice(2)].forEach(function (name) {
      ['','; Domain=tilessurvive.net'].forEach(function (domain) {
        try { document.cookie = name + '=; Max-Age=0; Path=/' + domain + '; Secure; SameSite=Lax'; } catch (_) {}
      });
    });
  }
  // The Google library can hold an already built batch for several seconds.
  // ga-disable prevents new events but cannot recall that pending transport.
  // Gate only this stream's collect requests, leaving all other traffic intact.
  var guarded = false;
  function blockedBatch(input) {
    try {
      var u = new URL(input && input.url || input, location.origin);
      if (u.pathname !== '/g/collect' || u.searchParams.get('tid') !== GA_ID) return false;
      readChoice();
      return !granted || choice !== 'granted' || blocked() || loadFailed;
    } catch (_) { return false; }
  }
  function guardTransport() {
    if (guarded) return;
    var nav = window.navigator || {}, beacon = nav.sendBeacon, fetch = window.fetch;
    if (typeof beacon === 'function') nav.sendBeacon = function (url) {
      if (blockedBatch(url)) return false;
      return beacon.apply(this, arguments);
    };
    if (typeof fetch === 'function') window.fetch = function (input) {
      if (blockedBatch(input)) return Promise.reject(new DOMException('Consent withdrawn', 'AbortError'));
      return fetch.apply(this, arguments);
    };
    guarded = true;
  }
  function startGA() {
    if (!enabled()) return;
    if (!cmpListening && typeof window.__tcfapi === 'function') {listenForCMP();return;}
    try { guardTransport(); } catch (_) {loadFailed = true;applyPreference();return;}
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    if (!window.TS_ANALYTICS_BOOTSTRAPPED) {
      window.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      window.gtag('set','ads_data_redaction',true);window.gtag('set','url_passthrough',false);
      window.TS_ANALYTICS_BOOTSTRAPPED=true;
    }
    setAnalytics(true);
    if (gaReady || loading) return;
    function failed() {
      loading = false; loadFailed = true;
      if (script) script.remove();
      applyPreference();
    }
    try {
      var script = document.createElement('script');
      script.async = true; script.referrerPolicy = 'no-referrer';
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
      script.dataset.v3GaLoader = '';
      script.onerror = failed;
      script.onload = function () {
        loading = false; gaReady = true;
        refresh();
      };
      loading = true;
      document.head.appendChild(script);
    } catch (_) { failed(); }
  }
  function configure() {
    if (configured) return;
    var origin = searchOrigin();
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, {
      send_page_view: false, page_location: 'https://tilessurvive.net' + safePath(),
      page_referrer: origin, ignore_referrer: !origin, page_title: 'TilesSurvive.net | ' + pageType(),
      cookie_expires: LIFETIME, cookie_update: false,
      allow_google_signals: false, allow_ad_personalization_signals: false
    });
    configured = true;
  }
  function send(name, extra) {
    if (SCHEMA.events.indexOf(name) === -1) return false;
    syncGACollection();
    if (!enabled() || !gaReady || typeof window.gtag !== 'function' || (name === 'page_view' && pageSent)) return false;
    var payload = Object.assign(base(), SCHEMA.dimensions(extra));
    payload.page_location = 'https://tilessurvive.net' + safePath();payload.page_referrer = searchOrigin();
    payload.page_title = 'TilesSurvive.net | ' + pageType();payload.send_to = GA_ID;
    try { window.gtag('event', name, payload); } catch (_) { return false; }
    if (name === 'page_view') pageSent = true;
    return true;
  }
  function pageViews() {
    send('page_view');
    if (!guideSent && document.querySelector('[data-v3-guide]') && send('topup_guide_view', {feature: 'topup'})) guideSent = true;
    if (!landingSent && document.querySelector('[data-v5-home]') && send('landing_view', {ui_version:uiVersion()})) landingSent = true;
  }
  function kind(anchor) {
    if (!anchor) return '';
    if (anchor.href === TEN) return 'external';
    try {
      var url = new URL(anchor.href, location.origin);
      if (url.origin !== location.origin) return '';
      if (new RegExp('^/(' + Array.from(LOCALES).join('|') + ')/top-up/(?:index\\.html)?$').test(url.pathname)) return 'internal';
      if (anchor.dataset.v3Cta === 'free' && new RegExp('^/(' + Array.from(LOCALES).join('|') + ')/events/daily-missions/$').test(url.pathname)) return 'free';
    } catch (_) {}
    return '';
  }
  function dimensions(anchor) {
    var placement = anchor.dataset.v3Placement || (anchor.classList.contains('ts-lootbar') ? 'banner' : 'content');
    var feature = anchor.dataset.v3Feature || pageType();
    var result={placement: PLACEMENTS.has(placement) ? placement : 'content', feature: FEATURES.has(feature) ? feature : 'content', destination_type: kind(anchor), creative_type: anchor.classList.contains('ts-lootbar') ? 'banner' : 'text_link'};
    if(document.querySelector('[data-v5-home]'))result.ui_version=uiVersion();
    var tenPlacement=anchor.getAttribute('data-ten-placement');
    if(TEN_PLACEMENTS.has(tenPlacement)){result.ten_placement=tenPlacement;result.component=anchor.hasAttribute('data-ten-view')?'ten_banner':'ten_program';result.ui_version='v6.1';if(anchor.hasAttribute('data-ten-view'))result.destination_type='external';}
    return result;
  }
  var seen = new WeakSet(), observed = new WeakSet(), timers = new Map(), ratios = new Map(), observer,tenBannerSeen=false;
  function stop(anchor) { clearTimeout(timers.get(anchor)); timers.delete(anchor); }
  function start(anchor) {
    if (!enabled() || document.hidden || seen.has(anchor) || (anchor.hasAttribute('data-ten-view')&&tenBannerSeen) || timers.has(anchor) || (ratios.get(anchor) || 0) < 0.6) return;
    timers.set(anchor, setTimeout(function () {
      timers.delete(anchor);
      if (!enabled() || document.hidden || !anchor.isConnected || (ratios.get(anchor) || 0) < 0.6 || seen.has(anchor) || (anchor.hasAttribute('data-ten-view')&&tenBannerSeen)) return;
      if (send('affiliate_viewable', dimensions(anchor))) {
        if(anchor.hasAttribute('data-ten-view'))tenBannerSeen=true;
        seen.add(anchor); ratios.delete(anchor); observer.unobserve(anchor);
      }
    }, 1000));
  }
  function updateControls() {
    var state = blocked() || loadFailed ? 'blocked' : choice === 'denied' ? 'stopped' : enabled() ? 'active' : 'pending';
    document.querySelectorAll('[data-analytics-status]').forEach(function (p) {
      p.textContent = (p.dataset[state] || p.dataset.stopped) + ((window.navigator || {}).globalPrivacyControl === true ? ' (GPC)' : '');
    });
    document.querySelectorAll('[data-analytics-stop]').forEach(function (button) { button.setAttribute('aria-pressed',String(choice === 'denied')); });
    document.querySelectorAll('[data-analytics-resume]').forEach(function (button) {
      button.setAttribute('aria-disabled',String(blocked()));
      button.setAttribute('aria-pressed',String(enabled()));
    });
  }
  function installControls() {
    var footer = document.querySelector('footer');
    if (!footer || document.querySelector('[data-analytics-stop]') || typeof window.fetch !== 'function') return;
    var lang = document.documentElement.dataset.lang;
    if (!LOCALES.has(lang)) return;
    window.fetch('/data/analytics-privacy-copy.json?v=50de28e351e9', {credentials:'omit',referrerPolicy:'no-referrer'})
      .then(function (response) { return response.json(); })
      .then(function (dict) {
        var t = dict.locales[lang], panel = document.createElement('details');
        panel.dataset.tsAnalyticsChoice = '';
        panel.style.cssText = 'grid-column:1/-1;flex-basis:100%;width:100%;max-width:72rem;box-sizing:border-box;padding:.65rem;text-align:start;line-height:1.6;overflow-wrap:anywhere';
        function add(tag, label) {
          var el = document.createElement(tag);el.textContent = label;panel.appendChild(el);return el;
        }
        add('summary', t.bannerTitle).style.cssText = 'cursor:pointer;text-decoration:underline;padding:.45rem;font-weight:600';
        add('p', t.bannerBody);
        var link = add('a', t.settings);link.href = '/' + lang + '/privacy/#article-section-4';
        var status = add('p', '');status.setAttribute('role','status');status.dataset.analyticsStatus = '';
        ['pending','blocked','stopped','active'].forEach(function (key) {status.dataset[key] = t[key];});
        ['stop','resume'].forEach(function (key) {
          var button = add('button', t[key]);button.type = 'button';button.setAttribute('data-analytics-' + key,'');
          button.style.cssText = 'font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:.45rem;padding:.5rem .85rem;margin:.25rem;cursor:pointer;min-height:44px;max-width:100%;white-space:normal';
        });
        footer.insertBefore(panel, footer.firstChild);updateControls();
      }).catch(function () { /* The static privacy page retains both controls. */ });
  }
  function applyPreference() {
    if (parked) return false;
    scheduleExpiry();syncGACollection();updateControls();
    if (enabled()) {
      startGA();
      if (gaReady && enabled()) {configure();pageViews();ratios.forEach(function (_, a) {start(a);});}
    } else {
      timers.forEach(function (_, a) {stop(a);});
      if (granted) {setAnalytics(false);clearAnalyticsCookies();}
      else if (choice !== 'granted' || privacySignal() || cmpBlocked || savedVeto) clearAnalyticsCookies();
    }
    return enabled();
  }
  function stopAnalytics() {
    // Revoke before any storage operation. Deletion can succeed at quota.
    choice = 'denied'; expires = 0; localVeto = true;
    try { window.localStorage.removeItem(CHOICE); } catch (_) {}
    try { window.localStorage.setItem(OBJECTION_KEY,'true'); } catch (_) {}
    try { window.localStorage.setItem(CHOICE,JSON.stringify({decision:'denied',at:Date.now()})); } catch (_) {}
    try {
      if (window.localStorage.getItem(OBJECTION_KEY) === 'true' ||
          JSON.parse(window.localStorage.getItem(CHOICE)).decision === 'denied') localVeto = false;
    } catch (_) {}
    applyPreference();return true;
  }
  function allowAnalytics() {
    if (blocked() || !production() || !idsValid || !pageMetadata()) return;
    try {
      window.localStorage.setItem(CHOICE,JSON.stringify({decision:'granted',at:Date.now()}));
      window.localStorage.removeItem(OBJECTION_KEY);
      loadFailed = false; localVeto = false;
      refresh();
    } catch (_) {unavailable = true;applyPreference();}
  }
  // The public retry API never creates or overrides a visitor decision.
  function resumeAnalytics() {readChoice();loadFailed=false;return applyPreference();}
  function listenForCMP() {
    if (cmpListening || typeof window.__tcfapi !== 'function') return;
    cmpListening = true;
    cmpBlocked = true;
    try {
      window.__tcfapi('addEventListener', 2, function (tc, ok) {
        // A confirmed veto follows the visitor onto pages without an ad loader.
        // A subsequent CMP grant clears only this veto, never an analytics refusal.
        if (ok && tc && tc.gdprApplies === true && ['tcloaded','useractioncomplete'].includes(tc.eventStatus)) {
          var storage = tc.purpose && tc.purpose.consents && tc.purpose.consents[1];
          try {
            if (storage === false) {
              if (choice === 'granted') window.localStorage.removeItem(CHOICE);
              window.localStorage.setItem(CMP_VETO,'true');
            } else if (storage === true) window.localStorage.removeItem(CMP_VETO);
          } catch (_) { if (storage === false) stopAnalytics(); }
        }
        // Storage permission is a veto only. Ad purposes cannot opt anyone into GA.
        cmpBlocked = !(ok && tc && (tc.gdprApplies === false ||
          (tc.gdprApplies === true && ['tcloaded','useractioncomplete'].includes(tc.eventStatus) &&
            tc.purpose && tc.purpose.consents && tc.purpose.consents[1] === true)));
        refresh();
      });
    } catch (_) {cmpListening = false;}
    refresh();
  }
  window.TS_ANALYTICS = Object.freeze({track:send,isEnabled:enabled,stop:stopAnalytics,resume:resumeAnalytics});
  window.TS_V3_AFFILIATE = Object.freeze({
    trackFeature: function (feature, action) {
      if (!FEATURES.has(feature) || !ACTIONS.has(action)) return false;
      return send('v3_feature_use', {feature: feature, action: action});
    },
    trackLanding: function (action, section) {
      if(!document.querySelector('[data-v5-home]')||!ACTIONS.has(action)||SCHEMA.dimensions({section:section}).section!==section)return false;
      return send('landing_use',{ui_version:uiVersion(),action:action,section:section});
    },
    trackCoupon: function () { return send('coupon_copy',{feature:'coupon',action:'copy'}); },
    trackTen: function (action, placement) {
      if(!TEN_ACTIONS.has(action)||!TEN_PLACEMENTS.has(placement)||!document.querySelector('[data-v61-ten]'))return false;
      return send('ten_program_use',{ui_version:'v6.1',component:'ten_program',action:action,ten_placement:placement});
    }
  });
  document.addEventListener('click', function (event) {
    var target = event.target && (event.target.nodeType === 1 ? event.target : event.target.parentElement);
    if (!target || !target.closest) return;
    if (target.closest('[data-analytics-stop]')) { stopAnalytics(); return; }
    if (target.closest('[data-analytics-resume]')) { if (event.isTrusted === true) allowAnalytics(); return; }
    if (target.closest('[data-bookmark-cta]:not([data-ten-bookmark])')) {
      var hint = document.querySelector('[data-bookmark-hint]');
      if (hint) hint.hidden = false;
    }
    var anchor = target.closest('a[href]'), destination = kind(anchor);
    if (!destination) return;
    // One click has one semantic event; an outbound click is not a purchase.
    send(destination === 'external' ? 'lootbar_outbound_click' : destination === 'free' ? 'free_progress_open' : 'topup_guide_open', dimensions(anchor));
  });
  function scan(root) {
    var selector='a[href],[data-ten-view]',nodes = root.matches && root.matches(selector) ? [root].concat(Array.from(root.querySelectorAll(selector))) : Array.from(root.querySelectorAll(selector));
    nodes.forEach(function (anchor) {
      var banner=anchor.matches('[data-v61-ten="banner"][data-ten-view][data-ten-placement="banner"]');
      if ((banner||(kind(anchor)&&!anchor.closest('[data-ten-view]'))) && !observed.has(anchor)) { observed.add(anchor); observer.observe(anchor); }
    });
  }
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        ratios.set(entry.target, entry.intersectionRatio);
        if (entry.intersectionRatio >= 0.6) start(entry.target); else stop(entry.target);
      });
    }, {threshold: [0, 0.6, 1]});
    scan(document);
    if ('MutationObserver' in window) new MutationObserver(function (records) {
      records.forEach(function (record) { record.addedNodes.forEach(function (node) { if (node.nodeType === 1) scan(node); }); });
      ratios.forEach(function (_, anchor) { if (!anchor.isConnected) { stop(anchor); ratios.delete(anchor); observer.unobserve(anchor); } });
    }).observe(document.body, {childList: true, subtree: true});
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) timers.forEach(function (_, a) { stop(a); });
      else ratios.forEach(function (_, a) { start(a); });
    });
  }
  // A restored document has a new visible visit but does not rerun this script.
  // Read the current objection before the delayed cross-document storage event.
  window.addEventListener('pagehide', function (event) {
    if (event.persisted) parked = true;
  });
  window.addEventListener('pageshow', function (event) {
    if (!event.persisted || !parked) return;
    parked = false; pageSent = false;
    refresh();
  });
  window.addEventListener('storage', function (event) {
    if ([CHOICE,OBJECTION_KEY,OLD_KEY,CMP_VETO,null].includes(event.key)) refresh();
  });
  window.addEventListener('focus', refresh);
  window.addEventListener('load', listenForCMP);
  installControls();
  readChoice();
  listenForCMP();
  // Subscribe even when the ad CMP arrives after the window load event.
  var fc = window.googlefc = window.googlefc || {};
  fc.callbackQueue = fc.callbackQueue || [];
  fc.callbackQueue.push({CONSENT_API_READY: listenForCMP});
  refresh();
})();
