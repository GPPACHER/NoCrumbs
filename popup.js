document.addEventListener('DOMContentLoaded', async () => {
  const globalToggle = document.getElementById('globalToggle');
  const siteToggle = document.getElementById('siteToggle');
  const globalStatus = document.getElementById('globalStatus');
  const siteStatus = document.getElementById('siteStatus');
  const siteHostname = document.getElementById('siteHostname');
  const siteRow = document.getElementById('siteRow');

  const stats = await browser.runtime.sendMessage({ action: 'getStats' });
  
  document.getElementById('blocked').textContent = stats.totalBlocked;
  document.getElementById('removed').textContent = stats.totalRemoved;
  document.getElementById('adCount').textContent = stats.byCategory.advertising || 0;
  document.getElementById('funcCount').textContent = stats.byCategory.functional || 0;
  document.getElementById('unknownCount').textContent = stats.byCategory.unknown || 0;

  globalToggle.checked = stats.globalEnabled;
  updateGlobalStatus(stats.globalEnabled);

  if (stats.currentSite) {
    siteHostname.textContent = stats.currentSite.hostname;
    siteToggle.checked = stats.currentSite.isEnabled;
    updateSiteStatus(stats.currentSite.isEnabled, stats.globalEnabled);
  } else {
    siteRow.style.display = 'none';
  }

  globalToggle.addEventListener('change', async () => {
    const enabled = globalToggle.checked;
    updateGlobalStatus(enabled);
    
    const result = await browser.runtime.sendMessage({ 
      action: 'toggleGlobal', 
      enabled: enabled 
    });
    
    if (!enabled) {
      siteToggle.disabled = true;
      siteRow.classList.add('disabled');
      updateSiteStatus(false, false);
    } else {
      siteToggle.disabled = false;
      siteRow.classList.remove('disabled');
      updateSiteStatus(siteToggle.checked, true);
    }
  });

  siteToggle.addEventListener('change', async () => {
    const enabled = siteToggle.checked;
    const hostname = siteHostname.textContent;
    
    updateSiteStatus(enabled, globalToggle.checked);
    
    await browser.runtime.sendMessage({ 
      action: 'toggleSite', 
      hostname: hostname,
      enabled: enabled
    });
  });

  function updateGlobalStatus(enabled) {
    globalStatus.textContent = enabled ? 'Active' : 'Paused';
    globalStatus.style.color = enabled ? '#bbbbbb' : '#888888';
  }

  function updateSiteStatus(siteEnabled, globalEnabled) {
    if (!globalEnabled) {
      siteStatus.textContent = 'Global blocking paused';
      siteStatus.style.color = '#777777';
      return;
    }
    siteStatus.textContent = siteEnabled ? 'Blocking active' : 'Blocking disabled';
    siteStatus.style.color = siteEnabled ? '#bbbbbb' : '#888888';
  }

  document.getElementById('cleanNow').addEventListener('click', async () => {
    const btn = document.getElementById('cleanNow');
    btn.textContent = 'Cleaning...';
    await browser.runtime.sendMessage({ action: 'manualClean' });
    btn.textContent = 'Cleaned!';
    setTimeout(() => {
      btn.textContent = 'Clean Cookies Now';
      location.reload();
    }, 1500);
  });
});