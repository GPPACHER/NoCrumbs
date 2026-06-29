// Cookie Rejector v2 - Grey Edition
// Allows Performance + Necessary, blocks Advertising + Functional + Unknown
// Site-specific toggle support

const STRICTLY_NECESSARY_PATTERNS = [
  /session/i, /sess/i, /auth/i, /login/i, /token/i,
  /csrf/i, /xsrf/i, /nonce/i,
  /secure/i, /samesite/i, /__Host-/i, /__Secure-/i,
  /cart/i, /basket/i, /checkout/i, /payment/i,
  /consent/i, /cookieconsent/i, /cookie_notice/i,
  /gdpr/i, /ccpa/i, /privacy/i,
  /lang/i, /locale/i, /country/i, /region/i,
  /theme/i, /darkmode/i, /fontsize/i,
  /_csrf/i, /csrf_/i, /_token/i,
  /^wp-settings/, /^wordpress_/i, /^comment_/i,
  /^woocommerce_/i, /^shopify_/i,
  /^cf_/i, /^__cf/i, /^__cflb/i,
];

const PERFORMANCE_COOKIES = [
  '_ga', '_gid', '_gat', '_gac', '_ga_', '_gcl',
  's_cc', 's_sq', 's_vi', 's_fid', 'AMCV_', 'AMCVS_',
  'mp_', 'mixpanel',
  '_hj', 'hjSession', 'hjid',
  'NR_', 'NREUM', 'JSESSIONID-NR',
  '_prum', 'PRUM_EPISODES',
  '__cf_bm', '__cfruid',
  /perf/i, /timing/i, /latency/i, /speed/i,
  /loadtime/i, /responsetime/i, /metric/i,
  /analytics/i, /track/i, /monitor/i,
  /rum/i, /realuser/i,
  /ab_test/i, /abtest/i, /experiment/i, /variant/i,
  /sentry/i, /bugsnag/i, /raygun/i, /rollbar/i,
];

const ADVERTISING_PATTERNS = [
  '_gcl_au', '1P_JAR', 'NID', 'IDE', 'ANID',
  '_fbp', 'fr', 'tr', 'datr', 'c_user', 'xs',
  '__gads', '__gpi', '__gpi_opt_out',
  'uid', 'opt', 'crt_', 'cto_',
  't_gid', 'taboola_', 'outbrain_',
  /ad_/i, /ads_/i, /advert/i, /campaign/i,
  /retarget/i, /remarket/i, /pixel/i, /tracking/i,
  /doubleclick/i, /googlesyndication/i,
  /affiliate/i, /ref_/i, /utm_/i, /source/i,
];

const FUNCTIONAL_PATTERNS = [
  /twitter/i, /facebook/i, /instagram/i, /linkedin/i,
  /youtube/i, /vimeo/i, /tiktok/i,
  /intercom/i, /zendesk/i, /drift/i, /crisp/i,
  /tawk/i, /livechat/i, /chatra/i,
  /preference/i, /settings/i, /customize/i,
  /recommendation/i, /suggested/i,
  /disqus/i, /gravatar/i, /addthis/i, /sharethis/i,
];

const STORAGE_KEYS = {
  GLOBAL_ENABLED: 'globalEnabled',
  SITE_OVERRIDES: 'siteOverrides'
};

let globalEnabled = true;
let siteOverrides = {};

async function loadSettings() {
  const result = await browser.storage.local.get([
    STORAGE_KEYS.GLOBAL_ENABLED,
    STORAGE_KEYS.SITE_OVERRIDES
  ]);
  globalEnabled = result[STORAGE_KEYS.GLOBAL_ENABLED] !== false;
  siteOverrides = result[STORAGE_KEYS.SITE_OVERRIDES] || {};
}

async function saveSettings() {
  await browser.storage.local.set({
    [STORAGE_KEYS.GLOBAL_ENABLED]: globalEnabled,
    [STORAGE_KEYS.SITE_OVERRIDES]: siteOverrides
  });
}

function isBlockingActive(url) {
  if (!globalEnabled) return false;
  
  try {
    const hostname = new URL(url).hostname;
    const variants = [hostname, hostname.replace(/^www\./, ''), 'www.' + hostname.replace(/^www\./, '')];
    
    for (const variant of variants) {
      if (siteOverrides[variant] === false) return false;
      if (siteOverrides[variant] === true) return true;
    }
    
    return true;
  } catch (e) {
    return globalEnabled;
  }
}

function getCookieCategory(cookieName) {
  if (matchesPattern(cookieName, STRICTLY_NECESSARY_PATTERNS)) return 'necessary';
  if (matchesPattern(cookieName, PERFORMANCE_COOKIES)) return 'performance';
  if (matchesPattern(cookieName, ADVERTISING_PATTERNS)) return 'advertising';
  if (matchesPattern(cookieName, FUNCTIONAL_PATTERNS)) return 'functional';
  return 'unknown';
}

function matchesPattern(cookieName, patterns) {
  return patterns.some(pattern => {
    if (typeof pattern === 'string') {
      return cookieName.toLowerCase() === pattern.toLowerCase();
    }
    return pattern.test(cookieName);
  });
}

function blockSetCookieHeader(details) {
  if (!isBlockingActive(details.url)) {
    return {};
  }

  const headers = details.responseHeaders || [];
  const newHeaders = [];
  let blockedCount = 0;

  for (const header of headers) {
    if (header.name.toLowerCase() !== 'set-cookie') {
      newHeaders.push(header);
      continue;
    }

    const cookieName = header.value.split('=')[0].trim();
    const category = getCookieCategory(cookieName);

    if (category === 'necessary' || category === 'performance') {
      newHeaders.push(header);
    } else {
      blockedCount++;
      logAction('blocked-header', details.url, cookieName, category);
    }
  }

  if (blockedCount > 0) {
    return { responseHeaders: newHeaders };
  }
  return {};
}

async function removeNonEssentialCookies(tabId) {
  try {
    const tabs = tabId ? [await browser.tabs.get(tabId)] : await browser.tabs.query({ active: true, currentWindow: true });
    
    for (const tab of tabs) {
      if (!tab?.url || tab.url.startsWith('about:') || tab.url.startsWith('moz-extension:')) {
        continue;
      }

      if (!isBlockingActive(tab.url)) continue;

      const url = new URL(tab.url);
      const cookies = await browser.cookies.getAll({ domain: url.hostname });
      
      for (const cookie of cookies) {
        const category = getCookieCategory(cookie.name);
        if (category === 'advertising' || category === 'functional' || category === 'unknown') {
          await browser.cookies.remove({
            url: (cookie.secure ? 'https://' : 'http://') + cookie.domain + cookie.path,
            name: cookie.name,
            storeId: cookie.storeId
          });
          logAction('removed', tab.url, cookie.name, category);
        }
      }
    }
  } catch (e) {
    console.error('Cookie removal error:', e);
  }
}

browser.webRequest.onHeadersReceived.addListener(
  blockSetCookieHeader,
  { urls: ['<<all_urls>'] },
  ['blocking', 'responseHeaders']
);

browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    removeNonEssentialCookies(tabId);
  }
});

if (browser.alarms) {
  browser.alarms.create('cleanup', { periodInMinutes: 5 });
  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'cleanup') {
      removeNonEssentialCookies();
    }
  });
} else {
  setInterval(() => removeNonEssentialCookies(), 5 * 60 * 1000);
}

const ACTION_LOG = [];
const MAX_LOG = 1000;

function logAction(action, url, cookieName, category) {
  const entry = {
    timestamp: new Date().toISOString(),
    action,
    domain: new URL(url).hostname,
    cookieName,
    category
  };
  ACTION_LOG.unshift(entry);
  if (ACTION_LOG.length > MAX_LOG) ACTION_LOG.pop();
  updateBadge();
}

function updateBadge() {
  const recent = ACTION_LOG.filter(e => 
    Date.now() - new Date(e.timestamp).getTime() < 60000
  ).length;
  
  const text = globalEnabled ? (recent > 0 ? String(recent) : '') : 'OFF';
  const color = globalEnabled ? '#555555' : '#333333';
  
  browser.browserAction.setBadgeText({ text });
  browser.browserAction.setBadgeBackgroundColor({ color });
}

async function getCurrentSiteInfo() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tabs[0]?.url) return null;
  
  try {
    const url = new URL(tabs[0].url);
    return {
      hostname: url.hostname,
      isEnabled: isBlockingActive(tabs[0].url),
      globalEnabled: globalEnabled
    };
  } catch (e) {
    return null;
  }
}

async function toggleSite(hostname, enabled) {
  siteOverrides[hostname] = enabled;
  await saveSettings();
  updateBadge();
  
  if (enabled) {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    if (tabs[0]) removeNonEssentialCookies(tabs[0].id);
  }
}

async function toggleGlobal(enabled) {
  globalEnabled = enabled;
  await saveSettings();
  updateBadge();
}

browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    await loadSettings();
    
    if (message.action === 'getStats') {
      const stats = {
        totalBlocked: ACTION_LOG.filter(e => e.action === 'blocked-header').length,
        totalRemoved: ACTION_LOG.filter(e => e.action === 'removed').length,
        byCategory: {},
        globalEnabled: globalEnabled,
        currentSite: await getCurrentSiteInfo()
      };
      
      for (const entry of ACTION_LOG) {
        stats.byCategory[entry.category] = (stats.byCategory[entry.category] || 0) + 1;
      }
      
      sendResponse(stats);
    }
    
    if (message.action === 'getLog') {
      sendResponse(ACTION_LOG.slice(0, 100));
    }
    
    if (message.action === 'toggleGlobal') {
      await toggleGlobal(message.enabled);
      sendResponse({ success: true, enabled: globalEnabled });
    }
    
    if (message.action === 'toggleSite') {
      await toggleSite(message.hostname, message.enabled);
      sendResponse({ success: true, hostname: message.hostname, enabled: message.enabled });
    }
    
    if (message.action === 'manualClean') {
      await removeNonEssentialCookies();
      sendResponse({ success: true });
    }
  })();
  
  return true;
});

loadSettings().then(updateBadge);