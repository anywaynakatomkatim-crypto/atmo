// ==============================================
// ATMO v1.0.3a
// Personal Edition
// ==============================================

(function () {

  "use strict";

  const VERSION = "1.0.3a";

  const telegram = window.Telegram?.WebApp;

  const inside = Boolean(
    telegram && telegram.initData
  );

  const telegramUser = inside
    ? telegram.initDataUnsafe?.user
    : null;

  // Используется только для локальных настроек.
  // Не заменяет серверную авторизацию.

  const localUserId = telegramUser?.id
    ? String(telegramUser.id)
    : "browser";

  const storageKey =
    "atmo_personal_" + localUserId;

  const defaults = {

    name: "",

    fullscreen: true,

    haptics: true,

    animations: true,

    showDate: true,

    compact: true

  };

  let settings = loadSettings();

  let fullScreenRequested = false;


  // ============================================
  // ЛОКАЛЬНЫЕ НАСТРОЙКИ
  // ============================================

  function loadSettings() {

    try {

      const raw = localStorage.getItem(
        storageKey
      );

      if (!raw) return { ...defaults };

      const data = JSON.parse(raw);

      return {

        ...defaults,

        ...data

      };

    } catch (error) {

      return { ...defaults };

    }

  }


  function saveSettings() {

    try {

      localStorage.setItem(

        storageKey,

        JSON.stringify(settings)

      );

      return true;

    } catch (error) {

      notify(
        "Не удалось сохранить настройки на устройстве"
      );

      return false;

    }

  }


  // ============================================
  // ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
  // ============================================

  function element(id) {

    return document.getElementById(id);

  }


  function notify(text) {

    if (typeof window.toast === "function") {

      window.toast(text);

    } else {

      console.log(text);

    }

  }


  function supportsFullscreen() {

    try {

      return Boolean(

        inside &&

        telegram.isVersionAtLeast("8.0") &&

        typeof telegram.requestFullscreen
          === "function"

      );

    } catch (error) {

      return false;

    }

  }


  // ============================================
  // ВИБРООТКЛИК
  // ============================================

  function feedback() {

    if (!settings.haptics) return;

    try {

      if (

        inside &&

        telegram.isVersionAtLeast("6.1")

      ) {

        telegram.HapticFeedback
          .selectionChanged();

      }

    } catch (error) {}

  }


  // ============================================
  // ПЕРСОНАЛЬНОЕ ИМЯ
  // ============================================

  function getName() {

    if (settings.name) {

      return settings.name;

    }

    if (telegramUser?.first_name) {

      return telegramUser.first_name;

    }

    return "";

  }


  function applyGreeting() {

    const name = getName();

    const now = new Date();

    const hour = Number(

      new Intl.DateTimeFormat(

        "ru-RU",

        {

          timeZone: "Asia/Yekaterinburg",

          hour: "2-digit",

          hourCycle: "h23"

        }

      ).format(now)

    );

    let text = "Доброй ночи";

    let icon = "🌙";

    if (hour >= 5 && hour < 12) {

      text = "Доброе утро";

      icon = "☀️";

    } else if (hour >= 12 && hour < 18) {

      text = "Добрый день";

      icon = "👋";

    } else if (hour >= 18 && hour < 23) {

      text = "Добрый вечер";

      icon = "🌙";

    }

    const greeting = element("greeting");

    if (greeting) {

      greeting.textContent =

        text +

        (name ? ", " + name : "") +

        "!\u00A0" + icon;

      greeting.style.fontSize =

        name.length > 12

          ? "22px"

          : name.length > 8

            ? "24px"

            : "26px";

    }

    const date = new Intl.DateTimeFormat(

      "ru-RU",

      {

        timeZone: "Asia/Yekaterinburg",

        weekday: "long",

        day: "numeric",

        month: "long"

      }

    ).format(now);

    const dateElement = element("today");

    if (dateElement) {

      dateElement.textContent =

        date.charAt(0).toUpperCase() +

        date.slice(1);

      dateElement.style.display =

        settings.showDate

          ? ""

          : "none";

    }

    const profileName = element(
      "profileName"
    );

    if (profileName) {

      profileName.textContent =

        name || "Пользователь Atmo";

    }

    const initial = name

      ? Array.from(name)[0].toUpperCase()

      : "A";

    const avatar = element("avatar");

    const profileAvatar = element(
      "profileAvatar"
    );

    if (avatar) {

      avatar.textContent = initial;

    }

    if (profileAvatar) {

      profileAvatar.textContent = initial;

    }

  }


  // ============================================
  // ПОЛНОЭКРАННЫЙ РЕЖИМ
  // ============================================

  function applyFullscreen(userAction = false) {

    if (!supportsFullscreen()) {

      updateFullscreenLabel();

      if (userAction) {

        notify(

          "Полноэкранный режим недоступен " +

          "в этой версии Telegram"

        );

      }

      return;

    }

    try {

      if (settings.fullscreen) {

        if (!telegram.isFullscreen) {

          if (
            fullScreenRequested &&
            !userAction
          ) {
            return;
          }

          fullScreenRequested = true;

          telegram.requestFullscreen();

        }

      } else {

        if (telegram.isFullscreen) {

          telegram.exitFullscreen();

        }

      }

    } catch (error) {

      console.log(
        "Fullscreen error:",
        error
      );

      if (userAction) {

        notify(
          "Не удалось изменить режим экрана"
        );

      }

    }

    updateFullscreenLabel();

  }


  function updateFullscreenLabel() {

    const status = element(
      "atmoFullscreenStatus"
    );

    if (!status) return;

    if (!supportsFullscreen()) {

      status.textContent =
        "Не поддерживается";

      return;

    }

    status.textContent =

      telegram.isFullscreen

        ? "Активен"

        : "Оконный режим";

  }


  // ============================================
  // ОФОРМЛЕНИЕ
  // ============================================

  function applySettings() {

    document.body.classList.toggle(

      "atmo-no-animation",

      !settings.animations

    );

    document.body.classList.toggle(

      "atmo-compact",

      settings.compact

    );

    applyGreeting();

    updateSwitches();

    updateFullscreenLabel();

  }


  // ============================================
  // ОКНО ИЗМЕНЕНИЯ ИМЕНИ
  // ============================================

  function openNameEditor() {

    feedback();

    const panel = element(
      "atmoNameModal"
    );

    const input = element(
      "atmoNameInput"
    );

    input.value = settings.name || getName();

    panel.classList.add("visible");

    setTimeout(() => {

      input.focus();

    }, 150);

  }


  function closeNameEditor() {

    element("atmoNameModal")
      .classList.remove("visible");

    element("atmoNameInput").blur();

  }


  function saveName() {

    const input = element(
      "atmoNameInput"
    );

    const name = input.value.trim();

    if (!name) {

      notify("Введите имя");

      return;

    }

    if (Array.from(name).length > 24) {

      notify("Максимум 24 символа");

      return;

    }

    settings.name = name;

    const saved = saveSettings();

    applySettings();

    closeNameEditor();

    feedback();

    if (saved) {

      notify("Имя сохранено ✓");

    }

  }


  function resetName() {

    settings.name = "";

    const saved = saveSettings();

    applySettings();

    closeNameEditor();

    if (saved) {

      notify(
        "Используется имя из Telegram"
      );

    }

  }


  // ============================================
  // ПЕРЕКЛЮЧАТЕЛИ
  // ============================================

  function changeSetting(key) {

    const allowed = [

      "fullscreen",

      "haptics",

      "animations",

      "showDate",

      "compact"

    ];

    if (!allowed.includes(key)) return;

    if (

      key === "fullscreen" &&

      !supportsFullscreen()

    ) {

      notify(
        "Обновите Telegram или откройте Mini App"
      );

      return;

    }

    settings[key] = !settings[key];

    saveSettings();

    applySettings();

    feedback();

    if (key === "fullscreen") {

      applyFullscreen(true);

    }

  }


  function updateSwitches() {

    document.querySelectorAll(

      "[data-atmo-setting]"

    ).forEach(button => {

      const key = button.dataset.atmoSetting;

      const enabled =

        key === "fullscreen" &&

        !supportsFullscreen()

          ? false

          : Boolean(settings[key]);

      button.classList.toggle(
        "enabled",
        enabled
      );

      button.setAttribute(

        "aria-checked",

        String(enabled)

      );

    });

  }


  // ============================================
  // СОЗДАНИЕ ИНТЕРФЕЙСА НАСТРОЕК
  // ============================================

  function createSettingsPanel() {

    const profile = element("profile");

    if (!profile) return;

    const panel = document.createElement(
      "div"
    );

    panel.id = "atmoPersonalSettings";

    panel.innerHTML = `

      <div class="section-title">

        Персонализация

      </div>

      <div class="glass settings">

        <button
          class="setting atmo-setting-row"
          id="atmoEditName">

          <span>👤 Изменить имя</span>

          <span class="atmo-chevron">›</span>

        </button>

        <div class="setting">

          <div>

            <div>Полный экран</div>

            <div
              class="atmo-option-hint"
              id="atmoFullscreenStatus">

              Проверка...

            </div>

          </div>

          <button
            class="atmo-switch"
            role="switch"
            aria-label="Полный экран"
            data-atmo-setting="fullscreen">

            <span></span>

          </button>

        </div>

        <div class="setting">

          <div>

            <div>Виброотклик</div>

            <div class="atmo-option-hint">

              Тактильный отклик кнопок

            </div>

          </div>

          <button
            class="atmo-switch"
            role="switch"
            aria-label="Виброотклик"
            data-atmo-setting="haptics">

            <span></span>

          </button>

        </div>

        <div class="setting">

          <div>

            <div>Анимации</div>

            <div class="atmo-option-hint">

              Плавные переходы

            </div>

          </div>

          <button
            class="atmo-switch"
            role="switch"
            aria-label="Анимации"
            data-atmo-setting="animations">

            <span></span>

          </button>

        </div>

        <div class="setting">

          <div>

            <div>Компактный интерфейс</div>

            <div class="atmo-option-hint">

              Больше информации на экране

            </div>

          </div>

          <button
            class="atmo-switch"
            role="switch"
            aria-label="Компактный интерфейс"
            data-atmo-setting="compact">

            <span></span>

          </button>

        </div>

        <div class="setting">

          <div>Показывать дату</div>

          <button
            class="atmo-switch"
            role="switch"
            aria-label="Показывать дату"
            data-atmo-setting="showDate">

            <span></span>

          </button>

        </div>

      </div>

      <div class="atmo-note">

        Настройки сохраняются на этом устройстве.

      </div>

    `;

    const firstTitle = profile.querySelector(
      ".section-title"
    );

    if (firstTitle) {

      profile.insertBefore(
        panel,
        firstTitle
      );

    } else {

      profile.appendChild(panel);

    }

    element("atmoEditName")
      .addEventListener(
        "click",
        openNameEditor
      );

    panel.querySelectorAll(

      "[data-atmo-setting]"

    ).forEach(button => {

      button.addEventListener(

        "click",

        () => {

          changeSetting(
            button.dataset.atmoSetting
          );

        }

      );

    });

  }


  // ============================================
  // МОДАЛЬНОЕ ОКНО ИМЕНИ
  // ============================================

  function createNameModal() {

    const modal = document.createElement(
      "div"
    );

    modal.id = "atmoNameModal";

    modal.className = "atmo-modal";

    modal.innerHTML = `

      <div
        class="atmo-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Изменение имени">

        <div class="atmo-modal-title">

          Как тебя называть?

        </div>

        <div class="muted">

          Это имя будет отображаться
          на главном экране Atmo.

        </div>

        <input
          id="atmoNameInput"
          class="atmo-input"
          type="text"
          maxlength="24"
          autocomplete="given-name"
          placeholder="Введите имя"
        >

        <button
          class="atmo-primary"
          id="atmoSaveName">

          Сохранить

        </button>

        <button
          class="atmo-secondary"
          id="atmoResetName">

          Использовать имя Telegram

        </button>

        <button
          class="atmo-secondary"
          id="atmoCancelName">

          Отмена

        </button>

      </div>

    `;

    document.body.appendChild(modal);

    element("atmoSaveName")
      .addEventListener(
        "click",
        saveName
      );

    element("atmoCancelName")
      .addEventListener(
        "click",
        closeNameEditor
      );

    element("atmoResetName")
      .addEventListener(
        "click",
        resetName
      );

    element("atmoNameInput")
      .addEventListener(

        "keydown",

        event => {

          if (event.key === "Enter") {

            saveName();

          }

          if (event.key === "Escape") {

            closeNameEditor();

          }

        }

      );

    modal.addEventListener(

      "click",

      event => {

        if (event.target === modal) {

          closeNameEditor();

        }

      }

    );

  }


  // ============================================
  // СТИЛИ НОВОГО ИНТЕРФЕЙСА
  // ============================================

  function createStyles() {

    const style = document.createElement(
      "style"
    );

    style.textContent = `

      .atmo-setting-row {

        width: 100%;

        text-align: left;

      }

      .atmo-chevron {

        color: var(--muted);

        font-size: 24px;

      }

      .atmo-option-hint {

        color: var(--muted);

        font-size: 11px;

        margin-top: 5px;

      }

      .atmo-note {

        font-size: 11px;

        color: var(--muted);

        margin: 10px 8px 0;

        line-height: 1.5;

      }

      .atmo-switch {

        position: relative;

        width: 50px;

        min-width: 50px;

        height: 29px;

        border-radius: 30px;

        background: #ffffff20;

        border: 1px solid #ffffff12;

        transition: background .25s ease;

      }

      .atmo-switch span {

        position: absolute;

        top: 2px;

        left: 2px;

        width: 23px;

        height: 23px;

        background: white;

        border-radius: 50%;

        box-shadow: 0 2px 7px #00000040;

        transition: transform .25s ease;

      }

      .atmo-switch.enabled {

        background: #32d478;

        border-color: #32d478;

      }

      .atmo-switch.enabled span {

        transform: translateX(21px);

      }

      .atmo-modal {

        position: fixed;

        inset: 0;

        z-index: 500;

        background: #03061099;

        backdrop-filter: blur(14px);

        -webkit-backdrop-filter: blur(14px);

        display: flex;

        align-items: center;

        justify-content: center;

        padding: 25px;

        opacity: 0;

        visibility: hidden;

        transition: all .25s ease;

      }

      .atmo-modal.visible {

        opacity: 1;

        visibility: visible;

      }

      .atmo-modal-card {

        width: 100%;

        max-width: 360px;

        padding: 23px;

        border-radius: 30px;

        background: var(--nav);

        border: 1px solid var(--border);

        box-shadow:

          0 25px 70px #00000060,

          inset 0 1px 0 #ffffff18;

        transform: scale(.93);

        transition: transform .25s ease;

      }

      .atmo-modal.visible .atmo-modal-card {

        transform: scale(1);

      }

      .atmo-modal-title {

        font-size: 22px;

        font-weight: 700;

        margin-bottom: 10px;

        letter-spacing: -.5px;

      }

      .atmo-input {

        width: 100%;

        padding: 15px;

        border-radius: 17px;

        background: #ffffff0d;

        color: var(--text);

        font-size: 17px;

        border: 1px solid var(--border);

        outline: none;

        margin: 20px 0 14px;

        font-family: inherit;

      }

      .atmo-input:focus {

        border-color: var(--accent);

      }

      .atmo-primary {

        width: 100%;

        padding: 15px;

        font-size: 15px;

        font-weight: 650;

        border-radius: 17px;

        background: linear-gradient(

          120deg,

          var(--accent),

          var(--accent2)

        );

      }

      .atmo-secondary {

        width: 100%;

        padding: 13px 5px;

        font-size: 14px;

        color: var(--muted);

      }

      .atmo-compact .header {

        margin-bottom: 16px;

      }

      .atmo-compact .weather {

        padding: 12px 16px;

        margin-top: 14px;

      }

      .atmo-compact .live {

        padding: 16px;

        margin-top: 13px;

      }

      .atmo-compact .live-title {

        margin: 13px 0 5px;

        font-size: 21px;

      }

      .atmo-compact .live-details {

        margin: 13px 0;

      }

      .atmo-compact .widget {

        padding: 13px 12px;

      }

      .atmo-compact .widget-symbol {

        margin-bottom: 8px;

      }

      .atmo-compact .widget-value {

        font-size: 23px;

      }

      .atmo-compact .section-title {

        margin-top: 18px;

      }

      .atmo-compact .widgets {

        margin-top: 13px;

      }

      .atmo-no-animation *,

      .atmo-no-animation *::before,

      .atmo-no-animation *::after {

        animation: none !important;

        transition: none !important;

      }

      #toast {

        z-index: 700;

      }

      .nav {

        box-shadow:

          0 12px 40px #00000055,

          inset 0 1px 0 #ffffff20;

      }

    `;

    document.head.appendChild(style);

  }


  // ============================================
  // ОБНОВЛЕНИЕ ВЕРСИИ
  // ============================================

  function updateVersion() {

    document.querySelectorAll(

      ".setting .muted, .version"

    ).forEach(item => {

      if (!item.textContent.includes("1.0.2")) {

        return;

      }

      item.childNodes.forEach(node => {

        if (node.nodeType === Node.TEXT_NODE) {

          node.textContent =

            node.textContent.replace(
              "1.0.2",
              VERSION
            );

        }

      });

    });

  }


  // ============================================
  // ЗАПУСК МОДУЛЯ
  // ============================================

  function initialize() {

    if (element("atmoPersonalSettings")) {
      return;
    }

    createStyles();

    createSettingsPanel();

    createNameModal();

    // Подключаем настройки к существующим
    // кнопкам основного приложения.

    window.haptic = feedback;

    window.greeting = applyGreeting;

    applySettings();

    updateVersion();

    if (supportsFullscreen()) {

      telegram.onEvent(

        "fullscreenChanged",

        () => {

          updateFullscreenLabel();

        }

      );

      telegram.onEvent(

        "fullscreenFailed",

        () => {

          updateFullscreenLabel();

          notify(

            "Telegram не разрешил полный экран. " +

            "Попробуйте включить его в профиле."

          );

        }

      );

      if (settings.fullscreen) {

        setTimeout(() => {

          applyFullscreen();

        }, 300);

      }

    }

    // Синхронизация приветствия после обновлений
    // времени в основном интерфейсе.

    setInterval(

      applyGreeting,

      60000

    );

    console.log(

      "Atmo Personal Edition " +

      VERSION +

      " initialized"

    );

  }


  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      initialize
    );

  } else {

    initialize();

  }

})();
