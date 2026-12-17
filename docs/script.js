/* ============================================================
   AKASHA EYE · 阿卡西之眼
   夜裡的靈魂閱讀館 — script.js
   Three.js r170 · WebAudio · Canvas 2D · IntersectionObserver
   ============================================================ */

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

const root = document.documentElement;
const body = document.body;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (a, b, t) => a + (b - a) * t;
const random = (min, max) => min + Math.random() * (max - min);
const TAU = Math.PI * 2;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const mobileViewport = window.matchMedia('(max-width: 899px)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

const supportsObserver = 'IntersectionObserver' in window;
const supportsResizeObserver = 'ResizeObserver' in window;

const prefersReducedMotion = () => reducedMotion.matches;

const isMobile = () =>
  mobileViewport.matches ||
  (navigator.maxTouchPoints > 0 && window.innerWidth < 1100);

const isLowPower = () =>
  Boolean(navigator.connection?.saveData) ||
  (navigator.deviceMemory !== undefined && navigator.deviceMemory <= 2);

const canRender3D = () =>
  !isMobile() &&
  !isLowPower() &&
  !prefersReducedMotion();

const pixelRatio = (limit = 1.5) =>
  Math.min(window.devicePixelRatio || 1, limit);

const formatPrice = value =>
  new Intl.NumberFormat('zh-TW').format(Number(value));

/*
 * 正式聯絡管道請於上線前填入。
 * 未設定時維持 HTML 原有的隱藏狀態，不產生虛構聯絡資訊。
 */
const CONTACT = Object.freeze({
  url: '',
  label: ''
});

function listenMedia(query, callback) {
  if (query.addEventListener) {
    query.addEventListener('change', callback);
  } else {
    query.addListener(callback);
  }
}

function debounce(callback, delay = 150) {
  let timer;

  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => callback(...args), delay);
  };
}

function seededRandom(seed = 2026) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function focusElement(element) {
  if (!element) return;

  const temporary = !element.matches(
    'a[href], button, input, select, textarea, [tabindex]'
  );

  if (temporary) {
    element.setAttribute('tabindex', '-1');
    element.addEventListener('blur', () => {
      element.removeAttribute('tabindex');
    }, { once: true });
  }

  element.focus({ preventScroll: true });
}

/* ============================================================
   01 · 全站狀態與提示訊息
   ============================================================ */

const hero = $('[data-hero]');
const heroBackdrop = $('[data-hero-parallax]');
const header = $('[data-header]');
const toast = $('[data-toast]');

const state = {
  menuOpen: false,
  heroVisible: true,
  heroProgress: 0,
  activeSection: '',
  billing: 'single',
  reader: '',
  service: '',
  duration: '',
  plan: null
};

let toastTimer;
let toastHideTimer;

function showToast(message, duration = 2800) {
  if (!toast) return;

  clearTimeout(toastTimer);
  clearTimeout(toastHideTimer);

  toast.textContent = message;
  toast.hidden = false;

  requestAnimationFrame(() => {
    toast.classList.add('is-visible');
  });

  toastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');

    toastHideTimer = setTimeout(() => {
      toast.hidden = true;
      toast.textContent = '';
    }, prefersReducedMotion() ? 0 : 350);
  }, duration);
}

function updateMotionPreference() {
  root.classList.toggle('reduced-motion', prefersReducedMotion());
  root.classList.toggle('is-mobile', isMobile());

  root.style.scrollBehavior = prefersReducedMotion() ? 'auto' : '';
}

updateMotionPreference();

/* ============================================================
   02 · 行動版導覽、平滑錨點與 Scrollspy
   ============================================================ */

const menuToggle = $('[data-menu-toggle]');
const mobileMenu = $('[data-mobile-menu]');
const navLinks = $$('[data-nav-link]');
const sections = $$('[data-section]');
const backgroundRegions = [
  $('main'),
  $('footer'),
  $('[data-audio-control]')
].filter(Boolean);

let menuCloseTimer;
let scrollFrame = 0;
let previousScroll = window.scrollY;

function setBackgroundInert(inert) {
  for (const element of backgroundRegions) {
    if ('inert' in element) element.inert = inert;
  }
}

function openMenu() {
  if (state.menuOpen || !mobileMenu || !menuToggle) return;

  clearTimeout(menuCloseTimer);

  state.menuOpen = true;
  mobileMenu.hidden = false;
  mobileMenu.removeAttribute('aria-hidden');

  menuToggle.setAttribute('aria-expanded', 'true');
  menuToggle.setAttribute('aria-label', '關閉導覽選單');
  menuToggle.classList.add('is-open');

  body.classList.add('menu-open');
  header?.classList.add('menu-open', 'is-menu-open');

  setBackgroundInert(true);

  requestAnimationFrame(() => {
    if (!state.menuOpen) return;

    mobileMenu.classList.add('is-open', 'is-visible');

    const firstLink = $('a[aria-current="location"]', mobileMenu)
      || $('a', mobileMenu);

    firstLink?.focus({ preventScroll: true });
  });
}

function closeMenu({ restoreFocus = true, immediate = false } = {}) {
  if (!mobileMenu || !menuToggle) return;

  clearTimeout(menuCloseTimer);

  const wasOpen = state.menuOpen;
  state.menuOpen = false;

  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', '開啟導覽選單');
  menuToggle.classList.remove('is-open');

  mobileMenu.classList.remove('is-open', 'is-visible');

  body.classList.remove('menu-open');
  header?.classList.remove('menu-open', 'is-menu-open');

  setBackgroundInert(false);

  if (wasOpen && restoreFocus) {
    menuToggle.focus({ preventScroll: true });
  }

  mobileMenu.setAttribute('aria-hidden', 'true');

  if (immediate || prefersReducedMotion()) {
    mobileMenu.hidden = true;
  } else {
    menuCloseTimer = setTimeout(() => {
      if (!state.menuOpen) mobileMenu.hidden = true;
    }, 380);
  }
}

menuToggle?.addEventListener('click', () => {
  state.menuOpen ? closeMenu() : openMenu();
});

mobileMenu?.addEventListener('click', event => {
  if (event.target === mobileMenu) closeMenu();
});

document.addEventListener('keydown', event => {
  if (!state.menuOpen) return;

  if (event.key === 'Escape') {
    event.preventDefault();
    closeMenu();
    return;
  }

  if (event.key !== 'Tab') return;

  const focusable = [
    menuToggle,
    ...$$('a[href], button:not([disabled])', mobileMenu)
  ];

  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

function updateScrollspy() {
  const marker = Math.max(
    (header?.offsetHeight || 72) + 28,
    window.innerHeight * 0.32
  );

  let current = '';

  for (const section of sections) {
    const rect = section.getBoundingClientRect();

    if (rect.top <= marker && rect.bottom > marker) {
      current = section.id;
      break;
    }
  }

  if (current === state.activeSection) return;

  state.activeSection = current;

  for (const link of navLinks) {
    const active = link.hash === `#${current}`;

    link.classList.toggle('is-active', active);

    if (active) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

function updateScroll() {
  scrollFrame = 0;

  const y = Math.max(window.scrollY, 0);
  const scrolled = y > 24;

  header?.classList.toggle('is-scrolled', scrolled);
  header?.classList.toggle('scrolled', scrolled);

  if (Math.abs(y - previousScroll) > 4) {
    header?.classList.toggle('is-scrolling-down', y > previousScroll);
    previousScroll = y;
  }

  if (hero) {
    const rect = hero.getBoundingClientRect();

    state.heroVisible = rect.bottom > -80 && rect.top < window.innerHeight + 80;
    state.heroProgress = clamp(-rect.top / Math.max(rect.height, 1), 0, 1);

    if (heroBackdrop) {
      const offset = prefersReducedMotion() || isMobile()
        ? 0
        : state.heroProgress * Math.min(rect.height * 0.085, 85);

      heroBackdrop.style.setProperty('--parallax-y', `${offset}px`);
      heroBackdrop.style.setProperty('--hero-parallax', `${offset}px`);

      if (offset) {
        heroBackdrop.style.translate = `0 ${offset}px`;
      } else {
        heroBackdrop.style.removeProperty('translate');
      }
    }
  }

  updateScrollspy();
  updateScenePlayback();
}

function requestScrollUpdate() {
  if (!scrollFrame) {
    scrollFrame = requestAnimationFrame(updateScroll);
  }
}

function navigateTo(target, hash, pushHistory = true) {
  if (!target) return;

  if (state.menuOpen) {
    closeMenu({ restoreFocus: false, immediate: true });
  }

  const openDialog = $('dialog[open]');

  if (openDialog) closeDialog(openDialog, false);

  if (pushHistory && window.location.hash !== hash) {
    try {
      history.pushState(null, '', hash);
    } catch {
      window.location.hash = hash;
    }
  }

  requestAnimationFrame(() => {
    const headerHeight = header?.getBoundingClientRect().height || 72;
    const top = target === hero || target.id === 'main-content'
      ? 0
      : Math.max(
          0,
          target.getBoundingClientRect().top + window.scrollY - headerHeight + 1
        );

    focusElement(target);

    window.scrollTo({
      top,
      behavior: prefersReducedMotion() ? 'instant' : 'smooth'
    });

    requestScrollUpdate();
  });
}

document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');

  if (
    !link ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    link.hasAttribute('download')
  ) return;

  const hash = link.getAttribute('href');

  if (!hash || hash === '#') return;

  let id;

  try {
    id = decodeURIComponent(hash.slice(1));
  } catch {
    return;
  }

  const target = document.getElementById(id);

  if (!target) return;

  event.preventDefault();

  if (link.dataset.selectReader) {
    state.reader = link.dataset.selectReader;
    updateReadingSelection();
  }

  if (link.dataset.service) {
    state.service = link.dataset.service;
    state.duration = link.dataset.duration || '';

    setBilling('single');
    updateReadingSelection();
  }

  navigateTo(target, hash);
});

window.addEventListener('scroll', requestScrollUpdate, { passive: true });

window.addEventListener('resize', () => {
  if (
    state.menuOpen &&
    menuToggle &&
    getComputedStyle(menuToggle).display === 'none'
  ) {
    closeMenu({ restoreFocus: false, immediate: true });
  }

  requestScrollUpdate();
}, { passive: true });

window.addEventListener('popstate', () => {
  if (state.menuOpen) {
    closeMenu({ restoreFocus: false, immediate: true });
  }

  requestScrollUpdate();
});

window.addEventListener('pageshow', requestScrollUpdate);

/* ============================================================
   03 · Canvas 星空、星雲與燭金微粒
   ============================================================ */

function createStarfield() {
  const canvas = $('#starfield');
  const ctx = canvas?.getContext('2d', { alpha: true });

  if (!ctx) return { refresh() {} };

  let width = 0;
  let height = 0;
  let stars = [];
  let clouds = [];
  let frame = 0;
  let previousTime = 0;
  let elapsed = 0;

  function resize() {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;

    const mobile = isMobile();
    const ratio = pixelRatio(mobile ? 1.15 : 1.5);

    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const count = mobile
      ? clamp(Math.round(width * height / 16500), 18, 38)
      : clamp(Math.round(width * height / 12500), 58, 135);

    stars = Array.from({ length: count }, (_, index) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: random(0.32, index % 12 === 0 ? 1.55 : 1.05),
      speed: random(1.2, 6),
      swing: random(2, 14),
      phase: random(0, TAU),
      frequency: random(0.28, 1.05),
      opacity: random(0.25, 0.82),
      color: index % 5 === 0 ? '#c9d9f4' : '#f3ce8d',
      bright: index % 13 === 0
    }));

    clouds = mobile ? [] : Array.from({ length: 3 }, (_, index) => ({
      x: [0.18, 0.72, 0.86][index] * width,
      y: [0.7, 0.25, 0.82][index] * height,
      radius: random(145, 320),
      phase: random(0, TAU),
      rgb: index === 1 ? '128, 155, 200' : '178, 116, 47'
    }));

    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';

    for (const cloud of clouds) {
      const x = cloud.x + Math.sin(elapsed * 0.025 + cloud.phase) * 25;
      const y = cloud.y + Math.cos(elapsed * 0.018 + cloud.phase) * 16;

      const gradient = ctx.createRadialGradient(
        x, y, 0,
        x, y, cloud.radius
      );

      gradient.addColorStop(0, `rgba(${cloud.rgb}, .036)`);
      gradient.addColorStop(0.5, `rgba(${cloud.rgb}, .014)`);
      gradient.addColorStop(1, `rgba(${cloud.rgb}, 0)`);

      ctx.globalAlpha = 1;
      ctx.fillStyle = gradient;
      ctx.fillRect(
        x - cloud.radius,
        y - cloud.radius,
        cloud.radius * 2,
        cloud.radius * 2
      );
    }

    for (const star of stars) {
      const x = star.x + Math.sin(elapsed * 0.08 + star.phase) * star.swing;
      const y = (
        (star.y - elapsed * star.speed) % (height + 12) +
        height + 12
      ) % (height + 12) - 6;

      const shimmer = 0.62 +
        0.38 * Math.sin(elapsed * star.frequency + star.phase);

      ctx.globalAlpha = star.opacity * shimmer;
      ctx.fillStyle = star.color;

      if (star.bright) {
        ctx.shadowColor = star.color;
        ctx.shadowBlur = 7;
      }

      ctx.beginPath();
      ctx.arc(x, y, star.radius, 0, TAU);
      ctx.fill();

      if (star.bright) {
        ctx.shadowBlur = 0;

        ctx.globalAlpha *= 0.44;
        ctx.fillRect(x - 0.3, y - 3, 0.6, 6);
        ctx.fillRect(x - 2.1, y - 0.3, 4.2, 0.6);
      }
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function animate(now) {
    frame = 0;

    if (document.hidden || prefersReducedMotion()) return;

    const interval = isMobile() ? 1000 / 22 : 1000 / 36;

    if (!previousTime || now - previousTime >= interval) {
      const delta = previousTime
        ? Math.min((now - previousTime) / 1000, 0.1)
        : 0;

      previousTime = now;
      elapsed += delta;

      draw();
    }

    frame = requestAnimationFrame(animate);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;

    resize();

    if (!document.hidden && !prefersReducedMotion()) {
      frame = requestAnimationFrame(animate);
    }
  }

  window.addEventListener('resize', debounce(refresh, 180), { passive: true });

  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;

    if (!document.hidden && !prefersReducedMotion()) {
      frame = requestAnimationFrame(animate);
    }
  });

  refresh();

  return { refresh };
}

const starfield = createStarfield();

/* ============================================================
   04 · 章節浮現與金粉 Burst
   ============================================================ */

function chapterBurst(canvas) {
  if (!canvas || prefersReducedMotion()) return;

  const ctx = canvas.getContext('2d');

  if (!ctx) return;

  const wrap = canvas.parentElement;
  const title = $('.chapter-title', wrap);
  const wrapRect = wrap.getBoundingClientRect();

  if (!wrapRect.width || !wrapRect.height) return;

  const padding = isMobile() ? 30 : 58;

  const width = Math.ceil(wrapRect.width + padding * 2);
  const height = Math.ceil(wrapRect.height + padding * 2);
  const ratio = pixelRatio(1.5);

  if (getComputedStyle(wrap).position === 'static') {
    wrap.style.position = 'relative';
  }

  Object.assign(canvas.style, {
    position: 'absolute',
    width: `${width}px`,
    height: `${height}px`,
    left: `${-padding}px`,
    top: `${-padding}px`,
    right: 'auto',
    bottom: 'auto',
    pointerEvents: 'none',
    transform: 'none'
  });

  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  const rect = title?.getBoundingClientRect() || wrapRect;
  const x0 = rect.left - wrapRect.left + padding;
  const y0 = rect.top - wrapRect.top + padding;

  const particles = Array.from(
    { length: isMobile() ? 22 : 46 },
    () => {
      const angle = random(0, TAU);
      const speed = random(12, padding * 1.15);

      return {
        x: x0 + random(0, rect.width),
        y: y0 + random(0, rect.height),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - random(7, 28),
        radius: random(0.35, 1.5),
        delay: random(0, 0.46),
        life: random(0.65, 1.5),
        phase: random(0, TAU)
      };
    }
  );

  const start = performance.now();

  function draw(now) {
    const elapsed = (now - start) / 1000;

    ctx.clearRect(0, 0, width, height);

    if (prefersReducedMotion() || elapsed > 2.1) {
      canvas.width = 1;
      canvas.height = 1;
      return;
    }

    ctx.globalCompositeOperation = 'lighter';

    for (const p of particles) {
      const t = (elapsed - p.delay) / p.life;

      if (t <= 0 || t >= 1) continue;

      const progress = 1 - Math.pow(1 - t, 3);
      const x = p.x + p.vx * progress + Math.sin(p.phase + t * 4) * 2;
      const y = p.y + p.vy * progress;

      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.88;
      ctx.fillStyle = '#f2cf87';
      ctx.shadowColor = '#d4a24e';
      ctx.shadowBlur = 5;

      ctx.beginPath();
      ctx.arc(x, y, p.radius * (1 - t * 0.5), 0, TAU);
      ctx.fill();
    }

    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
}

function initReveals() {
  const elements = $$('[data-reveal]');

  $$('[data-stagger]').forEach(group => {
    $$(':scope > [data-reveal]', group).forEach((element, index) => {
      if (!element.style.getPropertyValue('--reveal-index')) {
        element.style.setProperty('--reveal-index', String(index));
      }
    });
  });

  function reveal(element, animate = true) {
    if (element.classList.contains('is-visible')) return;

    element.classList.add('is-visible', 'is-revealed');

    if (
      animate &&
      element.hasAttribute('data-chapter-title') &&
      !prefersReducedMotion()
    ) {
      setTimeout(() => {
        chapterBurst($('[data-burst]', element));
      }, 280);
    }
  }

  if (!supportsObserver || prefersReducedMotion()) {
    elements.forEach(element => reveal(element, false));
    return;
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;

      reveal(entry.target);
      observer.unobserve(entry.target);
    }
  }, {
    threshold: 0.06,
    rootMargin: '0px 0px -5% 0px'
  });

  elements.forEach(element => observer.observe(element));

  listenMedia(reducedMotion, () => {
    if (!prefersReducedMotion()) return;

    observer.disconnect();

    elements.forEach(element => reveal(element, false));
  });
}

initReveals();

/* ============================================================
   05 · 七脈輪、七盞燈
   ============================================================ */

function initLamps() {
  const ritual = $('[data-ritual]');
  const lamps = $$('[data-lamp]');
  const message = $('[data-lamp-message]');

  if (!ritual || !lamps.length || !message) return;

  const defaultMessage = message.textContent.trim();

  let selected = null;
  let observer = null;

  const pending = new Map();

  function light(lamp) {
    lamp.classList.add('is-lit', 'is-visible');

    if (lamps.every(item => item.classList.contains('is-lit'))) {
      ritual.classList.add('is-lit', 'all-lit');
    }
  }

  function lightAll() {
    pending.forEach(timer => clearTimeout(timer));
    pending.clear();

    lamps.forEach(light);
  }

  function selectLamp(lamp) {
    const wasSelected = selected === lamp;

    for (const item of lamps) {
      const button = $('[data-lamp-button]', item);

      item.classList.remove('is-selected', 'is-active');
      button?.setAttribute('aria-pressed', 'false');
    }

    if (wasSelected) {
      selected = null;

      ritual.classList.remove('has-selection');
      message.classList.remove('is-active');
      message.style.removeProperty('color');
      message.textContent = defaultMessage;

      return;
    }

    if (pending.has(lamp)) {
      clearTimeout(pending.get(lamp));
      pending.delete(lamp);
    }

    light(lamp);

    selected = lamp;

    lamp.classList.add('is-selected', 'is-active');
    ritual.classList.add('has-selection');

    $('[data-lamp-button]', lamp)?.setAttribute('aria-pressed', 'true');

    const name = $('.lamp-name', lamp)?.textContent.trim();
    const meaning = $('.lamp-meaning', lamp)?.textContent.trim();
    const color = getComputedStyle(lamp).getPropertyValue('--lamp-color').trim();

    message.textContent = `${name}　·　${meaning}`;
    message.classList.add('is-active');

    if (color) message.style.color = color;

    if (!prefersReducedMotion() && message.animate) {
      message.animate([
        { opacity: 0.3, transform: 'translateY(5px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], {
        duration: 520,
        easing: 'cubic-bezier(.22,1,.36,1)'
      });
    }
  }

  lamps.forEach((lamp, index) => {
    const button = $('[data-lamp-button]', lamp);

    button?.addEventListener('click', () => selectLamp(lamp));

    button?.addEventListener('keydown', event => {
      const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];

      if (!keys.includes(event.key)) return;

      event.preventDefault();

      let next = index;

      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = lamps.length - 1;
      else {
        const direction = ['ArrowRight', 'ArrowDown'].includes(event.key)
          ? 1
          : -1;

        next = (index + direction + lamps.length) % lamps.length;
      }

      $('[data-lamp-button]', lamps[next])?.focus();
    });
  });

  if (!supportsObserver || prefersReducedMotion()) {
    lightAll();
    return;
  }

  observer = new IntersectionObserver(entries => {
    const visible = entries
      .filter(entry => entry.isIntersecting)
      .sort((a, b) => lamps.indexOf(a.target) - lamps.indexOf(b.target));

    visible.forEach((entry, index) => {
      const lamp = entry.target;

      observer.unobserve(lamp);

      if (lamp.classList.contains('is-lit')) return;

      const delay = prefersReducedMotion() ? 0 : index * 185;

      const timer = setTimeout(() => {
        pending.delete(lamp);
        light(lamp);
      }, delay);

      pending.set(lamp, timer);
    });
  }, {
    threshold: 0.22,
    rootMargin: '0px 0px -7% 0px'
  });

  lamps.forEach(lamp => observer.observe(lamp));

  listenMedia(reducedMotion, () => {
    if (!prefersReducedMotion()) return;

    observer.disconnect();
    lightAll();
  });
}

initLamps();

/* ============================================================
   06 · 方案切換、閱讀意向與價格卡 3D Tilt
   ============================================================ */

const billingToggle = $('[data-pricing-toggle]');
const billingTabs = $$('[data-pricing-tab]');
const billingPanels = $$('[data-pricing-panel]');
const priceCards = $$('[data-plan]');
const selection = $('[data-reading-selection]');
const selectionText = $('[data-selection-text]');

function setBilling(type, focus = false) {
  if (!['single', 'member'].includes(type)) return;

  const changed = state.billing !== type;

  state.billing = type;

  if (billingToggle) {
    billingToggle.dataset.active = type;
    billingToggle.dataset.billing = type;
    billingToggle.classList.toggle('is-member', type === 'member');
    billingToggle.style.setProperty('--tab-index', type === 'member' ? '1' : '0');

    const indicator = $('.pricing-toggle-indicator', billingToggle);

    if (indicator) {
      indicator.style.transform = type === 'member'
        ? 'translateX(100%)'
        : 'translateX(0)';
    }
  }

  for (const tab of billingTabs) {
    const active = tab.dataset.pricingTab === type;

    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;

    if (active && focus) tab.focus({ preventScroll: true });
  }

  for (const panel of billingPanels) {
    const active = panel.dataset.pricingPanel === type;

    panel.hidden = !active;
    panel.classList.toggle('is-active', active);
    panel.setAttribute('aria-hidden', String(!active));

    if (active && changed && !prefersReducedMotion() && panel.animate) {
      panel.getAnimations().forEach(animation => animation.cancel());

      panel.animate([
        { opacity: 0, transform: 'translateY(12px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], {
        duration: 540,
        easing: 'cubic-bezier(.22,1,.36,1)'
      });
    }
  }

  updateReadingSelection();
  requestScrollUpdate();
}

billingTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => {
    setBilling(tab.dataset.pricingTab);
  });

  tab.addEventListener('keydown', event => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];

    if (!keys.includes(event.key)) return;

    event.preventDefault();

    let next;

    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = billingTabs.length - 1;
    else {
      const direction = event.key === 'ArrowRight' ? 1 : -1;

      next = (index + direction + billingTabs.length) % billingTabs.length;
    }

    setBilling(billingTabs[next].dataset.pricingTab, true);
  });
});

function updateReadingSelection() {
  const parts = [];

  if (state.reader) parts.push(`執筆人・${state.reader}`);

  if (state.service) {
    parts.push(
      state.duration
        ? `${state.service}・${state.duration} 分鐘`
        : state.service
    );
  }

  if (selection && selectionText) {
    selection.hidden = !parts.length;
    selectionText.textContent = parts.join('　／　');
  }

  for (const card of priceCards) {
    const matched = Boolean(
      state.duration &&
      state.billing === 'single' &&
      !card.dataset.subscription &&
      card.dataset.minutes === state.duration
    );

    card.classList.toggle('is-matched', matched);
    card.classList.toggle('is-recommended', matched);
  }

  $$('[data-select-reader]').forEach(link => {
    link.classList.toggle(
      'is-selected',
      Boolean(state.reader && link.dataset.selectReader === state.reader)
    );
  });

  $$('[data-service]').forEach(link => {
    link.closest('.service-row')?.classList.toggle(
      'is-selected',
      Boolean(state.service && link.dataset.service === state.service)
    );
  });
}

$('[data-clear-selection]')?.addEventListener('click', () => {
  state.reader = '';
  state.service = '';
  state.duration = '';

  updateReadingSelection();

  $('.pricing-tab.is-active')?.focus({ preventScroll: true });

  showToast('已清除閱讀選擇。');
});

setBilling('single');

function initCardTilt() {
  for (const card of $$('[data-tilt]')) {
    const surface = $('.price-card-surface', card);
    const shine = $('.price-card-shine', card);

    if (!surface) continue;

    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let hovering = false;

    function enabled() {
      return finePointer.matches && !prefersReducedMotion() && !isMobile();
    }

    function render() {
      frame = 0;

      if (!enabled()) {
        reset(true);
        return;
      }

      currentX = lerp(currentX, targetX, 0.16);
      currentY = lerp(currentY, targetY, 0.16);

      const rotateX = -currentY * 4.4;
      const rotateY = currentX * 5.2;

      const lightX = (currentX + 1) * 50;
      const lightY = (currentY + 1) * 50;

      card.style.setProperty('--rotate-x', `${rotateX.toFixed(3)}deg`);
      card.style.setProperty('--rotate-y', `${rotateY.toFixed(3)}deg`);
      card.style.setProperty('--tilt-x', `${rotateX.toFixed(3)}deg`);
      card.style.setProperty('--tilt-y', `${rotateY.toFixed(3)}deg`);
      card.style.setProperty('--shine-x', `${lightX.toFixed(2)}%`);
      card.style.setProperty('--shine-y', `${lightY.toFixed(2)}%`);
      card.style.setProperty('--mouse-x', `${lightX.toFixed(2)}%`);
      card.style.setProperty('--mouse-y', `${lightY.toFixed(2)}%`);

      surface.style.transform = `
        perspective(1100px)
        rotateX(${rotateX.toFixed(3)}deg)
        rotateY(${rotateY.toFixed(3)}deg)
        translateY(${hovering ? -5 : 0}px)
      `;

      if (shine) {
        shine.style.backgroundImage = `
          radial-gradient(
            circle at ${lightX}% ${lightY}%,
            rgba(245, 211, 146, .135),
            rgba(212, 162, 78, .045) 29%,
            transparent 65%
          )
        `;
      }

      const moving =
        Math.abs(currentX - targetX) > 0.001 ||
        Math.abs(currentY - targetY) > 0.001;

      if (moving) {
        frame = requestAnimationFrame(render);
      } else if (!hovering) {
        surface.style.removeProperty('transform');
        surface.style.removeProperty('will-change');
      }
    }

    function requestRender() {
      if (!frame) frame = requestAnimationFrame(render);
    }

    function reset(immediate = false) {
      hovering = false;
      targetX = targetY = 0;

      card.classList.remove('is-tilting');

      if (immediate) {
        cancelAnimationFrame(frame);
        frame = 0;

        currentX = currentY = 0;

        surface.style.removeProperty('transform');
        surface.style.removeProperty('will-change');

        [
          '--rotate-x', '--rotate-y', '--tilt-x', '--tilt-y',
          '--shine-x', '--shine-y', '--mouse-x', '--mouse-y'
        ].forEach(name => card.style.removeProperty(name));

        shine?.style.removeProperty('background-image');
      } else {
        requestRender();
      }
    }

    card.addEventListener('pointerenter', event => {
      if (!enabled() || event.pointerType === 'touch') return;

      hovering = true;
      card.classList.add('is-tilting');
      surface.style.willChange = 'transform';

      requestRender();
    });

    card.addEventListener('pointermove', event => {
      if (!enabled() || event.pointerType === 'touch') return;

      const rect = card.getBoundingClientRect();

      targetX = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      targetY = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);

      requestRender();
    }, { passive: true });

    card.addEventListener('pointerleave', () => reset());
    card.addEventListener('pointercancel', () => reset());

    listenMedia(reducedMotion, () => reset(true));
    listenMedia(finePointer, () => reset(true));
    listenMedia(mobileViewport, () => reset(true));
  }
}

initCardTilt();

/* ============================================================
   07 · Dialog、服務資訊與焦點管理
   ============================================================ */

const dialogTriggers = new WeakMap();

function openDialog(dialog, trigger = document.activeElement) {
  if (!dialog || dialog.open) return;

  if (state.menuOpen) {
    closeMenu({ restoreFocus: false, immediate: true });
  }

  const existing = $('dialog[open]');

  if (existing && existing !== dialog) {
    closeDialog(existing, false);
  }

  dialogTriggers.set(dialog, trigger);

  if (typeof dialog.showModal !== 'function') {
    showToast('請使用支援對話視窗的新版瀏覽器。');
    return;
  }

  dialog.showModal();

  body.classList.add('dialog-open');
  dialog.classList.add('is-open');

  dialog.scrollTop = 0;

  const inner = $('.dialog-inner', dialog);

  if (inner) inner.scrollTop = 0;

  const closeButton = $('[data-close-dialog]', dialog);

  closeButton?.focus({ preventScroll: true });
}

function closeDialog(dialog, restoreFocus = true) {
  if (!dialog?.open) return;

  if (!restoreFocus) dialogTriggers.delete(dialog);

  dialog.classList.remove('is-open');
  dialog.close();

  if (!$('dialog[open]')) {
    body.classList.remove('dialog-open');
  }
}

$$('[data-open-dialog]').forEach(button => {
  button.addEventListener('click', () => {
    const dialog = document.getElementById(button.dataset.openDialog);
    openDialog(dialog, button);
  });
});

$$('[data-close-dialog]').forEach(button => {
  button.addEventListener('click', () => {
    closeDialog(button.closest('dialog'));
  });
});

$$('[data-dialog]').forEach(dialog => {
  let pointerStartedOutside = false;

  function outside(event) {
    const rect = dialog.getBoundingClientRect();

    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  }

  dialog.addEventListener('pointerdown', event => {
    pointerStartedOutside = event.target === dialog && outside(event);
  });

  dialog.addEventListener('click', event => {
    if (
      pointerStartedOutside &&
      event.target === dialog &&
      outside(event)
    ) {
      closeDialog(dialog);
    }

    pointerStartedOutside = false;
  });

  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeDialog(dialog);
  });

  dialog.addEventListener('close', () => {
    dialog.classList.remove('is-open');

    if (!$('dialog[open]')) {
      body.classList.remove('dialog-open');
    }

    const trigger = dialogTriggers.get(dialog);

    if (trigger?.isConnected && !$('dialog[open]')) {
      trigger.focus({ preventScroll: true });
    }

    dialogTriggers.delete(dialog);
  });
});

function configureContact() {
  if (!CONTACT.url || !CONTACT.label) return;

  const channel = $('[data-contact-channel]');
  const link = $('[data-contact-link]');
  const label = $('[data-contact-label]');

  if (!channel || !link || !label) return;

  try {
    const url = new URL(CONTACT.url);

    if (!['https:', 'mailto:', 'tel:'].includes(url.protocol)) return;

    link.href = url.href;
    label.textContent = CONTACT.label;
    channel.hidden = false;

    if (url.protocol === 'https:') {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  } catch {
    channel.hidden = true;
  }
}

configureContact();

/* ============================================================
   08 · 閱讀清單：方案確認、主題篩選、複製
   ============================================================ */

const bookingDialog = $('#booking-dialog');
const bookingForm = $('[data-booking-form]');
const bookingService = $('[data-booking-service]');
const bookingResult = $('[data-booking-result]');
const bookingSummary = $('[data-booking-result-summary]');
const bookingFeedback = $('[data-booking-feedback]');
const bookingExtra = $('[data-booking-extra]');
const bookingSubtitle = bookingDialog
  ? $('.dialog-heading > p:last-child', bookingDialog)
  : null;

const originalBookingSubtitle = bookingSubtitle?.textContent || '';

let bookingText = '';

function setBookingView(resultVisible) {
  if (!bookingForm || !bookingResult) return;

  bookingForm.hidden = resultVisible;
  bookingResult.hidden = !resultVisible;

  if (bookingSubtitle) {
    bookingSubtitle.textContent = resultVisible
      ? '這份清單已整理完成，尚未建立正式預約。'
      : originalBookingSubtitle;
  }

  if (bookingFeedback) bookingFeedback.textContent = '';

  if (bookingDialog) {
    bookingDialog.scrollTop = 0;

    const inner = $('.dialog-inner', bookingDialog);

    if (inner) inner.scrollTop = 0;
  }
}

function getPlan(card) {
  return {
    name: card.dataset.plan,
    minutes: Number(card.dataset.minutes),
    price: Number(card.dataset.price),
    subscription: card.dataset.subscription === 'true'
  };
}

function getPlanExtra(plan) {
  if (plan.name === '深度探索') {
    return '含 7 日內追問乙次。';
  }

  if (plan.name === '執燈人') {
    return '每月 60 分鐘，可於額度內反覆問事。';
  }

  if (plan.name === '靈魂守護者') {
    return '每月 150 分鐘，含專屬執燈人配對與每月深度報告。';
  }

  return '';
}

function prepareBooking(card, trigger) {
  if (!bookingDialog || !bookingForm || !bookingService) return;

  const plan = getPlan(card);

  state.plan = plan;
  bookingText = '';

  bookingForm.reset();
  setBookingView(false);

  $('[data-booking-plan]').textContent = plan.name;

  $('[data-booking-duration]').textContent = plan.subscription
    ? `每月 ${plan.minutes} 分鐘`
    : `${plan.minutes} 分鐘`;

  $('[data-booking-price]').textContent =
    `NT$${formatPrice(plan.price)}／${plan.subscription ? '月' : '次'}`;

  const extra = getPlanExtra(plan);

  if (bookingExtra) {
    bookingExtra.textContent = extra;
    bookingExtra.hidden = !extra;
  }

  $$('input[name="reader"]', bookingForm).forEach(input => {
    input.checked = input.value === state.reader;
  });

  const availableOptions = [];

  for (const option of bookingService.options) {
    const available = plan.subscription ||
      Number(option.dataset.minutes) === plan.minutes;

    option.disabled = !available;
    option.hidden = !available;

    if (available) availableOptions.push(option);
  }

  const selectedOption = availableOptions.find(
    option => option.value === state.service
  ) || availableOptions[0];

  if (selectedOption) bookingService.value = selectedOption.value;

  const serviceField = $('[data-booking-service-field]');

  if (serviceField) serviceField.hidden = false;

  const serviceLabel = $('label[for="booking-service"]');

  if (serviceLabel) {
    serviceLabel.textContent = plan.subscription
      ? '想先閱讀的主題'
      : '閱讀主題';
  }

  openDialog(bookingDialog, trigger);
}

$$('[data-choose-plan]').forEach(button => {
  button.addEventListener('click', () => {
    const card = button.closest('[data-plan]');

    if (card) prepareBooking(card, button);
  });
});

bookingForm?.addEventListener('submit', event => {
  event.preventDefault();

  if (
    !state.plan ||
    !bookingForm.reportValidity() ||
    !bookingService ||
    !bookingSummary
  ) return;

  const reader = $('input[name="reader"]:checked', bookingForm)?.value;
  const option = bookingService.selectedOptions[0];

  if (!reader || !option || option.disabled) return;

  const plan = state.plan;

  if (!plan.subscription && Number(option.dataset.minutes) !== plan.minutes) {
    return;
  }

  state.reader = reader;
  state.service = option.value;
  state.duration = option.dataset.minutes;

  updateReadingSelection();

  const rows = [
    ['閱讀方案', plan.name],
    ['執筆人', reader],
    [
      plan.subscription ? '首次閱讀主題' : '閱讀主題',
      `${option.value}・${option.dataset.minutes} 分鐘`
    ],
    [
      plan.subscription ? '每月額度' : '閱讀時間',
      `${plan.minutes} 分鐘`
    ],
    [
      '方案金額',
      `NT$${formatPrice(plan.price)}／${plan.subscription ? '月' : '次'}`
    ],
    ['閱讀方式', '一對一語音對話']
  ];

  const extra = getPlanExtra(plan);

  if (extra) rows.push(['方案權益', extra]);

  bookingText = [
    '阿卡西之眼｜我的閱讀清單',
    '',
    ...rows.map(([label, value]) => `${label}：${value}`),
    '',
    '此清單僅供確認閱讀意向，尚未付款或完成正式預約。'
  ].join('\n');

  const fragment = document.createDocumentFragment();

  rows.forEach(([label, value]) => {
    const row = document.createElement('p');
    const name = document.createElement('span');
    const content = document.createElement('strong');

    name.textContent = `${label}：`;
    content.textContent = value;

    row.append(name, content);
    fragment.append(row);
  });

  bookingSummary.replaceChildren(fragment);

  setBookingView(true);

  requestAnimationFrame(() => {
    focusElement($('.booking-result-title', bookingResult));
  });
});

$('[data-edit-booking]')?.addEventListener('click', () => {
  setBookingView(false);

  const checked = $('input[name="reader"]:checked', bookingForm);
  const first = $('input[name="reader"]', bookingForm);

  (checked || first)?.focus({ preventScroll: true });
});

async function copyText(text) {
  if (window.isSecureContext && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 部分瀏覽器限制剪貼簿權限，改用選取複製。
    }
  }

  const textarea = document.createElement('textarea');
  const active = document.activeElement;

  textarea.value = text;
  textarea.readOnly = true;

  Object.assign(textarea.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '1px',
    height: '1px',
    opacity: '0',
    pointerEvents: 'none'
  });

  (bookingDialog?.open ? bookingDialog : body).append(textarea);

  textarea.focus({ preventScroll: true });
  textarea.select();
  textarea.setSelectionRange(0, text.length);

  let copied = false;

  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }

  textarea.remove();

  active?.focus({ preventScroll: true });

  return copied;
}

$('[data-copy-booking]')?.addEventListener('click', async event => {
  if (!bookingText || !bookingFeedback) return;

  const button = event.currentTarget;

  button.disabled = true;

  const copied = await copyText(bookingText);

  button.disabled = false;

  bookingFeedback.textContent = copied
    ? '閱讀清單已複製。'
    : '瀏覽器未允許自動複製，請手動選取上方清單。';

  if (!copied && bookingSummary) {
    const selection = window.getSelection();
    const range = document.createRange();

    range.selectNodeContents(bookingSummary);

    selection?.removeAllRanges();
    selection?.addRange(range);
  }
});

/* ============================================================
   09 · WebAudio 夜間環境音
   低頻弦鳴、八度疊加、微幅失諧、微風噪聲
   ============================================================ */

function initAmbientAudio() {
  const toggle = $('[data-audio-toggle]');
  const control = $('[data-audio-control]');
  const label = $('[data-audio-label]');
  const status = $('[data-audio-status]');

  if (!toggle) return;

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;

  if (!AudioContextClass) {
    toggle.disabled = true;
    toggle.setAttribute('aria-label', '此瀏覽器不支援環境音樂');

    if (label) label.textContent = '不支援環境音';

    return;
  }

  let context = null;
  let master = null;
  let wantsAudio = false;
  let suspendTimer = 0;
  let revision = 0;

  function updateUI(enabled, announcement = '') {
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.setAttribute('aria-label', enabled ? '關閉環境音樂' : '開啟環境音樂');

    toggle.classList.toggle('is-playing', enabled);
    toggle.classList.toggle('is-active', enabled);
    control?.classList.toggle('is-playing', enabled);
    body.classList.toggle('audio-playing', enabled);

    if (label) label.textContent = enabled ? '環境音・開' : '環境音・關';

    if (status && announcement) status.textContent = announcement;
  }

  function createLFO(parameter, frequency, depth) {
    const oscillator = context.createOscillator();
    const amount = context.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    amount.gain.value = depth;

    oscillator.connect(amount);
    amount.connect(parameter);
    oscillator.start();

    return oscillator;
  }

  function createVoice(frequency, gainValue, detune, pan, wave = 'sine') {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();

    oscillator.type = wave;
    oscillator.frequency.value = frequency;
    oscillator.detune.value = detune;

    filter.type = 'lowpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.35;

    gain.gain.value = gainValue;

    oscillator.connect(filter);
    filter.connect(gain);

    if (context.createStereoPanner) {
      const panner = context.createStereoPanner();

      panner.pan.value = pan;
      gain.connect(panner);
      panner.connect(master);
    } else {
      gain.connect(master);
    }

    createLFO(
      oscillator.detune,
      random(0.022, 0.067),
      random(1.1, 2.8)
    );

    createLFO(
      gain.gain,
      random(0.027, 0.08),
      gainValue * 0.19
    );

    oscillator.start();
  }

  function createWind() {
    const length = Math.floor(context.sampleRate * 8);
    const buffer = context.createBuffer(2, length, context.sampleRate);

    for (let channel = 0; channel < 2; channel++) {
      const samples = buffer.getChannelData(channel);
      let previous = 0;

      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;

        previous = (previous + 0.025 * white) / 1.025;
        samples[i] = previous * 3.2;
      }

      const fade = Math.floor(context.sampleRate * 0.08);

      for (let i = 0; i < fade; i++) {
        const t = i / fade;

        samples[i] *= t;
        samples[length - 1 - i] *= t;
      }
    }

    const source = context.createBufferSource();
    const highpass = context.createBiquadFilter();
    const lowpass = context.createBiquadFilter();
    const gain = context.createGain();

    source.buffer = buffer;
    source.loop = true;

    highpass.type = 'highpass';
    highpass.frequency.value = 110;

    lowpass.type = 'lowpass';
    lowpass.frequency.value = 720;
    lowpass.Q.value = 0.35;

    gain.gain.value = 0.095;

    source.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(master);

    createLFO(lowpass.frequency, 0.041, 190);
    createLFO(gain.gain, 0.063, 0.025);

    source.start();
  }

  function buildGraph() {
    context = new AudioContextClass();

    master = context.createGain();
    master.gain.value = 0;

    const compressor = context.createDynamicsCompressor();

    compressor.threshold.value = -20;
    compressor.knee.value = 20;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.12;
    compressor.release.value = 0.8;

    master.connect(compressor);
    compressor.connect(context.destination);

    // D2、D3、A3、D4：以八度與純五度維持安靜的和聲。
    createVoice(73.416, 0.28, -2, -0.08);
    createVoice(73.416, 0.14, 3.5, 0.12);
    createVoice(146.832, 0.14, -4, -0.32, 'triangle');
    createVoice(146.832, 0.11, 4.5, 0.34);
    createVoice(220.0, 0.067, -1.5, 0.22);
    createVoice(293.664, 0.036, 2.5, -0.24);

    createWind();
  }

  function fadeTo(value, seconds) {
    if (!context || !master) return;

    const now = context.currentTime;
    const parameter = master.gain;

    if (typeof parameter.cancelAndHoldAtTime === 'function') {
      parameter.cancelAndHoldAtTime(now);
    } else {
      const current = parameter.value;

      parameter.cancelScheduledValues(now);
      parameter.setValueAtTime(current, now);
    }

    parameter.linearRampToValueAtTime(value, now + seconds);
  }

  async function enableAudio() {
    const id = ++revision;

    wantsAudio = true;
    clearTimeout(suspendTimer);

    try {
      if (!context || context.state === 'closed') {
        buildGraph();
      }

      await context.resume();

      if (id !== revision || !wantsAudio) return;

      fadeTo(0.24, 2.8);

      updateUI(true, '已開啟環境音樂。');
    } catch {
      if (id !== revision) return;

      wantsAudio = false;

      updateUI(false, '目前無法播放環境音樂。');

      if (context && context.state !== 'closed') {
        context.close().catch(() => {});
      }

      context = null;
      master = null;
    }
  }

  function disableAudio() {
    revision++;
    wantsAudio = false;

    clearTimeout(suspendTimer);

    fadeTo(0, 1.6);

    updateUI(false, '已關閉環境音樂。');

    suspendTimer = setTimeout(() => {
      if (!wantsAudio && context?.state === 'running') {
        context.suspend().catch(() => {});
      }
    }, 1750);
  }

  toggle.addEventListener('click', () => {
    wantsAudio ? disableAudio() : enableAudio();
  });

  document.addEventListener('visibilitychange', async () => {
    if (!context || !wantsAudio) return;

    if (document.hidden) {
      fadeTo(0, 0.55);

      clearTimeout(suspendTimer);

      suspendTimer = setTimeout(() => {
        if (document.hidden && context?.state === 'running') {
          context.suspend().catch(() => {});
        }
      }, 650);

      return;
    }

    clearTimeout(suspendTimer);

    try {
      await context.resume();

      if (wantsAudio && !document.hidden) {
        fadeTo(0.24, 1.8);
      }
    } catch {
      wantsAudio = false;
      updateUI(false, '請再次輕觸音訊按鈕以開啟環境音樂。');
    }
  });

  window.addEventListener('pagehide', () => {
    if (context?.state === 'running') {
      context.suspend().catch(() => {});
    }
  });

  window.addEventListener('pageshow', event => {
    if (event.persisted && wantsAudio && !document.hidden) {
      enableAudio();
    }
  });

  updateUI(false);
}

initAmbientAudio();

/* ============================================================
   10 · 程序月球紋理
   球面三維雜訊、月海、隕石坑、環形山與放射紋
   ============================================================ */

function createMoonMaps(THREE) {
  const width = 1024;
  const height = 512;

  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');

  colorCanvas.width = bumpCanvas.width = width;
  colorCanvas.height = bumpCanvas.height = height;

  const colorCtx = colorCanvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');

  const colors = colorCtx.createImageData(width, height);
  const heights = bumpCtx.createImageData(width, height);

  const rng = seededRandom(314159);
  const gridSize = 64;
  const mask = gridSize - 1;

  const grid = new Float32Array(gridSize ** 3);

  for (let i = 0; i < grid.length; i++) {
    grid[i] = rng();
  }

  function sample(x, y, z) {
    return grid[
      (x & mask) +
      (y & mask) * gridSize +
      (z & mask) * gridSize * gridSize
    ];
  }

  function smooth(t) {
    return t * t * (3 - 2 * t);
  }

  function noise3(x, y, z) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);

    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const fz = smooth(z - iz);

    const a = lerp(
      sample(ix, iy, iz),
      sample(ix + 1, iy, iz),
      fx
    );

    const b = lerp(
      sample(ix, iy + 1, iz),
      sample(ix + 1, iy + 1, iz),
      fx
    );

    const c = lerp(
      sample(ix, iy, iz + 1),
      sample(ix + 1, iy, iz + 1),
      fx
    );

    const d = lerp(
      sample(ix, iy + 1, iz + 1),
      sample(ix + 1, iy + 1, iz + 1),
      fx
    );

    return lerp(lerp(a, b, fy), lerp(c, d, fy), fz);
  }

  for (let y = 0; y < height; y++) {
    const latitude = (0.5 - y / height) * Math.PI;
    const cosLatitude = Math.cos(latitude);
    const sy = Math.sin(latitude);

    for (let x = 0; x < width; x++) {
      const longitude = x / width * TAU;

      const sx = Math.cos(longitude) * cosLatitude;
      const sz = Math.sin(longitude) * cosLatitude;

      const broad = noise3(sx * 3.2 + 7, sy * 3.2 + 13, sz * 3.2 + 4);
      const mid = noise3(sx * 8 + 20, sy * 8 + 10, sz * 8 + 16);
      const fine = noise3(sx * 21, sy * 21, sz * 21);
      const grain = noise3(sx * 52, sy * 52, sz * 52);
      const dust = noise3(sx * 115, sy * 115, sz * 115);

      const terrain =
        broad * 0.44 +
        mid * 0.26 +
        fine * 0.16 +
        grain * 0.09 +
        dust * 0.05;

      const sea = smooth(clamp((0.53 - terrain) * 7.5, 0, 1));

      const brightness = clamp(
        222 +
        (terrain - 0.5) * 68 +
        (fine - 0.5) * 20 +
        (grain - 0.5) * 18 +
        (dust - 0.5) * 11 -
        sea * 56 +
        (rng() - 0.5) * 8,
        105,
        247
      );

      const elevation = clamp(
        135 + (terrain - 0.5) * 110 +
        (grain - 0.5) * 45 +
        (dust - 0.5) * 25 -
        sea * 27,
        15,
        240
      );

      const offset = (y * width + x) * 4;

      colors.data[offset] = brightness * 0.95;
      colors.data[offset + 1] = brightness * 0.976;
      colors.data[offset + 2] = Math.min(255, brightness * 1.035);
      colors.data[offset + 3] = 255;

      heights.data[offset] = elevation;
      heights.data[offset + 1] = elevation;
      heights.data[offset + 2] = elevation;
      heights.data[offset + 3] = 255;
    }
  }

  colorCtx.putImageData(colors, 0, 0);
  bumpCtx.putImageData(heights, 0, 0);

  function crater(cx, cy, radius) {
    const latitude = (0.5 - cy / height) * Math.PI;
    const stretch = 1 / Math.max(0.35, Math.cos(latitude));

    for (const shift of [-width, 0, width]) {
      const x = cx + shift;

      if (x + radius * stretch < 0 || x - radius * stretch > width) {
        continue;
      }

      for (const [ctx, bump] of [[colorCtx, false], [bumpCtx, true]]) {
        ctx.save();
        ctx.translate(x, cy);
        ctx.scale(stretch, 1);

        const gradient = ctx.createRadialGradient(
          -radius * 0.1,
          -radius * 0.12,
          0,
          0,
          0,
          radius
        );

        if (bump) {
          gradient.addColorStop(0, 'rgba(52,52,52,.52)');
          gradient.addColorStop(0.66, 'rgba(55,55,55,.45)');
          gradient.addColorStop(0.82, 'rgba(235,235,235,.63)');
          gradient.addColorStop(1, 'rgba(145,145,145,0)');
        } else {
          gradient.addColorStop(0, 'rgba(65,79,104,.17)');
          gradient.addColorStop(0.64, 'rgba(62,76,99,.24)');
          gradient.addColorStop(0.8, 'rgba(246,247,252,.21)');
          gradient.addColorStop(1, 'rgba(230,237,251,0)');
        }

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, TAU);
        ctx.fill();

        ctx.restore();
      }
    }
  }

  for (let i = 0; i < 1500; i++) {
    const radius = 0.4 + Math.pow(rng(), 4.2) * 7.5;

    crater(
      rng() * width,
      height * (0.06 + rng() * 0.88),
      radius
    );
  }

  for (let i = 0; i < 24; i++) {
    crater(
      rng() * width,
      height * (0.13 + rng() * 0.74),
      7 + rng() * 13
    );
  }

  // 少量放射紋，讓月面在近距離仍保有層次。
  for (let i = 0; i < 7; i++) {
    const x = rng() * width;
    const y = height * (0.2 + rng() * 0.6);
    const radius = 4 + rng() * 5;

    colorCtx.save();

    for (let j = 0; j < 38; j++) {
      const angle = rng() * TAU;
      const distance = radius * (2 + rng() * 8);

      colorCtx.strokeStyle = `rgba(242,246,255,${0.025 + rng() * 0.06})`;
      colorCtx.lineWidth = 0.3 + rng() * 0.7;
      colorCtx.beginPath();
      colorCtx.moveTo(x, y);
      colorCtx.lineTo(
        x + Math.cos(angle) * distance,
        y + Math.sin(angle) * distance
      );
      colorCtx.stroke();
    }

    colorCtx.restore();

    crater(x, y, radius);
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);

  colorMap.colorSpace = THREE.SRGBColorSpace;

  for (const map of [colorMap, bumpMap]) {
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    map.anisotropy = 2;
    map.needsUpdate = true;
  }

  return { colorMap, bumpMap };
}

/* ============================================================
   11 · 發光材質、書頁與燭火程序貼圖
   ============================================================ */

function makeCanvasTexture(THREE, width, height, paint) {
  const canvas = document.createElement('canvas');

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');

  paint(ctx, width, height);

  const texture = new THREE.CanvasTexture(canvas);

  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  return texture;
}

function createGlowTexture(THREE) {
  return makeCanvasTexture(THREE, 128, 128, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);

    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.1, 'rgba(255,255,255,.78)');
    gradient.addColorStop(0.3, 'rgba(255,255,255,.32)');
    gradient.addColorStop(0.65, 'rgba(255,255,255,.075)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  });
}

function createFlameTexture(THREE) {
  return makeCanvasTexture(THREE, 64, 128, ctx => {
    const glow = ctx.createRadialGradient(32, 78, 2, 32, 78, 31);

    glow.addColorStop(0, 'rgba(255,239,182,.9)');
    glow.addColorStop(0.4, 'rgba(247,168,69,.48)');
    glow.addColorStop(1, 'rgba(225,110,37,0)');

    ctx.save();
    ctx.translate(0, -34);
    ctx.scale(1, 1.45);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 128);
    ctx.restore();

    const flame = ctx.createLinearGradient(0, 18, 0, 111);

    flame.addColorStop(0, 'rgba(247,170,77,0)');
    flame.addColorStop(0.4, 'rgba(255,204,107,.9)');
    flame.addColorStop(0.78, 'rgba(255,246,210,1)');
    flame.addColorStop(1, 'rgba(255,157,55,.15)');

    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(34, 12);
    ctx.bezierCurveTo(34, 50, 55, 64, 42, 95);
    ctx.bezierCurveTo(34, 111, 18, 101, 20, 82);
    ctx.bezierCurveTo(21, 60, 34, 49, 34, 12);
    ctx.fill();
  });
}

function createPageTexture(THREE) {
  return makeCanvasTexture(THREE, 256, 384, (ctx, w, h) => {
    const rng = seededRandom(711);

    const paper = ctx.createLinearGradient(0, 0, w, 0);

    paper.addColorStop(0, '#ac793b');
    paper.addColorStop(0.08, '#e3b868');
    paper.addColorStop(0.4, '#f7e1ad');
    paper.addColorStop(0.88, '#e5be75');
    paper.addColorStop(1, '#ad7332');

    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(103,60,19,.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(17, 18, w - 34, h - 36);

    ctx.lineWidth = 0.8;
    ctx.strokeRect(22, 23, w - 44, h - 46);

    for (let row = 0; row < 22; row++) {
      const y = 65 + row * 12;

      let x = 38;

      while (x < 212) {
        const length = 3 + rng() * 19;

        ctx.fillStyle = `rgba(77,43,17,${0.32 + rng() * 0.36})`;
        ctx.fillRect(x, y, Math.min(length, 215 - x), 1 + rng() * 1.3);

        x += length + 3 + rng() * 5;
      }
    }

    ctx.strokeStyle = '#8e5928';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(128, 31);
    ctx.lineTo(132, 42);
    ctx.lineTo(145, 46);
    ctx.lineTo(132, 50);
    ctx.lineTo(128, 60);
    ctx.lineTo(124, 50);
    ctx.lineTo(111, 46);
    ctx.lineTo(124, 42);
    ctx.closePath();
    ctx.stroke();

    for (let i = 0; i < 3500; i++) {
      ctx.fillStyle = `rgba(89,42,13,${rng() * 0.085})`;
      ctx.fillRect(rng() * w, rng() * h, 1, 1);
    }
  });
}

function createSprite(THREE, texture, color, opacity, size) {
  const material = new THREE.SpriteMaterial({
    map: texture,
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const sprite = new THREE.Sprite(material);

  sprite.scale.setScalar(size);

  return sprite;
}

/* ============================================================
   12 · 漂浮的立體書卷
   ============================================================ */

function createFloatingBook(THREE, pageTexture, glowTexture) {
  const group = new THREE.Group();

  const leather = new THREE.MeshStandardMaterial({
    color: 0x401c16,
    roughness: 0.8,
    metalness: 0.16,
    emissive: 0x261006,
    emissiveIntensity: 0.4
  });

  const paper = new THREE.MeshStandardMaterial({
    map: pageTexture,
    color: 0xffedc0,
    roughness: 0.85,
    emissive: 0xbc752b,
    emissiveIntensity: 0.28,
    side: THREE.DoubleSide
  });

  const edge = new THREE.MeshStandardMaterial({
    color: 0xe7b960,
    emissive: 0xc17e31,
    emissiveIntensity: 0.36,
    metalness: 0.45,
    roughness: 0.48
  });

  for (const side of [-1, 1]) {
    const half = new THREE.Group();

    half.rotation.y = -side * 0.24;

    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(0.51, 0.7, 0.038),
      leather
    );

    cover.position.set(side * 0.255, 0, -0.045);
    half.add(cover);

    const pageBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.475, 0.658, 0.046),
      edge
    );

    pageBlock.position.set(side * 0.242, 0, -0.012);
    half.add(pageBlock);

    const geometry = new THREE.PlaneGeometry(0.48, 0.66, 12, 3);
    const positions = geometry.attributes.position;

    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const t = (x + 0.24) / 0.48;

      positions.setZ(i, Math.sin(t * Math.PI) * 0.044);
    }

    geometry.computeVertexNormals();

    const page = new THREE.Mesh(geometry, paper);

    page.position.set(side * 0.243, 0, 0.023);
    half.add(page);

    const gilt = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.68, 0.012),
      edge
    );

    gilt.position.set(side * 0.49, 0, -0.01);
    half.add(gilt);

    group.add(half);
  }

  const spine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.72, 10),
    edge
  );

  spine.position.z = -0.023;
  group.add(spine);

  const glow = createSprite(THREE, glowTexture, 0xffb84b, 0.42, 1.7);

  glow.position.z = -0.07;
  group.add(glow);

  group.userData.glow = glow;

  return group;
}

/* ============================================================
   13 · 月球橋
   透視帶狀幾何、雙側金線、流動光絲與階面
   ============================================================ */

function createMoonBridge(THREE, scene, glowTexture, radius) {
  const group = new THREE.Group();

  scene.add(group);

  const segments = 150;
  const columns = 16;

  /*
   * 起點位於月球下緣，沿 S 形弧線向鏡頭前方延伸。
   * 橋面逐漸展寬，末端由 Hero 底部漸隱。
   */
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.04, -radius * 0.86, radius * 0.6),
    new THREE.Vector3(0.27, -radius * 1.06, radius * 0.85),
    new THREE.Vector3(1.05, -radius * 1.29, 2.3),
    new THREE.Vector3(1.44, -radius * 1.55, 3.05),
    new THREE.Vector3(1.06, -radius * 1.82, 3.75),
    new THREE.Vector3(0.12, -radius * 2.01, 4.42),
    new THREE.Vector3(-1.12, -radius * 2.23, 5.08),
    new THREE.Vector3(-2.0, -radius * 2.5, 5.65),
    new THREE.Vector3(-2.35, -radius * 2.95, 6.1)
  ], false, 'catmullrom', 0.44);

  function widthAt(t) {
    return 0.026 + 0.105 * t + 1.15 * Math.pow(t, 2.35);
  }

  function pointAt(t, lateral = 0, lift = 0) {
    const point = curve.getPointAt(clamp(t, 0, 1));
    const width = widthAt(t);

    point.x += lateral * width;
    point.y += lift + 0.038 * (1 - lateral * lateral) * t;
    point.z += lateral * width * 0.075;

    return point;
  }

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;

    for (let j = 0; j <= columns; j++) {
      const u = j / columns;
      const point = pointAt(t, u * 2 - 1);

      positions.push(point.x, point.y, point.z);
      uvs.push(u, t);

      if (i < segments && j < columns) {
        const a = i * (columns + 1) + j;
        const b = a + columns + 1;

        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();

  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  );

  geometry.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(uvs, 2)
  );

  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uGold: { value: new THREE.Color(0xe8b65e) },
      uLight: { value: new THREE.Color(0xffedba) }
    },
    vertexShader: `
      varying vec2 vUv;

      void main() {
        vUv = uv;

        gl_Position = projectionMatrix
          * modelViewMatrix
          * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uGold;
      uniform vec3 uLight;

      varying vec2 vUv;

      void main() {
        float u = vUv.x;
        float t = vUv.y;

        float edgeDistance = min(u, 1.0 - u);
        float edge = exp(-edgeDistance * 38.0);
        float aura = exp(-edgeDistance * 8.0);

        float strand = pow(
          max(0.0, cos((u * 12.0 + 0.05 * sin(t * 12.0)) * 6.283185)),
          25.0
        );

        float steps = pow(
          max(0.0, cos((t * 34.0 - 0.02 * uTime) * 6.283185)),
          16.0
        );

        float current = pow(
          max(0.0, cos((t * 3.2 - uTime * 0.085) * 6.283185)),
          8.0
        );

        float fade = (1.0 - smoothstep(0.66, 1.0, t));
        float origin = exp(-t * 13.0);

        float opacity = (
          0.075 +
          aura * 0.16 +
          edge * 0.62 +
          strand * 0.09 +
          steps * 0.095 +
          current * 0.105 +
          origin * 0.26
        ) * fade;

        vec3 color = mix(
          uGold,
          uLight,
          clamp(edge * 0.8 + current * 0.45 + origin * 0.85, 0.0, 1.0)
        );

        gl_FragColor = vec4(color, opacity);

        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const surface = new THREE.Mesh(geometry, material);

  surface.renderOrder = 2;
  group.add(surface);

  // 以真正的 TubeGeometry 建構兩側細緻的發光扶線。
  const rails = [];

  for (const lateral of [-1, 1, -0.76, 0.76, 0]) {
    const points = [];

    for (let i = 0; i <= 96; i++) {
      points.push(pointAt(i / 96, lateral, 0.006));
    }

    const railCurve = new THREE.CatmullRomCurve3(points);

    const outer = Math.abs(lateral) === 1;

    const railGeometry = new THREE.TubeGeometry(
      railCurve,
      110,
      outer ? 0.0105 : 0.0048,
      5,
      false
    );

    const railMaterial = new THREE.MeshBasicMaterial({
      color: outer ? 0xffdc8b : 0xf0b751,
      transparent: true,
      opacity: outer ? 0.72 : 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const rail = new THREE.Mesh(railGeometry, railMaterial);

    rail.renderOrder = 3;
    group.add(rail);

    rails.push({
      mesh: rail,
      opacity: railMaterial.opacity
    });
  }

  const origin = createSprite(
    THREE,
    glowTexture,
    0xffd481,
    0.8,
    0.88
  );

  origin.position.copy(pointAt(0, 0, 0.03));
  origin.renderOrder = 4;

  group.add(origin);

  const lights = [];

  for (let i = 0; i < 15; i++) {
    const light = createSprite(
      THREE,
      glowTexture,
      i % 4 === 0 ? 0xffebbb : 0xffbe59,
      0.6,
      random(0.045, 0.13)
    );

    light.renderOrder = 4;
    group.add(light);

    lights.push({
      sprite: light,
      offset: i / 15,
      speed: random(0.022, 0.046),
      lateral: random(-0.96, 0.96),
      size: light.scale.x
    });
  }

  function update(time) {
    material.uniforms.uTime.value = time;

    origin.material.opacity = 0.67 + Math.sin(time * 0.85) * 0.12;

    rails.forEach((rail, index) => {
      rail.mesh.material.opacity =
        rail.opacity * (0.93 + Math.sin(time * 0.65 + index) * 0.07);
    });

    for (const light of lights) {
      const t = (time * light.speed + light.offset) % 1;

      light.sprite.position.copy(pointAt(t, light.lateral, 0.022));

      light.sprite.material.opacity =
        0.85 * Math.sin(t * Math.PI) *
        (0.74 + 0.26 * Math.sin(time * 2.2 + light.offset * TAU));

      light.sprite.scale.setScalar(light.size * (0.65 + t * 0.85));
    }
  }

  return { group, update };
}

/* ============================================================
   14 · Three.js 真實 3D 月夜場景
   僅於桌機、允許動態效果及 WebGL 2 可用時載入
   ============================================================ */

const sceneContainer = $('[data-scene]');
const sceneCanvas = $('#moon-scene');
const fallbackBridge = $('.hero-bridge-fallback');

let sceneController = null;
let sceneLoading = false;
let sceneFailed = false;
let sceneGeneration = 0;

function setSceneReady(ready) {
  root.classList.toggle('has-webgl', ready);
  root.classList.toggle('webgl-ready', ready);
  root.classList.toggle('no-webgl', !ready);

  hero?.classList.toggle('has-webgl', ready);
  hero?.classList.toggle('scene-ready', ready);

  sceneContainer?.classList.toggle('is-ready', ready);
  sceneContainer?.classList.toggle('is-active', ready);

  if (sceneContainer) {
    sceneContainer.style.opacity = ready ? '1' : '0';
    sceneContainer.style.pointerEvents = 'none';
  }

  if (fallbackBridge) {
    fallbackBridge.style.opacity = ready ? '0' : '';
    fallbackBridge.style.visibility = ready ? 'hidden' : '';
  }
}

function updateScenePlayback() {
  if (!sceneController) return;

  if (
    state.heroVisible &&
    !document.hidden &&
    canRender3D()
  ) {
    sceneController.start();
  } else {
    sceneController.stop();
  }
}

function disposeScene() {
  sceneGeneration++;

  if (sceneController) {
    sceneController.dispose();
    sceneController = null;
  }

  setSceneReady(false);
}

function buildThreeScene(THREE, renderer) {
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
  const cameraDistance = 15;
  const moonRadius = 2.02;

  const world = new THREE.Group();

  scene.add(world);

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const { colorMap, bumpMap } = createMoonMaps(THREE);

  const glowTexture = createGlowTexture(THREE);
  const flameTexture = createFlameTexture(THREE);
  const pageTexture = createPageTexture(THREE);

  const moonGroup = new THREE.Group();

  world.add(moonGroup);

  const moonGeometry = new THREE.SphereGeometry(moonRadius, 88, 64);

  const moonMaterial = new THREE.MeshStandardMaterial({
    map: colorMap,
    bumpMap,
    bumpScale: 0.065,
    roughness: 0.96,
    metalness: 0,
    color: 0xf1f4ff,
    emissive: 0x7181a3,
    emissiveMap: colorMap,
    emissiveIntensity: 0.33
  });

  const moon = new THREE.Mesh(moonGeometry, moonMaterial);

  moon.rotation.set(0.12, -0.65, -0.15);

  moonGroup.add(moon);

  const hemisphere = new THREE.HemisphereLight(0xe6edff, 0x9eabc9, 1.25);
  const moonLight = new THREE.DirectionalLight(0xf5f5ff, 2.05);
  const rimLight = new THREE.DirectionalLight(0xa6bee8, 0.65);
  const candleLight = new THREE.PointLight(0xffad46, 12, 9, 2);

  moonLight.position.set(-3.3, 5.4, 10);
  rimLight.position.set(4.2, 0.8, -3);
  candleLight.position.set(0.35, -2.9, 3.8);

  scene.add(hemisphere, moonLight, rimLight, candleLight);

  // 月面外緣的大氣散射。
  const atmosphereMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xc2d5ff) },
      uStrength: { value: 0.32 }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;

      void main() {
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);

        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-viewPosition.xyz);

        gl_Position = projectionMatrix * viewPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vView;

      uniform vec3 uColor;
      uniform float uStrength;

      void main() {
        float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vView)));
        float opacity = pow(max(rim, 0.0), 3.4) * uStrength;

        gl_FragColor = vec4(uColor, opacity);

        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(moonRadius * 1.06, 72, 48),
    atmosphereMaterial
  );

  moonGroup.add(atmosphere);

  const moonHalo = createSprite(
    THREE,
    glowTexture,
    0xb5ccff,
    0.55,
    moonRadius * 4.5
  );

  moonHalo.position.z = -0.8;
  moonGroup.add(moonHalo);

  const warmHalo = createSprite(
    THREE,
    glowTexture,
    0xf3c477,
    0.15,
    moonRadius * 3.3
  );

  warmHalo.position.set(-0.1, -0.2, -0.65);
  moonGroup.add(warmHalo);

  const bridge = createMoonBridge(THREE, world, glowTexture, moonRadius);

  // 書卷散落於不同深度，保留左側標題的閱讀空間。
  const bookSettings = [
    { x: -2.58, y: 0.92, z: 0.32, size: 0.54, roll: 0.34 },
    { x: 2.52, y: 0.35, z: 0.72, size: 0.66, roll: -0.32 },
    { x: -2.58, y: -1.61, z: 1.08, size: 0.72, roll: -0.28 },
    { x: 2.08, y: -2.1, z: 1.48, size: 0.58, roll: 0.36 },
    { x: 1.72, y: 2.15, z: -0.65, size: 0.35, roll: -0.18 },
    { x: -1.38, y: 2.27, z: -0.82, size: 0.33, roll: 0.28 }
  ];

  const books = bookSettings.map((setting, index) => {
    const book = createFloatingBook(THREE, pageTexture, glowTexture);

    book.position.set(setting.x, setting.y, setting.z);
    book.scale.setScalar(setting.size);

    world.add(book);

    return {
      book,
      ...setting,
      phase: index * 1.37,
      speed: 0.13 + index * 0.008
    };
  });

  // 三維燭火。
  const flames = [];
  const flamePositions = [
    [-2.9, -2.1, 0.3],
    [2.75, -1.3, 0.25],
    [2.92, 0.98, -0.5],
    [-2.38, 1.72, -0.32],
    [-1.35, -2.75, 1.65],
    [1.9, -2.74, 2.1],
    [0.68, -2.42, 2.15],
    [-0.67, -2.19, 1.34]
  ];

  flamePositions.forEach((position, index) => {
    const group = new THREE.Group();

    const size = random(0.12, 0.22);

    const flame = createSprite(
      THREE,
      flameTexture,
      0xffd183,
      0.94,
      size
    );

    flame.scale.set(size * 0.64, size * 1.46, 1);

    const glow = createSprite(
      THREE,
      glowTexture,
      0xff9e34,
      0.54,
      size * 3.6
    );

    glow.position.y = -size * 0.12;

    group.position.set(...position);

    group.add(glow, flame);
    world.add(group);

    flames.push({
      group,
      flame,
      glow,
      size,
      phase: index * 1.78,
      y: position[1]
    });
  });

  // 以單一 Points draw call 呈現散落金粉。
  const emberCount = 105;
  const emberPositions = new Float32Array(emberCount * 3);
  const emberColors = new Float32Array(emberCount * 3);
  const emberSeeds = [];

  const rng = seededRandom(511);

  for (let i = 0; i < emberCount; i++) {
    const x = (rng() - 0.5) * 7.8;
    const y = (rng() - 0.5) * 7.2;
    const z = -1.8 + rng() * 5.8;

    emberSeeds.push({
      x, y, z,
      phase: rng() * TAU,
      speed: 0.025 + rng() * 0.1
    });

    emberPositions.set([x, y, z], i * 3);

    const color = new THREE.Color(
      i % 6 === 0 ? 0xf1e6ce : 0xe4a246
    );

    color.multiplyScalar(0.45 + rng() * 0.65);

    emberColors.set([color.r, color.g, color.b], i * 3);
  }

  const emberGeometry = new THREE.BufferGeometry();

  const emberPositionAttribute = new THREE.BufferAttribute(emberPositions, 3);

  emberPositionAttribute.setUsage(THREE.DynamicDrawUsage);

  emberGeometry.setAttribute('position', emberPositionAttribute);
  emberGeometry.setAttribute('color', new THREE.BufferAttribute(emberColors, 3));

  const emberMaterial = new THREE.PointsMaterial({
    map: glowTexture,
    size: 0.082,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.86,
    vertexColors: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const embers = new THREE.Points(emberGeometry, emberMaterial);

  embers.frustumCulled = false;

  world.add(embers);

  let width = 0;
  let height = 0;
  let elapsed = 0;
  let previous = 0;
  let frame = 0;
  let running = false;
  let disposed = false;
  let resizeObserver = null;

  const pointer = {
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0
  };

  let cameraProgress = state.heroProgress;
  let firstFrame = true;

  function resize() {
    if (disposed) return;

    const rect = sceneContainer.getBoundingClientRect();

    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));

    if (width < 16 || height < 16) return;

    const maxPixels = 2800000;
    const ratio = Math.min(
      pixelRatio(1.5),
      Math.sqrt(maxPixels / (width * height))
    );

    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);

    camera.aspect = width / height;

    /*
     * 非對稱視錐：月球中心落在 Hero 右上方，
     * 對齊靜態月球橋的起點，避免壓住左側品牌標題。
     */
    const moonX = width < 1150 ? 0.735 : 0.718;
    const moonY = width < 1150 ? 0.325 : 0.31;

    camera.setViewOffset(
      width,
      height,
      (0.5 - moonX) * width,
      (0.5 - moonY) * height,
      width,
      height
    );

    camera.updateProjectionMatrix();

    if (!running && !document.hidden) render(0);
  }

  function pointerMove(event) {
    if (!finePointer.matches || event.pointerType === 'touch') return;

    const rect = hero.getBoundingClientRect();

    pointer.targetX = clamp(
      ((event.clientX - rect.left) / rect.width - 0.5) * 2,
      -1,
      1
    );

    pointer.targetY = clamp(
      ((event.clientY - rect.top) / rect.height - 0.5) * 2,
      -1,
      1
    );
  }

  function pointerLeave() {
    pointer.targetX = 0;
    pointer.targetY = 0;
  }

  function render(delta) {
    if (disposed || width < 16 || height < 16) return;

    elapsed += delta;

    const smoothing = 1 - Math.exp(-delta * 3.6);

    pointer.x = lerp(pointer.x, pointer.targetX, smoothing);
    pointer.y = lerp(pointer.y, pointer.targetY, smoothing);

    cameraProgress = lerp(
      cameraProgress,
      state.heroProgress,
      1 - Math.exp(-delta * 5.2)
    );

    // 捲動時鏡頭緩慢向月球推進。
    camera.position.set(
      pointer.x * 0.46,
      -pointer.y * 0.28 + cameraProgress * 0.48,
      cameraDistance - cameraProgress * 2.45
    );

    camera.lookAt(
      pointer.x * 0.16,
      -pointer.y * 0.09 - cameraProgress * 0.14,
      0
    );

    moon.rotation.y = -0.65 + elapsed * 0.012;
    moon.rotation.x = 0.12 + Math.sin(elapsed * 0.024) * 0.027;

    moonHalo.material.opacity = 0.5 + Math.sin(elapsed * 0.24) * 0.045;
    atmosphereMaterial.uniforms.uStrength.value =
      0.31 + Math.sin(elapsed * 0.3) * 0.035;

    candleLight.intensity =
      11.3 +
      Math.sin(elapsed * 2.7) * 0.65 +
      Math.sin(elapsed * 5.5) * 0.32;

    bridge.update(elapsed);

    for (const item of books) {
      const { book, phase, speed, x, y, z, roll } = item;
      const angle = elapsed * speed + phase;

      book.position.x = x + Math.sin(angle * 0.65) * 0.19;
      book.position.y = y + Math.sin(angle * 1.45) * 0.15;
      book.position.z = z + Math.cos(angle) * 0.32;

      book.rotation.x = -0.19 + Math.sin(angle) * 0.17;
      book.rotation.y = Math.cos(angle * 0.8) * 0.44;
      book.rotation.z = roll + Math.sin(angle * 0.65) * 0.12;

      book.userData.glow.material.opacity =
        0.34 + Math.sin(angle * 2.2) * 0.09;
    }

    for (const item of flames) {
      const t = elapsed + item.phase;

      const flicker =
        0.95 +
        Math.sin(t * 5.5) * 0.07 +
        Math.sin(t * 9.1) * 0.045 +
        Math.sin(t * 14.2) * 0.025;

      item.flame.scale.set(
        item.size * (1.58 - flicker),
        item.size * 1.46 * flicker,
        1
      );

      item.flame.material.rotation = Math.sin(t * 4.4) * 0.075;
      item.flame.material.opacity = clamp(flicker, 0.65, 1);
      item.glow.material.opacity = 0.47 * flicker;

      item.group.position.y = item.y + Math.sin(t * 0.43) * 0.055;
    }

    for (let i = 0; i < emberCount; i++) {
      const spark = emberSeeds[i];

      emberPositions[i * 3] =
        spark.x + Math.sin(elapsed * 0.15 + spark.phase) * 0.13;

      emberPositions[i * 3 + 1] =
        ((spark.y + 3.6 + elapsed * spark.speed) % 7.2) - 3.6;

      emberPositions[i * 3 + 2] =
        spark.z + Math.cos(elapsed * 0.11 + spark.phase) * 0.09;
    }

    emberPositionAttribute.needsUpdate = true;

    renderer.render(scene, camera);

    if (firstFrame) {
      firstFrame = false;
      setSceneReady(true);
    }
  }

  function animate(now) {
    if (!running || disposed) return;

    frame = requestAnimationFrame(animate);

    // 限制最高約 45 FPS，避免無必要的高刷新率耗電。
    if (previous && now - previous < 1000 / 45) return;

    const delta = previous
      ? Math.min((now - previous) / 1000, 0.075)
      : 1 / 60;

    previous = now;

    try {
      render(delta);
    } catch (error) {
      stop();
      sceneFailed = true;
      setSceneReady(false);

      console.warn('月夜場景暫時無法顯示，已切換為靜態背景。', error);
    }
  }

  function start() {
    if (running || disposed || sceneFailed) return;

    running = true;
    previous = 0;

    frame = requestAnimationFrame(animate);
  }

  function stop() {
    running = false;

    cancelAnimationFrame(frame);

    frame = 0;
    previous = 0;
  }

  const resizeHandler = debounce(resize, 100);

  hero.addEventListener('pointermove', pointerMove, { passive: true });
  hero.addEventListener('pointerleave', pointerLeave);

  if (supportsResizeObserver) {
    resizeObserver = new ResizeObserver(resizeHandler);
    resizeObserver.observe(sceneContainer);
  } else {
    window.addEventListener('resize', resizeHandler, { passive: true });
  }

  function dispose() {
    if (disposed) return;

    disposed = true;
    stop();

    hero.removeEventListener('pointermove', pointerMove);
    hero.removeEventListener('pointerleave', pointerLeave);

    resizeObserver?.disconnect();
    window.removeEventListener('resize', resizeHandler);

    const geometries = new Set();
    const materials = new Set();
    const textures = new Set([
      colorMap,
      bumpMap,
      glowTexture,
      flameTexture,
      pageTexture
    ]);

    scene.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);

      const objectMaterials = Array.isArray(object.material)
        ? object.material
        : [object.material];

      for (const material of objectMaterials) {
        if (!material) continue;

        materials.add(material);

        for (const value of Object.values(material)) {
          if (value?.isTexture) textures.add(value);
        }
      }
    });

    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(material => material.dispose());
    textures.forEach(texture => texture.dispose());

    scene.clear();
    renderer.dispose();
  }

  resize();

  return { start, stop, resize, dispose };
}

async function initThreeScene() {
  if (
    !hero ||
    !sceneContainer ||
    !sceneCanvas ||
    sceneController ||
    sceneLoading ||
    sceneFailed ||
    !canRender3D()
  ) return;

  sceneLoading = true;

  const generation = ++sceneGeneration;

  let renderer = null;

  try {
    const context = sceneCanvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      depth: true,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power'
    });

    if (!context) {
      sceneFailed = true;
      setSceneReady(false);
      return;
    }

    // 透過 index.html 的 import map 載入唯一外部 JS 依賴。
    const THREE = await import('three');

    if (generation !== sceneGeneration || !canRender3D()) return;

    renderer = new THREE.WebGLRenderer({
      canvas: sceneCanvas,
      context,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power'
    });

    sceneController = buildThreeScene(THREE, renderer);

    updateScenePlayback();
  } catch (error) {
    renderer?.dispose();

    sceneFailed = true;
    setSceneReady(false);

    console.warn('Three.js 或 WebGL 無法載入，保留月夜圖書館靜態場景。', error);
  } finally {
    sceneLoading = false;

    if (
      generation !== sceneGeneration &&
      canRender3D() &&
      !sceneController &&
      !sceneFailed
    ) {
      scheduleThreeScene();
    }
  }
}

let sceneSchedule = 0;

function scheduleThreeScene() {
  if (!canRender3D() || sceneController || sceneLoading || sceneFailed) return;

  if ('requestIdleCallback' in window) {
    if (sceneSchedule) window.cancelIdleCallback(sceneSchedule);

    sceneSchedule = window.requestIdleCallback(() => {
      sceneSchedule = 0;
      initThreeScene();
    }, { timeout: 1500 });
  } else {
    clearTimeout(sceneSchedule);

    sceneSchedule = window.setTimeout(() => {
      sceneSchedule = 0;
      initThreeScene();
    }, 180);
  }
}

sceneCanvas?.addEventListener('webglcontextlost', event => {
  event.preventDefault();

  sceneController?.stop();
  setSceneReady(false);
});

sceneCanvas?.addEventListener('webglcontextrestored', () => {
  disposeScene();

  sceneFailed = false;

  if (canRender3D()) scheduleThreeScene();
});

setSceneReady(false);

if (supportsObserver && hero) {
  const heroObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      state.heroVisible = entry.isIntersecting;

      if (state.heroVisible && canRender3D() && !sceneController) {
        scheduleThreeScene();
      }

      updateScenePlayback();
    }
  }, {
    threshold: 0,
    rootMargin: '100px 0px 100px 0px'
  });

  heroObserver.observe(hero);
} else {
  scheduleThreeScene();
}

/* ============================================================
   15 · 生命週期、效能與無障礙動態偏好
   ============================================================ */

function refreshExperience() {
  updateMotionPreference();

  starfield.refresh();

  if (!canRender3D()) {
    disposeScene();
  } else if (!sceneController && state.heroVisible) {
    scheduleThreeScene();
  } else {
    sceneController?.resize();
  }

  requestScrollUpdate();
}

listenMedia(reducedMotion, refreshExperience);
listenMedia(mobileViewport, refreshExperience);

let previousMobileState = isMobile();

window.addEventListener('resize', debounce(() => {
  const currentMobileState = isMobile();

  if (currentMobileState !== previousMobileState) {
    previousMobileState = currentMobileState;
    refreshExperience();
  }
}, 200), { passive: true });

document.addEventListener('visibilitychange', () => {
  updateScenePlayback();

  if (!document.hidden) {
    requestScrollUpdate();
  }
});

window.addEventListener('pagehide', event => {
  sceneController?.stop();

  if (!event.persisted) {
    disposeScene();
  }
});

window.addEventListener('pageshow', event => {
  if (!event.persisted) return;

  refreshExperience();
  updateScenePlayback();
});

$$('.faq-item').forEach(item => {
  item.addEventListener('toggle', () => {
    item.classList.toggle('is-open', item.open);
    requestScrollUpdate();
  });
});

if (supportsResizeObserver) {
  const contentObserver = new ResizeObserver(requestScrollUpdate);

  sections.forEach(section => contentObserver.observe(section));
}

document.fonts?.ready.then(() => {
  requestScrollUpdate();
  sceneController?.resize();
});

window.addEventListener('load', () => {
  requestScrollUpdate();

  if (canRender3D() && state.heroVisible) {
    scheduleThreeScene();
  }
}, { once: true });

requestScrollUpdate();

if (canRender3D() && hero) {
  const rect = hero.getBoundingClientRect();

  if (rect.bottom > 0 && rect.top < window.innerHeight) {
    scheduleThreeScene();
  }
}

root.classList.add('is-ready');

/* ===== �u�W�ȪA��ܮء]ntfy ���~�A�L��ݦ��A���^===== */
(function () {
  'use strict';
  var INBOX = 'akasha-eye-inbox-x7k9p2d4';
  var BASE = 'https://ntfy.sh/';
  function vid() {
    var v = null;
    try { v = localStorage.getItem('ak_vid'); } catch (e) {}
    if (!v) {
      v = 'v' + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem('ak_vid', v); } catch (e) {}
    }
    return v;
  }
  var VID = vid();
  var RTOPIC = 'akasha-eye-reply-' + VID;
  var lastId = 'all';
  var greeted = false;

  var fab = document.getElementById('chat-fab');
  var panel = document.getElementById('chat-panel');
  var log = document.getElementById('chat-log');
  var form = document.getElementById('chat-form');
  var input = document.getElementById('chat-input');
  var nameI = document.getElementById('chat-name');
  var dot = document.getElementById('chat-dot');
  var stext = document.getElementById('chat-status-text');
  var closeB = document.getElementById('chat-close');
  if (!fab || !panel) return;

  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function addMsg(who, text, me) {
    var d = document.createElement('div');
    d.className = 'chat-msg ' + (me ? 'me' : 'staff');
    d.innerHTML = '<span class="chat-who">' + esc(who) + '</span>' + esc(text);
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
  }
  function setStatus(on, label) {
    dot.className = 'chat-dot' + (on ? ' on' : ' away');
    stext.textContent = label;
  }
  function historyPush(item) {
    try {
      var h = JSON.parse(localStorage.getItem('ak_hist') || '[]');
      h.push(item);
      if (h.length > 80) h = h.slice(-80);
      localStorage.setItem('ak_hist', JSON.stringify(h));
    } catch (e) {}
  }
  function renderHistory() {
    try {
      var h = JSON.parse(localStorage.getItem('ak_hist') || '[]');
      h.forEach(function (m) { addMsg(m.who, m.text, !!m.me); });
    } catch (e) {}
  }

  fab.addEventListener('click', function () {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) {
      input.focus();
      if (!greeted) {
        greeted = true;
        renderHistory();
        addMsg('�p�O�U����', '�w��Ө���d�褧�� ? ���w���B�p�O�Χ޳N���D���i�H�����d���A����b�u�ɷ|�Y�ɦ^�СC', false);
        poll(true);
      }
    }
  });
  closeB.addEventListener('click', function () { panel.hidden = true; });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var text = (input.value || '').trim();
    if (!text) return;
    var name = (nameI.value || '').trim() || '�X��';
    addMsg(name, text, true);
    historyPush({ who: name, text: text, me: true, t: Date.now() });
    input.value = '';
    var payload = JSON.stringify({ v: VID, n: name, m: text, t: Date.now() });
    fetch(BASE + INBOX, { method: 'POST', body: payload })
      .then(function (r) { setStatus(true, '�w�e�F�A���豵����'); })
      .catch(function () { setStatus(false, '�s�u���ѡA�еy��A��'); });
    setTimeout(function () {
      fetch(BASE + RTOPIC, { method: 'POST', body: JSON.stringify({ m: '�w����z���T�� ? ����p�O�|�ɧ֦^�С]�b�u�ɧY�ɦ^�^�C', t: Date.now() }) }).catch(function () {});
    }, 900);
  });

  function poll(all) {
    var url = BASE + RTOPIC + '/json?poll=1&since=' + (all ? 'all' : lastId);
    fetch(url).then(function (r) { return r.text(); }).then(function (txt) {
      setStatus(true, '����b�u���Y�ɯd��');
      txt.split('\n').forEach(function (line) {
        if (!line.trim()) return;
        try {
          var j = JSON.parse(line);
          if (j.id) lastId = j.id;
          if (j.message) {
            var d = JSON.parse(j.message);
            if (d && d.m) { addMsg('�p�O�U����', d.m, false); historyPush({ who: '�p�O�U����', text: d.m, me: false, t: Date.now() }); }
          }
        } catch (e) {}
      });
    }).catch(function () { setStatus(false, '�d���Ҧ��]�������u���^'); });
  }
  setInterval(function () { if (!panel.hidden) poll(false); }, 6000);
})();
