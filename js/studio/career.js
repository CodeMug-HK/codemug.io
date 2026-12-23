// The DOM owns the résumé selection, including when WebGL or motion is disabled.
export function setupCareer(wake) {
  const section = document.querySelector('#journey');
  if (!section) return;
  const card = section.querySelector('.career');
  const dial = card.querySelector('.dial');
  const list = section.querySelector('.j-list');
  const rows = [...list.querySelectorAll('.j-row')];
  const [back, next] = card.querySelectorAll('button');
  const status = card.querySelector('.career-status');
  const pad = (n) => String(n).padStart(2, '0');
  let current = -1;

  function select(i, announce = false) {
    if (i === current || !rows[i]) return;
    rows[current]?.setAttribute('aria-pressed', 'false');
    current = i;
    const row = rows[i];
    row.setAttribute('aria-pressed', 'true');
    const role = row.querySelector('.role').textContent;
    const dates = row.querySelector('.yr').textContent;
    const title = row.querySelector('.name').firstChild.textContent.trim();
    card.querySelector('.career-title').textContent = title;
    card.querySelector('.dial-role').textContent = role;
    card.querySelector('.dial-year').textContent = dates.slice(0, 4);
    card.querySelector('.dial-count').textContent = `${pad(i + 1)} / ${rows.length}`;
    back.setAttribute('aria-disabled', i === 0);
    next.setAttribute('aria-disabled', i === rows.length - 1);
    dial.dataset.position = i / (rows.length - 1);
    dial.style.setProperty('--angle', `${(i - 5.5) * 25}deg`);
    if (announce) status.textContent = `${i + 1} of ${rows.length}: ${title}, ${role}, ${dates}`;
    wake();
  }

  rows.forEach((row, i) => {
    const number = row.querySelector('.ico-letter');
    number.textContent = pad(i + 1);
    number.setAttribute('aria-hidden', 'true');
    row.setAttribute('role', 'button');
    row.setAttribute(
      'aria-label',
      [...row.querySelectorAll('.role,.name,.yr')].map((part) => part.textContent).join(', '),
    );
    row.setAttribute('aria-pressed', 'false');
    row.tabIndex = 0;
    row.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') select(i);
    });
    row.addEventListener('click', () => select(i));
    row.addEventListener('focus', () => {
      select(i);
      // Keep reverse keyboard navigation clear of both sticky headers.
      if (row.matches(':focus-visible')) {
        const top = matchMedia('(max-width:900px)').matches ? card.getBoundingClientRect().bottom : 82;
        if (row.getBoundingClientRect().top < top)
          row.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    });
    row.addEventListener('keydown', (e) => {
      const steps = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: rows.length - 1 };
      if (e.key in steps) {
        e.preventDefault();
        rows[steps[e.key]]?.focus();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select(i);
      }
    });
  });
  back.addEventListener('click', () => select(current - 1, true));
  next.addEventListener('click', () => select(current + 1, true));
  dial.addEventListener('click', (e) => {
    const r = dial.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    if (Math.hypot(x, y) < 0.21 || Math.hypot(x, y) > 0.46) return;
    select(Math.round((Math.atan2(x, -y) * 180) / Math.PI / 25 + 5.5), true);
  });
  // Scrub one stop per thumb-width, with ordinary taps still selecting the studs.
  // Let the browser claim vertical panning and pinching via touch-action.
  const phone = matchMedia('(max-width: 900px)');
  let swipe;
  card.addEventListener('pointerdown', (e) => {
    swipe = null;
    if (!phone.matches || !e.isPrimary || e.button !== 0) return;
    swipe = { id: e.pointerId, index: current, x: e.clientX, y: e.clientY, active: false };
  });
  card.addEventListener('pointermove', (e) => {
    if (!swipe || e.pointerId !== swipe.id || !e.buttons) return;
    const dx = swipe.x - e.clientX;
    if (!swipe.active) {
      if (Math.abs(dx) < 10) return;
      if (Math.abs(dx) < Math.abs(e.clientY - swipe.y)) {
        swipe = null;
        return;
      }
      swipe.active = true;
      card.setPointerCapture(e.pointerId);
    }
    const step = Math.round(dx / 32);
    select(Math.min(rows.length - 1, Math.max(0, swipe.index + step)));
  });
  card.addEventListener('pointercancel', () => { swipe = null; });
  card.addEventListener('click', (e) => {
    if (swipe?.active && e.detail) e.stopPropagation();
    swipe = null;
  }, true);
  card.classList.add('ready');
  select(0);

  // Follow the actual row at the reading edge, not the pointer's percentage of
  // the whole section. Manual selection persists until the next natural scroll.
  let scheduled = false;
  function readPosition() {
    scheduled = false;
    const bounds = list.getBoundingClientRect();
    if (bounds.bottom < 0 || bounds.top > innerHeight || list.querySelector(':focus-visible')) return;
    const compact = matchMedia('(max-width:900px)').matches;
    const edge = compact ? card.getBoundingClientRect().bottom + 54 : 174;
    const index = rows.findIndex((row) => row.getBoundingClientRect().bottom > edge);
    select(index < 0 ? rows.length - 1 : index);
  }
  window.addEventListener(
    'scroll',
    () => {
      if (!scheduled) requestAnimationFrame(readPosition);
      scheduled = true;
    },
    { passive: true },
  );
}
