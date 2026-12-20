// ======================================================
// ATMO API CLIENT
// Version 1.0.3b
// ======================================================

(function () {

  "use strict";

  const ATMO_CLIENT = {

    VERSION: "1.0.3b",

    API_URL: "https://script.google.com/macros/s/AKfycbwxz6eWL2Hx0UdyzxE0AK6uYzj4aqfESE50kEv5HCSrmfLrcbxSEM-Fzbho80p9EOnT/exec",

    TIMEOUT: 20000

  };


  // ====================================================
  // СОСТОЯНИЕ СОЕДИНЕНИЯ
  // ====================================================

  const connection = {

    status: "waiting",

    latency: null,

    version: null,

    serverTime: null,

    checkedAt: null,

    error: null

  };

  let checking = false;


  // ====================================================
  // ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
  // ====================================================

  function el(id) {

    return document.getElementById(id);

  }


  function notify(text) {

    if (typeof window.toast === "function") {

      window.toast(text);

    } else {

      console.log(text);

    }

  }


  function setText(id, value) {

    const element = el(id);

    if (element) {

      element.textContent = value;

    }

  }


  function formatTime(value) {

    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {

      return "—";

    }

    return new Intl.DateTimeFormat(

      "ru-RU",

      {

        timeZone: "Asia/Yekaterinburg",

        hour: "2-digit",

        minute: "2-digit",

        second: "2-digit",

        hourCycle: "h23"

      }

    ).format(date);

  }


  // ====================================================
  // ПРОВЕРКА АДРЕСА
  // ====================================================
// =============================================
// ATMO — SHARED API ENDPOINT
// Версия 1.0.4
// =============================================

Object.defineProperty(window, "ATMO_API_URL", {
  value: ATMO_CLIENT.API_URL,
  writable: false,
  configurable: false
});
  
  function validateApiUrl() {

    let url;

    try {

      url = new URL(ATMO_CLIENT.API_URL);

    } catch (error) {

      throw new Error(
        "Не указан адрес сервера"
      );

    }

    if (

      url.protocol !== "https:" ||

      url.hostname !== "script.google.com" ||

      !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/
        .test(url.pathname) ||

      url.search ||

      url.hash ||

      url.username ||

      url.password ||

      url.port

    ) {

      throw new Error(
        "Проверьте адрес сервера Apps Script"
      );

    }

    return url;

  }


  // ====================================================
  // ПРОВЕРКА ATMO API
  // ====================================================

  async function pingServer(manual = false) {

    if (checking) return;

    checking = true;

    connection.status = "checking";

    connection.error = null;

    updateInterface();

    const controller = new AbortController();

    const timeout = setTimeout(

      () => controller.abort(),

      ATMO_CLIENT.TIMEOUT

    );

    const started = performance.now();

    try {

      const url = validateApiUrl();

      url.searchParams.set(
        "atmo",
        "ping"
      );

      url.searchParams.set(
        "t",
        String(Date.now())
      );

      const response = await fetch(

        url.toString(),

        {

          method: "GET",

          mode: "cors",

          credentials: "omit",

          redirect: "follow",

          referrerPolicy: "no-referrer",

          signal: controller.signal

        }

      );

      if (!response.ok) {

        throw new Error(

          "HTTP " + response.status

        );

      }

      const responseText =
        await response.text();

      let data;

      try {

        data = JSON.parse(responseText);

      } catch (error) {

        throw new Error(

          "Сервер вернул не JSON"

        );

      }

      if (

        data.success !== true ||

        data.application !== "Atmo" ||

        data.status !== "online"

      ) {

        throw new Error(

          "Неожиданный ответ сервера"

        );

      }

      connection.status = "online";

      connection.latency = Math.round(

        performance.now() - started

      );

      connection.version = data.version;

      connection.serverTime =
        data.serverTime;

      connection.checkedAt =
        new Date().toISOString();

      connection.error = null;

      if (manual) {

        notify(

          "Сервер доступен · " +

          connection.latency +

          " мс"

        );

      }

      console.log(

        "Atmo API connected:",

        connection.version,

        connection.latency + " ms"

      );

    } catch (error) {

      connection.status = "error";

      connection.latency = null;

      connection.version = null;

      connection.serverTime = null;

      connection.checkedAt =
        new Date().toISOString();

      if (error.name === "AbortError") {

        connection.error =
          "Превышено время ожидания";

      } else if (!navigator.onLine) {

        connection.error =
          "Нет подключения к интернету";

      } else if (error instanceof TypeError) {

        connection.error =
          "Ошибка сети или ограничение CORS";

      } else {

        connection.error =
          error.message || "Ошибка подключения";

      }

      console.warn(

        "Atmo API:",

        connection.error

      );

      if (manual) {

        notify(connection.error);

      }

    } finally {

      clearTimeout(timeout);

      checking = false;

      updateInterface();

    }

  }


  // ====================================================
  // ОБНОВЛЕНИЕ ИНТЕРФЕЙСА
  // ====================================================

  function updateInterface() {

    const status = el("atmoApiStatus");

    const dot = el("atmoApiDot");

    const button = el("atmoApiCheck");

    const errorBox = el("atmoApiError");

    if (!status || !dot) return;

    dot.className = "atmo-api-dot";

    if (connection.status === "online") {

      status.textContent = "Подключён";

      status.style.color = "#57e6af";

      dot.classList.add("online");

    } else if (

      connection.status === "checking"

    ) {

      status.textContent = "Проверка...";

      status.style.color = "#ffbc76";

      dot.classList.add("checking");

    } else if (

      connection.status === "error"

    ) {

      status.textContent = "Нет соединения";

      status.style.color = "#ff798f";

      dot.classList.add("error");

    } else {

      status.textContent = "Ожидание";

      status.style.color = "var(--muted)";

    }

    setText(

      "atmoApiLatency",

      connection.latency !== null

        ? connection.latency + " мс"

        : "—"

    );

    setText(

      "atmoApiVersion",

      connection.version || "—"

    );

    setText(

      "atmoApiTime",

      formatTime(connection.serverTime)

    );

    setText(

      "atmoApiLastCheck",

      formatTime(connection.checkedAt)

    );

    if (button) {

      button.disabled = checking;

      button.textContent = checking

        ? "Проверяем соединение..."

        : "Обновить соединение";

    }

    if (errorBox) {

      errorBox.textContent =
        connection.error || "";

      errorBox.style.display =

        connection.error

          ? "block"

          : "none";

    }

  }


  // ====================================================
  // КАРТОЧКА СОСТОЯНИЯ СЕРВЕРА
  // ====================================================

  function createApiPanel() {

    const profile = el("profile");

    if (!profile) return;

    if (el("atmoApiPanel")) return;

    const panel =
      document.createElement("div");

    panel.id = "atmoApiPanel";

    panel.innerHTML = `

      <div class="section-title">

        Подключение

      </div>

      <div class="glass atmo-api-card">

        <div class="atmo-api-heading">

          <div class="atmo-api-icon">

            <svg
              viewBox="0 0 24 24"
              width="27"
              height="27"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round">

              <rect
                x="3"
                y="3"
                width="18"
                height="7"
                rx="3"
              />

              <rect
                x="3"
                y="14"
                width="18"
                height="7"
                rx="3"
              />

              <path d="M7 6.5H8M7 17.5H8"/>

            </svg>

          </div>

          <div style="flex:1">

            <div class="atmo-api-name">

              Atmo Cloud

            </div>

            <div class="atmo-api-subtitle">

              Google Apps Script

            </div>

          </div>

          <div
            class="atmo-api-dot"
            id="atmoApiDot">

          </div>

        </div>

        <div class="setting">

          <span>Сервер</span>

          <span
            class="muted"
            id="atmoApiStatus">

            Ожидание

          </span>

        </div>

        <div class="setting">

          <span>Версия API</span>

          <span
            class="muted"
            id="atmoApiVersion">

            —

          </span>

        </div>

        <div class="setting">

          <span>Время ответа</span>

          <span
            class="muted"
            id="atmoApiLatency">

            —

          </span>

        </div>

        <div class="setting">

          <span>Время сервера</span>

          <span
            class="muted"
            id="atmoApiTime">

            —

          </span>

        </div>

        <div class="setting">

          <span>Последняя проверка</span>

          <span
            class="muted"
            id="atmoApiLastCheck">

            —

          </span>

        </div>

        <div class="setting">

          <span>Авторизация</span>

          <span
            class="muted"
            style="color:#ffbc76">

            Ожидается

          </span>

        </div>

        <div class="setting">

          <span>Личные данные</span>

          <span
            class="muted"
            style="color:#ffbc76">

            Не подключены

          </span>

        </div>

        <div
          class="atmo-api-error"
          id="atmoApiError">

        </div>

        <button
          class="atmo-api-button"
          id="atmoApiCheck">

          Обновить соединение

        </button>

      </div>

      <div class="atmo-api-note">

        Время отображается по Челябинску.
        Проверяется только доступность сервера.

      </div>

    `;

    profile.appendChild(panel);

    el("atmoApiCheck")
      .addEventListener(

        "click",

        () => {

          if (

            typeof window.haptic ===
            "function"

          ) {

            window.haptic();

          }

          pingServer(true);

        }

      );

  }


  // ====================================================
  // ОФОРМЛЕНИЕ
  // ====================================================

  function createStyles() {

    const style = document.createElement(
      "style"
    );

    style.textContent = `

      .atmo-api-card {

        padding: 18px;

        background:

          linear-gradient(

            145deg,

            rgba(85,120,230,.13),

            rgba(147,90,220,.08)

          );

      }

      .atmo-api-heading {

        display: flex;

        align-items: center;

        gap: 13px;

        padding-bottom: 17px;

        border-bottom:
          1px solid rgba(255,255,255,.08);

      }

      .atmo-api-icon {

        width: 48px;

        height: 48px;

        border-radius: 17px;

        background: rgba(116,150,255,.16);

        color: var(--accent);

        display: grid;

        place-items: center;

      }

      .atmo-api-name {

        font-size: 17px;

        font-weight: 680;

        letter-spacing: -.3px;

      }

      .atmo-api-subtitle {

        font-size: 11px;

        color: var(--muted);

        margin-top: 4px;

      }

      .atmo-api-dot {

        width: 11px;

        height: 11px;

        flex-shrink: 0;

        border-radius: 50%;

        background: #8794b6;

        margin-right: 5px;

      }

      .atmo-api-dot.online {

        background: #57e6af;

        box-shadow:

          0 0 15px #57e6af70,

          0 0 0 5px #57e6af14;

      }

      .atmo-api-dot.checking {

        background: #ffbc76;

        animation:
          atmoChecking 1.2s infinite;

      }

      .atmo-api-dot.error {

        background: #ff798f;

        box-shadow:

          0 0 14px #ff798f60,

          0 0 0 5px #ff798f14;

      }

      @keyframes atmoChecking {

        0%,100% {

          opacity: .4;

        }

        50% {

          opacity: 1;

        }

      }

      .atmo-api-button {

        width: 100%;

        padding: 15px;

        margin-top: 16px;

        border-radius: 18px;

        background:

          linear-gradient(

            115deg,

            var(--accent),

            var(--accent2)

          );

        font-size: 14px;

        font-weight: 650;

        color: white;

        box-shadow:
          0 7px 20px #644dda20;

      }

      .atmo-api-button:disabled {

        opacity: .55;

        cursor: wait;

      }

      .atmo-api-note {

        margin: 11px 8px;

        color: var(--muted);

        font-size: 11px;

        line-height: 1.6;

      }

      .atmo-api-error {

        display: none;

        padding: 12px;

        margin-top: 13px;

        border-radius: 14px;

        background: #ff798f12;

        color: #ff9caf;

        font-size: 12px;

        line-height: 1.5;

        overflow-wrap: anywhere;

      }

    `;

    document.head.appendChild(style);

  }


  // ====================================================
  // ОБНОВЛЕНИЕ ВЕРСИИ
  // ====================================================

  function updateDisplayedVersion() {

    document.querySelectorAll(

      ".setting .muted, .version"

    ).forEach(item => {

      item.childNodes.forEach(node => {

        if (node.nodeType !== Node.TEXT_NODE) {

          return;

        }

        node.textContent = node.textContent

          .replace(

            /1\.0\.(?:2|3a)\b/g,

            ATMO_CLIENT.VERSION

          );

      });

    });

  }


  // ====================================================
  // ПРОВЕРКА ИНТЕРНЕТА
  // ====================================================

  function setupNetworkEvents() {

    window.addEventListener(

      "online",

      () => {

        pingServer();

      }

    );

    window.addEventListener(

      "offline",

      () => {

        connection.status = "error";

        connection.latency = null;

        connection.error =
          "Нет подключения к интернету";

        updateInterface();

      }

    );

  }


  // ====================================================
  // ЗАПУСК
  // ====================================================

  function initialize() {

    createStyles();

    createApiPanel();

    updateDisplayedVersion();

    setupNetworkEvents();

    pingServer();

    console.log(

      "Atmo API Client " +

      ATMO_CLIENT.VERSION +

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
