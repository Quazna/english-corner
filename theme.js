(() => {
  const storageKey = 'englishCornerTheme';
  const root = document.documentElement;
  let initialTheme = 'light';

  try {
    initialTheme = localStorage.getItem(storageKey) === 'dark' ? 'dark' : 'light';
  } catch {
    // Keep the page usable when browser storage is unavailable.
  }

  function refreshButton() {
    const button = document.querySelector('#themeToggle');
    if (!button) return;
    const dark = root.dataset.theme === 'dark';
    button.setAttribute('aria-pressed', String(dark));
    button.setAttribute('aria-label', dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối');
    button.title = dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';
    button.querySelector('.theme-icon').textContent = dark ? '☀' : '☾';
    button.querySelector('.theme-label').textContent = dark ? 'Sáng' : 'Tối';
  }

  function setTheme(theme, save = false) {
    root.dataset.theme = theme;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = theme === 'dark' ? '#171916' : '#fbf8f2';
    if (save) {
      try {
        localStorage.setItem(storageKey, theme);
      } catch {
        // The selected theme remains active for this page.
      }
    }
    refreshButton();
  }

  setTheme(initialTheme);
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('#themeToggle');
    if (button) button.addEventListener('click', () => {
      setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
    });
    refreshButton();
  });
})();
