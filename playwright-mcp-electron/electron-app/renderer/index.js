window.addEventListener('DOMContentLoaded', () => {
  const info = document.getElementById('runtime-info');
  if (info && window.electronApp) {
    info.textContent = `Electron version: ${window.electronApp.version}`;
  }
});
