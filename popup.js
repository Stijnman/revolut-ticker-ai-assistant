document.addEventListener('DOMContentLoaded', () => {
  const countElement = document.getElementById('count');
  const logDiv = document.getElementById('log');
  logDiv.textContent = 'Reading local memory status...';

  // Load memory stats; an unavailable count is not evidence that memory is empty.
  chrome.storage.local.get(['tickerMemory'], (result) => {
    if (chrome.runtime.lastError || !result) {
      countElement.textContent = 'Unavailable';
      logDiv.textContent = 'Could not load local memory count.';
      return;
    }
    const count = result.tickerMemory ? Object.keys(result.tickerMemory).length : 0;
    countElement.textContent = count;
    logDiv.textContent = 'Local memory count loaded.';
  });

  // Clear memory button; only confirm deletion on a successful storage callback.
  document.getElementById('clear').addEventListener('click', () => {
    chrome.storage.local.remove('tickerMemory', () => {
      if (chrome.runtime.lastError) {
        logDiv.textContent = 'Could not clear local memory. Retry to confirm deletion.';
        return;
      }
      countElement.textContent = '0';
      logDiv.textContent = 'Memory cleared';
    });
  });
});
