(function () {

  "use strict";

  // ============================================
  // ATMO LIQUID GLASS
  // Interface Controller
  // Version 1.0.5a
  // ============================================

  const VERSION = "1.0.5a";

  const tg = window.Telegram?.WebApp;

  let scrollScheduled = false;

  let previousScrollState = null;

  let initialized = false;

  // ============================================
  // СТЕКЛЯННЫЕ ПОДЛОЖКИ
  // ============================================

  function createGlassLayers() {

    if (!document.getElementById(
      "atmoTopGlass"
    )) {

      const top = document.createElement("div");

      top.id = "atmoTopGlass";

      top.setAttribute("aria-hidden", "true");

      document.body.appendChild(top);

    }

    if (!document.getElementById(
      "atmoBottomGlass"
    )) {

      const bottom = document.createElement("div");

      bottom.id = "atmoBottomGlass";

      bottom.setAttribute("aria-hidden", "true");

      document.body.appendChild(bottom);

    }

  }

  // ============================================
  // ОПРЕДЕЛЕНИЕ ПРОКРУТКИ
  // ============================================

  function updateScrollState() {

    scrollScheduled = false;

    const scrollPosition = Math.max(

      0,

      window.scrollY ||

      document.documentElement.scrollTop ||

      0

    );

    const scrolled = scrollPosition > 5;

    if (previousScrollState === scrolled) {

      return;

    }

    previousScrollState = scrolled;

    document.body.classList.toggle(

      "atmo-scrolled",

      scrolled

    );

  }

  function handleScroll() {

    if (scrollScheduled) return;

    scrollScheduled = true;

    requestAnimationFrame(
      updateScrollState
    );

  }

  // ============================================
  // СИСТЕМНЫЕ ОТСТУПЫ TELEGRAM
  // ============================================

  function setInset(name, value) {

    if (

      typeof value !== "number" ||

      !Number.isFinite(value) ||

      value < 0

    ) {

      return;

    }

    document.documentElement.style.setProperty(

      name,

      value + "px"

    );

  }

  function updateSafeAreas() {

    const safe = tg?.safeAreaInset;

    const content = tg?.contentSafeAreaInset;

    if (safe) {

      setInset(

        "--tg-safe-area-inset-top",

        safe.top

      );

      setInset(

        "--tg-safe-area-inset-bottom",

        safe.bottom

      );

    }

    if (content) {

      setInset(

        "--tg-content-safe-area-inset-top",

        content.top

      );

      setInset(

        "--tg-content-safe-area-inset-bottom",

        content.bottom

      );

    }

    document.body.classList.toggle(

      "atmo-fullscreen",

      Boolean(tg?.isFullscreen)

    );

    updateScrollState();

  }

  // ============================================
  // НАСТРОЙКИ АНИМАЦИЙ
  // ============================================

  function updateMotionSettings() {

    let animations = true;

    try {

      const userId =

        tg?.initDataUnsafe?.user?.id ||

        "browser";

      const key =

        "atmo_personal_" + userId;

      const saved = localStorage.getItem(key);

      if (saved) {

        const settings = JSON.parse(saved);

        if (settings.animations === false) {

          animations = false;

        }

      }

    } catch (error) {

      animations = true;

    }

    const systemReduced = window.matchMedia(

      "(prefers-reduced-motion: reduce)"

    ).matches;

    document.body.classList.toggle(

      "atmo-reduced-motion",

      !animations || systemReduced

    );

  }

  // ============================================
  // ОБНОВЛЕНИЕ ВЕРСИИ ПРИЛОЖЕНИЯ
  // ============================================

  function updateVersion() {

    const elements = document.querySelectorAll(

      "#profile .setting .muted, " +

      "#profile .version"

    );

    elements.forEach(element => {

      if (

        element.closest("#atmoApiPanel") ||

        element.children.length > 0

      ) {

        return;

      }

      const text = element.textContent;

      if (/1\.0\.5(?![a-z0-9])/i.test(text)) {

        element.textContent = text.replace(

          /1\.0\.5(?![a-z0-9])/gi,

          VERSION

        );

      }

    });

  }

  // ============================================
  // ВЕКТОРНАЯ КНОПКА ОБНОВЛЕНИЯ
  // ============================================

  function updateRefreshIcon() {

    const icon = document.getElementById(

      "schRefreshIcon"

    );

    if (!icon) return;

    icon.style.display = "inline-flex";

    icon.style.alignItems = "center";

    icon.style.justifyContent = "center";

    icon.innerHTML = `

      <svg
        width="21"
        height="21"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >

        <path
          d="M20 7V3m0 4h-4"
        />

        <path
          d="M20 7a9 9 0 1 0 1 8"
        />

      </svg>

    `;

  }

  // ============================================
  // НАБЛЮДЕНИЕ ЗА TELEGRAM
  // ============================================

  function subscribeTelegram() {

    if (typeof tg?.onEvent !== "function") {

      return;

    }

    const events = [

      "fullscreenChanged",

      "safeAreaChanged",

      "contentSafeAreaChanged",

      "viewportChanged"

    ];

    events.forEach(eventName => {

      try {

        tg.onEvent(

          eventName,

          updateSafeAreas

        );

      } catch (error) {

        // Событие недоступно в этой версии

      }

    });

  }

  // ============================================
  // ЗАПУСК
  // ============================================

  function init() {

    if (initialized) return;

    initialized = true;

    createGlassLayers();

    updateSafeAreas();

    updateMotionSettings();

    updateVersion();

    updateRefreshIcon();

    subscribeTelegram();

    window.addEventListener(

      "scroll",

      handleScroll,

      { passive: true }

    );

    window.addEventListener(

      "resize",

      updateSafeAreas,

      { passive: true }

    );

    window.addEventListener(

      "orientationchange",

      updateSafeAreas

    );

    document.addEventListener(

      "visibilitychange",

      function () {

        if (!document.hidden) {

          updateSafeAreas();

          updateMotionSettings();

        }

      }

    );

    document.addEventListener(

      "click",

      function (event) {

        const target = event.target;

        if (!(target instanceof Element)) {

          return;

        }

        if (

          target.closest("#atmoPersonalSettings")

        ) {

          setTimeout(

            updateMotionSettings,

            100

          );

        }

      }

    );

    const motion = window.matchMedia(

      "(prefers-reduced-motion: reduce)"

    );

    if (typeof motion.addEventListener === "function") {

      motion.addEventListener(

        "change",

        updateMotionSettings

      );

    }

    setTimeout(updateSafeAreas, 350);

    setTimeout(updateSafeAreas, 1000);

    setTimeout(updateVersion, 500);

  }

  if (document.readyState === "loading") {

    document.addEventListener(

      "DOMContentLoaded",

      init

    );

  } else {

    init();

  }

})();
