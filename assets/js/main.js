// Theme management and mobile nav
(function() {
  const root = document.documentElement;
  const themeToggle = document.getElementById('theme-toggle');
  const themeIcon = document.getElementById('theme-icon');
  const themeText = document.getElementById('theme-text');
  const mobileToggle = document.getElementById('mobile-toggle');
  const mainNav = document.getElementById('main-nav');

  function getPreferredTheme() {
    const saved = localStorage.getItem('theme');
    if (saved) return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function setTheme(theme) {
    root.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    if (themeIcon && themeText) {
      if (theme === 'dark') {
        themeIcon.innerHTML = '&#9728;'; // Sun symbol
        themeText.textContent = 'Light';
      } else {
        themeIcon.innerHTML = '&#9790;'; // Moon symbol
        themeText.textContent = 'Dark';
      }
    }
  }

  // Initial theme setup
  const currentTheme = getPreferredTheme();
  setTheme(currentTheme);

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const active = root.getAttribute('data-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      setTheme(active === 'dark' ? 'light' : 'dark');
    });
  }

  // Mobile menu toggle
  if (mobileToggle && mainNav) {
    mobileToggle.addEventListener('click', () => {
      const isOpen = mainNav.classList.contains('open');
      if (isOpen) {
        mainNav.classList.remove('open');
        mobileToggle.setAttribute('aria-expanded', 'false');
      } else {
        mainNav.classList.add('open');
        mobileToggle.setAttribute('aria-expanded', 'true');
      }
    });
  }

  // Listen to system theme changes if user hasn't explicitly set preference
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!localStorage.getItem('theme')) {
      setTheme(e.matches ? 'dark' : 'light');
    }
  });

  // A deterministic, user-controlled scrubber for the paired DSEC recording.
  const eventDemo = document.getElementById('event-demo');
  const eventScrubber = document.getElementById('event-demo-scrubber');
  const eventPosition = document.getElementById('event-demo-position');
  const eventSprite = eventDemo && eventDemo.querySelector('.event-demo-sprite');
  if (eventDemo && eventScrubber && eventPosition && eventSprite) {
    const columns = 6;
    const rows = 5;
    const frameCount = 30;
    const renderEventFrame = () => {
      const frame = Number(eventScrubber.value);
      const column = frame % columns;
      const row = Math.floor(frame / columns);
      const x = columns > 1 ? (column / (columns - 1)) * 100 : 0;
      const y = rows > 1 ? (row / (rows - 1)) * 100 : 0;
      eventSprite.style.backgroundPosition = `${x}% ${y}%`;
      eventPosition.value = `Sample ${frame + 1} of ${frameCount}`;
      eventScrubber.setAttribute('aria-valuetext', `Sample ${frame + 1} of ${frameCount}`);
    };
    eventDemo.classList.add('is-scrubbable');
    eventScrubber.addEventListener('input', renderEventFrame);
    renderEventFrame();
  }
})();
