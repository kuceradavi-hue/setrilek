try {
  var storedScheme = localStorage.getItem('setrilek:color-scheme');
  var isLight = storedScheme === 'light';
  var isDark = storedScheme === 'dark';
  var systemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  var resolved = isDark ? 'dark' : isLight ? 'light' : systemDark ? 'dark' : 'light';

  if (isLight || isDark) {
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = storedScheme;
  }

  document.documentElement.dataset.theme = resolved;

  var themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute('content', resolved === 'dark' ? '#101411' : '#f9f7f2');
  }
} catch (e) {}
