document.querySelectorAll('.abstract-toggle').forEach((button) => {
  button.addEventListener('click', () => {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    const expanded = button.getAttribute('aria-expanded') === 'true';

    // One panel per paper: opening one closes the others, so the new panel
    // appears right under the buttons instead of below a long abstract.
    if (!expanded) {
      button.closest('.links').querySelectorAll('.abstract-toggle[aria-expanded="true"]').forEach((other) => {
        other.setAttribute('aria-expanded', 'false');
        other.classList.remove('active');
        document.getElementById(other.getAttribute('aria-controls')).hidden = true;
      });
    }

    button.setAttribute('aria-expanded', String(!expanded));
    button.classList.toggle('active', !expanded);
    button.dataset.touched = '';
    panel.hidden = expanded;
  });
});

document.querySelectorAll('.email-copy').forEach((button) => {
  let copyTimer;

  button.addEventListener('click', async () => {
    const email = button.dataset.email;
    const status = button.parentElement.querySelector('.email-copy-status');

    let copied = true;

    try {
      await navigator.clipboard.writeText(email);
    } catch (error) {
      const textarea = document.createElement('textarea');
      textarea.value = email;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      copied = document.execCommand('copy');
      textarea.remove();
    }

    // Don't announce a copy that did not happen; the mailto link sits right beside.
    if (!copied) return;

    button.classList.add('copied');
    status.textContent = 'Email address copied';

    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      button.classList.remove('copied');
      status.textContent = '';
    }, 1300);
  });
});

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

document.querySelectorAll('.drag-scroll').forEach((slider) => {
  let active = false;
  let dragged = false;
  let startX = 0;
  let startScroll = 0;

  slider.addEventListener('pointerdown', (event) => {
    // Touch and pen use native scrolling; drag-to-scroll is for mice only.
    if (event.pointerType !== 'mouse') return;
    active = true;
    dragged = false;
    startX = event.clientX;
    startScroll = slider.scrollLeft;
    slider.classList.add('dragging');
    // Capture on the target, not the slider: capturing on the slider retargets
    // pointerup/click to it and the card links never fire.
    event.target.setPointerCapture(event.pointerId);
  });

  slider.addEventListener('pointermove', (event) => {
    if (!active) return;
    const distance = event.clientX - startX;
    if (Math.abs(distance) > 4) dragged = true;
    slider.scrollLeft = startScroll - distance;
  });

  ['pointerup', 'pointercancel', 'pointerleave'].forEach((eventName) => {
    slider.addEventListener(eventName, () => {
      active = false;
      slider.classList.remove('dragging');
      // Deferred: the click (if any) is dispatched before timer callbacks, so the
      // guard below still suppresses it, but a drag that ends without a click
      // cannot leave the flag set and swallow the next activation.
      window.setTimeout(() => { dragged = false; }, 0);
    });
  });

  slider.addEventListener('click', (event) => {
    if (!dragged) return;
    event.preventDefault();
    event.stopPropagation();
    dragged = false;
  }, true);

  slider.addEventListener('keydown', (event) => {
    const distance = Math.min(slider.clientWidth * 0.75, 280);

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      slider.scrollBy({ left: distance, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      slider.scrollBy({ left: -distance, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }
  });
});

const themeToggle = document.querySelector('.theme-toggle');
let themeShiftTimer;
const root = document.documentElement;

function updateThemeControl(theme) {
  const dark = theme === 'dark';
  themeToggle.setAttribute('aria-label', dark ? 'Switch to day mode' : 'Switch to night mode');
}

function applyTheme(theme, mode) {
  root.dataset.theme = theme;
  root.dataset.themeMode = mode;
  updateThemeControl(theme);
}

updateThemeControl(root.dataset.theme || 'light');

themeToggle.addEventListener('click', () => {
  const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(theme, 'manual');

  // Restart the spin even when the button is clicked repeatedly.
  themeToggle.classList.remove('spin');
  void themeToggle.offsetWidth;
  themeToggle.classList.add('spin');

  // Let the colours cascade in rather than snapping over at once.
  root.classList.add('theme-shift');
  window.clearTimeout(themeShiftTimer);
  themeShiftTimer = window.setTimeout(() => root.classList.remove('theme-shift'), 700);

  try {
    localStorage.setItem('monir-theme-preference', theme);
  } catch (error) {
    // The theme still changes when storage is unavailable.
  }
});

function followLocalTheme() {
  if (root.dataset.themeMode === 'manual') return;
  const preference = window.getPreferredTheme();
  applyTheme(preference.theme, preference.mode);
}

window.setInterval(followLocalTheme, 60000);
