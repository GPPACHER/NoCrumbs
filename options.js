const BLOCKED_EXAMPLES = [
  '_ga', '_gid', '_gat', '_gac', 's_cc', 's_sq', 's_vi',
  '_hj*', 'mp_*', 'mixpanel', 'NR_*', 'NREUM', '_prum',
  '*perf*', '*timing*', '*latency*', '*metric*', '*analytics*',
  '*track*', '*rum*', '*ab_test*', '*experiment*', '*sentry*',
  '_gcl_au', '1P_JAR', 'NID', 'IDE', 'ANID', '_fbp', 'fr',
  '__gads', '__gpi', 'uid', 'crt_*', 'cto_*', '*ad_*', '*ads_*',
  '*pixel*', '*tracking*', '*retarget*', '*affiliate*', '*utm_*',
  '*twitter*', '*facebook*', '*instagram*', '*youtube*',
  '*intercom*', '*zendesk*', '*drift*', '*crisp*', '*tawk*',
  '*disqus*', '*preference*', '*recommendation*'
];

const ALLOWED_EXAMPLES = [
  'session*', '*sess*', '*auth*', '*login*', '*token*',
  'csrf*', 'xsrf*', '*nonce*', '*secure*', '__Host-*', '__Secure-*',
  '*cart*', '*basket*', '*checkout*', '*consent*', '*gdpr*',
  '*lang*', '*locale*', '*theme*', '*darkmode*',
  '_ga', '_gid', '_gat', 's_cc', 's_sq', 'mp_*', 'mixpanel',
  '_hj*', 'NR_*', 'NREUM', '_prum', '*perf*', '*timing*'
];

function renderList(elementId, items, className) {
  const el = document.getElementById(elementId);
  el.innerHTML = items.map(c => `<span class="${className}">${c}</span>`).join(', ');
}

renderList('blockedList', BLOCKED_EXAMPLES, 'blocked');
renderList('allowedList', ALLOWED_EXAMPLES, 'allowed');