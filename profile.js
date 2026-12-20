(function () {

  "use strict";

  // ============================================
  // ATMO IDENTITY & PERSONAL PROFILE
  // Version 1.0.4
  // ============================================

  const PROFILE_CONFIG = {
    VERSION: "1.0.4",
    TIMEOUT: 30000,
    SESSION_SECONDS: 3600
  };

  const telegram = window.Telegram?.WebApp;

  let loading = false;
  let sessionTimer = null;
  let requestNumber = 0;

  const byId = (id) => document.getElementById(id);

  // ============================================
  // ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
  // ============================================

  function setText(id, value) {

    const element = byId(id);

    if (element) {
      element.textContent = String(value ?? "—");
    }

  }

  function notify(text) {

    if (typeof window.toast === "function") {
      window.toast(text);
    }

  }

  function vibration() {

    if (typeof window.haptic === "function") {
      window.haptic();
    }

  }

  function formatTime(date) {

    return date.toLocaleTimeString("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "Asia/Yekaterinburg"
    });

  }

  function safeNumber(value) {

    const number = Number(value);

    return Number.isFinite(number)
      ? Math.max(0, number)
      : 0;

  }

  // ============================================
  // LIQUID GLASS DESIGN
  // ============================================

  function installStyles() {

    if (byId("atmoIdentityStyles")) return;

    const style = document.createElement("style");

    style.id = "atmoIdentityStyles";

    style.textContent = `

      #atmoIdentity {
        margin-top: 16px;
        animation: identityAppear .55s ease both;
      }

      #atmoIdentity [hidden] {
        display: none !important;
      }

      @keyframes identityAppear {
        from {
          opacity: 0;
          transform: translateY(12px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      .identity-card {
        position: relative;
        overflow: hidden;
        padding: 20px;
        border-radius: 27px;
        border: 1px solid var(--border);
        background:
          linear-gradient(
            135deg,
            rgba(130,105,255,.15),
            rgba(75,145,255,.07)
          ),
          var(--card);
        backdrop-filter: blur(30px) saturate(175%);
        -webkit-backdrop-filter: blur(30px) saturate(175%);
        isolation: isolate;
      }

      .identity-card::before {
        content: "";
        position: absolute;
        width: 180px;
        height: 180px;
        right: -70px;
        top: -90px;
        background: radial-gradient(
          circle,
          rgba(135,115,255,.25),
          transparent 70%
        );
        z-index: -1;
        pointer-events: none;
      }

      .identity-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      .identity-brand {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 2.2px;
        color: var(--muted);
      }

      .identity-state {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 10px;
        border-radius: 30px;
        font-size: 11px;
        font-weight: 600;
        background: rgba(255,255,255,.06);
        color: var(--muted);
      }

      .identity-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: currentColor;
        flex-shrink: 0;
      }

      .identity-state.success {
        color: #59e6a6;
        background: rgba(64,220,150,.10);
      }

      .identity-state.loading {
        color: #a9a0ff;
        background: rgba(145,125,255,.10);
      }

      .identity-state.loading .identity-dot {
        animation: identityPulse 1.3s infinite;
      }

      .identity-state.error {
        color: #ff9a94;
        background: rgba(255,100,100,.10);
      }

      .identity-state.guest {
        color: #ffbf72;
        background: rgba(255,175,75,.10);
      }

      @keyframes identityPulse {
        0%,100% {
          opacity: .35;
          transform: scale(.8);
        }
        50% {
          opacity: 1;
          transform: scale(1.15);
        }
      }

      .identity-role {
        display: flex;
        align-items: center;
        gap: 13px;
        margin-top: 20px;
      }

      .identity-role-icon {
        width: 47px;
        height: 47px;
        border-radius: 17px;
        display: grid;
        place-items: center;
        flex-shrink: 0;
        font-size: 23px;
        background: linear-gradient(
          135deg,
          rgba(154,125,255,.35),
          rgba(80,150,255,.16)
        );
        border: 1px solid rgba(255,255,255,.13);
      }

      .identity-role-icon.owner {
        background: linear-gradient(
          135deg,
          rgba(255,197,82,.27),
          rgba(255,135,45,.12)
        );
        border-color: rgba(255,205,110,.24);
      }

      .identity-role-name {
        font-weight: 700;
        font-size: 19px;
        letter-spacing: -.5px;
        color: var(--text);
      }

      .identity-role-description {
        margin-top: 4px;
        font-size: 12px;
        line-height: 1.5;
        color: var(--muted);
      }

      .identity-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
        margin-top: 17px;
      }

      .identity-tag {
        font-size: 12px;
        font-weight: 600;
        border-radius: 12px;
        padding: 8px 11px;
        background: rgba(255,255,255,.055);
        border: 1px solid var(--border);
        color: var(--text);
      }

      .identity-heading {
        font-size: 19px;
        font-weight: 700;
        letter-spacing: -.5px;
        margin: 25px 3px 12px;
      }

      .identity-data {
        padding: 4px 17px;
        overflow: hidden;
      }

      .identity-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        min-height: 49px;
        padding: 12px 0;
        border-bottom: 1px solid var(--border);
        font-size: 14px;
      }

      .identity-row:last-child {
        border-bottom: none;
      }

      .identity-label {
        color: var(--muted);
      }

      .identity-value {
        font-weight: 600;
        text-align: right;
        color: var(--text);
        overflow-wrap: anywhere;
      }

      .identity-stats {
        display: grid;
        grid-template-columns: repeat(2,minmax(0,1fr));
        gap: 11px;
      }

      .identity-stat {
        position: relative;
        padding: 17px;
        overflow: hidden;
        min-height: 105px;
        border-radius: 23px;
      }

      .identity-stat-number {
        font-size: 32px;
        line-height: 1.15;
        font-weight: 700;
        letter-spacing: -1.4px;
        color: var(--text);
      }

      .identity-stat-label {
        margin-top: 9px;
        color: var(--muted);
        font-size: 12px;
        line-height: 1.4;
      }

      .identity-stat-symbol {
        position: absolute;
        top: 15px;
        right: 15px;
        font-size: 17px;
        opacity: .8;
      }

      .identity-progress {
        display: flex;
        align-items: center;
        gap: 20px;
        margin-top: 12px;
        padding: 19px;
      }

      .identity-ring {
        --identity-progress: 0deg;
        width: 86px;
        height: 86px;
        flex-shrink: 0;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: conic-gradient(
          var(--accent) 0deg,
          var(--accent2) var(--identity-progress),
          rgba(255,255,255,.075)
            var(--identity-progress)
        );
      }

      .identity-ring-inner {
        width: 72px;
        height: 72px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: var(--bg);
        color: var(--text);
        font-size: 20px;
        font-weight: 700;
        letter-spacing: -.8px;
      }

      .identity-progress-title {
        font-size: 16px;
        font-weight: 650;
        margin-bottom: 7px;
      }

      .identity-progress-text {
        color: var(--muted);
        font-size: 12px;
        line-height: 1.65;
      }

      .identity-sync {
        margin-top: 13px;
        padding: 17px;
      }

      .identity-sync-line {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        color: var(--muted);
        font-size: 12px;
        margin-bottom: 13px;
      }

      .identity-button {
        width: 100%;
        min-height: 46px;
        padding: 13px;
        border: 1px solid var(--border);
        border-radius: 16px;
        color: var(--text);
        font-size: 14px;
        font-weight: 600;
        font-family: inherit;
        background: linear-gradient(
          130deg,
          rgba(145,115,255,.20),
          rgba(90,145,255,.12)
        );
        cursor: pointer;
        transition:
          transform .2s ease,
          opacity .2s ease;
        -webkit-tap-highlight-color: transparent;
      }

      .identity-button:active {
        transform: scale(.975);
      }

      .identity-button:disabled {
        opacity: .5;
        cursor: default;
      }

      .identity-error {
        margin-top: 14px;
        font-size: 13px;
        line-height: 1.6;
        color: var(--muted);
      }

      .identity-skeleton {
        height: 13px;
        border-radius: 10px;
        margin-top: 15px;
        background: linear-gradient(
          90deg,
          rgba(255,255,255,.035) 0%,
          rgba(255,255,255,.11) 50%,
          rgba(255,255,255,.035) 100%
        );
        background-size: 200% 100%;
        animation: identityShimmer 1.7s linear infinite;
      }

      @keyframes identityShimmer {
        from {
          background-position: 200% 0;
        }
        to {
          background-position: -200% 0;
        }
      }

      .identity-positive {
        color: #59e6a6 !important;
      }

      .identity-warning {
        color: #ffbf72 !important;
      }

      .identity-negative {
        color: #ff9a94 !important;
      }

      @media (prefers-reduced-motion: reduce) {

        #atmoIdentity,
        #atmoIdentity * {
          animation: none !important;
          transition: none !important;
        }

      }

    `;

    document.head.appendChild(style);

  }

  // ============================================
  // СОЗДАНИЕ ЛИЧНОГО КАБИНЕТА
  // ============================================

  function createProfile() {

    const profile = byId("profile");

    if (!profile || byId("atmoIdentity")) return;

    const container = document.createElement("div");

    container.id = "atmoIdentity";

    container.innerHTML = `

      <div class="identity-card">

        <div class="identity-top">

          <div class="identity-brand">
            ATMO IDENTITY
          </div>

          <div
            class="identity-state loading"
            id="identityState"
            aria-live="polite"
          >
            <span class="identity-dot"></span>
            <span id="identityStateText">
              Проверка
            </span>
          </div>

        </div>

        <div class="identity-role">

          <div
            class="identity-role-icon"
            id="identityRoleIcon"
          >
            ◈
          </div>

          <div>

            <div
              class="identity-role-name"
              id="identityRoleName"
            >
              Подключение
            </div>

            <div
              class="identity-role-description"
              id="identityRoleDescription"
            >
              Проверяем учётную запись Telegram
            </div>

          </div>

        </div>

        <div id="identitySkeleton">

          <div
            class="identity-skeleton"
            style="width:85%"
          ></div>

          <div
            class="identity-skeleton"
            style="width:55%"
          ></div>

        </div>

        <div
          class="identity-tags"
          id="identityTags"
          hidden
        >

          <span
            class="identity-tag"
            id="identityGroupTag"
          ></span>

          <span
            class="identity-tag"
            id="identityCourseTag"
          ></span>

          <span
            class="identity-tag"
            id="identitySubgroupTag"
          ></span>

        </div>

        <div
          class="identity-error"
          id="identityError"
          hidden
        ></div>

      </div>

      <div id="identityPrivate" hidden>

        <div class="identity-heading">
          Учебный профиль
        </div>

        <div class="glass identity-data">

          <div class="identity-row">
            <span class="identity-label">
              Университет
            </span>
            <span
              class="identity-value"
              id="identityUniversity"
            ></span>
          </div>

          <div class="identity-row">
            <span class="identity-label">
              Город
            </span>
            <span
              class="identity-value"
              id="identityCity"
            ></span>
          </div>

          <div class="identity-row">
            <span class="identity-label">
              Курс
            </span>
            <span
              class="identity-value"
              id="identityCourse"
            ></span>
          </div>

          <div class="identity-row">
            <span class="identity-label">
              Группа
            </span>
            <span
              class="identity-value"
              id="identityGroup"
            ></span>
          </div>

          <div class="identity-row">
            <span class="identity-label">
              Подгруппа
            </span>
            <span
              class="identity-value"
              id="identitySubgroup"
            ></span>
          </div>

          <div class="identity-row">
            <span class="identity-label">
              Номер по списку
            </span>
            <span
              class="identity-value"
              id="identityNumber"
            ></span>
          </div>

        </div>

        <div class="identity-heading">
          Моя статистика
        </div>

        <div class="identity-stats">

          <div class="glass identity-stat">

            <span class="identity-stat-symbol">📚</span>

            <div
              class="identity-stat-number"
              id="identityTotal"
            >—</div>

            <div class="identity-stat-label">
              Занятий в расписании
            </div>

          </div>

          <div class="glass identity-stat">

            <span class="identity-stat-symbol">🎓</span>

            <div
              class="identity-stat-number"
              id="identityExams"
            >—</div>

            <div class="identity-stat-label">
              Предстоящих экзаменов
            </div>

          </div>

          <div class="glass identity-stat">

            <span class="identity-stat-symbol">☀️</span>

            <div
              class="identity-stat-number"
              id="identityToday"
            >—</div>

            <div class="identity-stat-label">
              Занятий сегодня
            </div>

          </div>

          <div class="glass identity-stat">

            <span class="identity-stat-symbol">📅</span>

            <div
              class="identity-stat-number"
              id="identityTomorrow"
            >—</div>

            <div class="identity-stat-label">
              Занятий завтра
            </div>

          </div>

          <div class="glass identity-stat">

            <span class="identity-stat-symbol">📝</span>

            <div
              class="identity-stat-number"
              id="identityPersonalTasks"
            >—</div>

            <div class="identity-stat-label">
              Личных заданий
            </div>

          </div>

          <div class="glass identity-stat">

            <span class="identity-stat-symbol">👥</span>

            <div
              class="identity-stat-number"
              id="identitySharedTasks"
            >—</div>

            <div class="identity-stat-label">
              Общих заданий
            </div>

          </div>

        </div>

        <div class="glass identity-progress">

          <div class="identity-ring" id="identityRing">

            <div
              class="identity-ring-inner"
              id="identityPercent"
            >
              0%
            </div>

          </div>

          <div>

            <div class="identity-progress-title">
              Мой прогресс
            </div>

            <div
              class="identity-progress-text"
              id="identityCompleted"
            ></div>

            <div
              class="identity-progress-text"
              id="identityActive"
            ></div>

            <div
              class="identity-progress-text"
              id="identityOverdue"
            ></div>

          </div>

        </div>

      </div>

      <div class="glass identity-sync">

        <div class="identity-sync-line">

          <span>Синхронизация профиля</span>

          <span id="identityLastSync">—</span>

        </div>

        <button
          class="identity-button"
          id="identityRefresh"
          type="button"
        >
          Обновить данные
        </button>

      </div>

    `;

    const profileTop = profile.querySelector(
      ".profile-top"
    );

    if (profileTop) {

      profileTop.insertAdjacentElement(
        "afterend",
        container
      );

    } else {

      const heading = profile.querySelector("h1");

      if (heading) {

        heading.insertAdjacentElement(
          "afterend",
          container
        );

      } else {

        profile.prepend(container);

      }

    }

    byId("identityRefresh").addEventListener(
      "click",
      function () {

        vibration();

        loadProfile(true);

      }
    );

  }

  // ============================================
  // ОБНОВЛЕНИЕ СТАТУСОВ ATMO CLOUD
  // ============================================

  function updateSetting(
    container,
    label,
    value,
    colorClass
  ) {

    if (!container) return;

    const rows = container.querySelectorAll(
      ".setting"
    );

    rows.forEach(function (row) {

      const children = Array.from(row.children);

      if (children.length < 2) return;

      const first = children[0];

      const last = children[children.length - 1];

      if (first.textContent.trim() !== label) {
        return;
      }

      last.textContent = value;

      last.classList.remove(
        "identity-positive",
        "identity-warning",
        "identity-negative"
      );

      if (colorClass) {
        last.classList.add(colorClass);
      }

    });

  }

  function updateCloud(
    auth,
    personal,
    colorClass,
    connected
  ) {

    const cloud = byId("atmoApiPanel");

    updateSetting(
      cloud,
      "Авторизация",
      auth,
      colorClass
    );

    updateSetting(
      cloud,
      "Личные данные",
      personal,
      colorClass
    );

    const profile = byId("profile");

    updateSetting(
      profile,
      "База данных",
      connected
        ? "Подключена"
        : "Не подключена",
      connected
        ? "identity-positive"
        : "identity-warning"
    );

    updateSetting(
      profile,
      "Режим",
      connected
        ? "Личный профиль"
        : "Демонстрация",
      connected
        ? "identity-positive"
        : "identity-warning"
    );

  }

  // ============================================
  // СОСТОЯНИЯ АВТОРИЗАЦИИ
  // ============================================

  function setState(type, text) {

    const state = byId("identityState");

    if (!state) return;

    state.className = "identity-state " + type;

    setText("identityStateText", text);

  }

  function hidePrivateData() {

    const privateBlock = byId("identityPrivate");

    const tags = byId("identityTags");

    if (privateBlock) {

      privateBlock.hidden = true;

      privateBlock.querySelectorAll(
        "[id]"
      ).forEach(function (element) {

        if (element.children.length === 0) {
          element.textContent = "—";
        }

      });

    }

    if (tags) {

      tags.hidden = true;

      tags.querySelectorAll(
        "span"
      ).forEach(function (element) {

        element.textContent = "";

      });

    }

    const icon = byId("identityRoleIcon");

    if (icon) {
      icon.classList.remove("owner");
    }

    setText("identityLastSync", "—");

  }

  function showLoading() {

    hidePrivateData();

    setState("loading", "Проверка");

    setText("identityRoleIcon", "◈");

    setText("identityRoleName", "Подключение");

    setText(
      "identityRoleDescription",
      "Проверяем учётную запись Telegram"
    );

    byId("identitySkeleton").hidden = false;

    byId("identityError").hidden = true;

    updateCloud(
      "Проверка",
      "Загрузка",
      "identity-warning",
      false
    );

  }

  function showError(
    title,
    message,
    stateText,
    guest = false
  ) {

    hidePrivateData();

    setState(
      guest ? "guest" : "error",
      stateText
    );

    setText(
      "identityRoleIcon",
      guest ? "🔒" : "!"
    );

    setText("identityRoleName", title);

    setText(
      "identityRoleDescription",
      guest
        ? "Личный кабинет недоступен"
        : "Не удалось загрузить профиль"
    );

    byId("identitySkeleton").hidden = true;

    byId("identityError").hidden = false;

    setText("identityError", message);

    updateCloud(
      stateText,
      "Не подключены",
      guest
        ? "identity-warning"
        : "identity-negative",
      false
    );

  }

  // ============================================
  // АНИМАЦИЯ ПРОГРЕССА
  // ============================================

  function animateProgress(percent) {

    const ring = byId("identityRing");

    const label = byId("identityPercent");

    if (!ring || !label) return;

    const target = Math.min(
      100,
      safeNumber(percent)
    );

    const currentRequest = requestNumber;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const duration = reducedMotion ? 0 : 850;

    const started = performance.now();

    function frame(now) {

      if (currentRequest !== requestNumber) {
        return;
      }

      if (byId("identityPrivate").hidden) {
        return;
      }

      const progress = duration
        ? Math.min((now - started) / duration, 1)
        : 1;

      const eased = 1 - Math.pow(1 - progress, 3);

      const value = target * eased;

      ring.style.setProperty(
        "--identity-progress",
        value * 3.6 + "deg"
      );

      label.textContent = Math.round(value) + "%";

      if (progress < 1) {
        requestAnimationFrame(frame);
      }

    }

    requestAnimationFrame(frame);

  }

  // ============================================
  // ОТОБРАЖЕНИЕ НАСТОЯЩИХ ДАННЫХ
  // ============================================

  function renderProfile(data) {

    const profile = data.profile;

    const stats = data.statistics;

    const owner = profile.role === "owner";

    byId("identitySkeleton").hidden = true;

    byId("identityError").hidden = true;

    byId("identityPrivate").hidden = false;

    byId("identityTags").hidden = false;

    setState("success", "Авторизован");

    const roleIcon = byId("identityRoleIcon");

    roleIcon.classList.toggle("owner", owner);

    setText(
      "identityRoleIcon",
      owner ? "👑" : "🎓"
    );

    setText(
      "identityRoleName",
      owner ? "Владелец Atmo" : "Студент"
    );

    setText(
      "identityRoleDescription",
      owner
        ? "Владелец системы • ЮУрГУ"
        : "Учебный профиль подтверждён"
    );

    setText(
      "identityGroupTag",
      profile.group || "—"
    );

    setText(
      "identityCourseTag",
      profile.course + " курс"
    );

    const subgroup = String(
      profile.subgroup || ""
    );

    setText(
      "identitySubgroupTag",
      subgroup === "1" || subgroup === "2"
        ? subgroup + " подгруппа"
        : subgroup || "Не выбрана"
    );

    setText(
      "identityUniversity",
      profile.university
    );

    setText("identityCity", profile.city);

    setText("identityCourse", profile.course);

    setText("identityGroup", profile.group);

    setText(
      "identitySubgroup",
      profile.subgroup || "Не выбрана"
    );

    setText(
      "identityNumber",
      profile.studentNumber || "Не указан"
    );

    setText(
      "identityTotal",
      safeNumber(stats.scheduleTotal)
    );

    setText(
      "identityExams",
      safeNumber(stats.exams)
    );

    setText(
      "identityToday",
      safeNumber(stats.lessonsToday)
    );

    setText(
      "identityTomorrow",
      safeNumber(stats.lessonsTomorrow)
    );

    setText(
      "identityPersonalTasks",
      safeNumber(stats.personalTasks)
    );

    setText(
      "identitySharedTasks",
      safeNumber(stats.sharedTasks)
    );

    setText(
      "identityCompleted",
      "Выполнено: " +
      safeNumber(stats.completedTasks) +
      " из " +
      safeNumber(stats.personalTasks)
    );

    setText(
      "identityActive",
      "В работе: " +
      safeNumber(stats.activeTasks)
    );

    const overdue = safeNumber(
      stats.overdueTasks
    );

    setText(
      "identityOverdue",
      "Просрочено: " + overdue
    );

    byId("identityOverdue").classList.toggle(
      "identity-negative",
      overdue > 0
    );

    animateProgress(stats.progress);

    setText(
      "identityLastSync",
      formatTime(new Date())
    );

    updateCloud(
      "Подтверждена",
      "Подключены",
      "identity-positive",
      true
    );

  }

  // ============================================
  // ПРОВЕРКА АДРЕСА СЕРВЕРА
  // ============================================

  function getProfileUrl() {

    const address = window.ATMO_API_URL;

    if (
      !address ||
      typeof address !== "string"
    ) {
      throw new Error("API_NOT_CONFIGURED");
    }

    const url = new URL(address);

    if (
      url.protocol !== "https:" ||
      url.hostname !== "script.google.com" ||
      url.search ||
      url.hash ||
      url.port ||
      url.username ||
      url.password ||
      !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(
        url.pathname
      )
    ) {

      throw new Error("INVALID_API_URL");

    }

    url.searchParams.set("atmo", "profile");

    return url.toString();

  }

  // ============================================
  // ОТПРАВКА ЗАЩИЩЁННОГО ЗАПРОСА
  // ============================================

  async function requestProfile(initData) {

    const url = getProfileUrl();

    const controller = new AbortController();

    const timeout = setTimeout(function () {

      controller.abort();

    }, PROFILE_CONFIG.TIMEOUT);

    try {

      const response = await fetch(url, {

        method: "POST",

        mode: "cors",

        credentials: "omit",

        redirect: "follow",

        referrerPolicy: "no-referrer",

        signal: controller.signal,

        headers: {
          "Content-Type": "text/plain;charset=UTF-8"
        },

        body: JSON.stringify({
          initData: initData
        })

      });

      if (!response.ok) {

        throw new Error("HTTP_ERROR");

      }

      let data;

      try {

        data = await response.json();

      } catch (error) {

        throw new Error("INVALID_RESPONSE");

      }

      if (!data || typeof data !== "object") {

        throw new Error("INVALID_RESPONSE");

      }

      return data;

    } finally {

      clearTimeout(timeout);

    }

  }

  // ============================================
  // СРОК ДЕЙСТВИЯ СЕССИИ
  // ============================================

  function scheduleSessionExpiry(
    initData,
    serverTime
  ) {

    clearTimeout(sessionTimer);

    const params = new URLSearchParams(initData);

    const authDate = Number(
      params.get("auth_date")
    );

    const serverNow = Date.parse(serverTime);

    if (
      !Number.isSafeInteger(authDate) ||
      !Number.isFinite(serverNow)
    ) {
      return;
    }

    const expiresAt =
      (authDate + PROFILE_CONFIG.SESSION_SECONDS)
      * 1000;

    const remaining = expiresAt - serverNow;

    sessionTimer = setTimeout(function () {

      requestNumber++;

      showError(
        "Сессия завершена",
        "Закрой Atmo и открой приложение заново через Telegram.",
        "Сессия истекла",
        true
      );

    }, Math.max(0, remaining));

  }

  // ============================================
  // ОБРАБОТКА ОТВЕТОВ СЕРВЕРА
  // ============================================

  function handleServerError(data) {

    const code = String(
      data.code || data.error || ""
    );

    switch (code) {

      case "SESSION_EXPIRED":

        showError(
          "Сессия завершена",
          "Полностью закрой Atmo и открой приложение заново через Telegram.",
          "Сессия истекла",
          true
        );

        break;

      case "ACCESS_DENIED":

        showError(
          "Доступ ограничен",
          "Зарегистрируйся через Telegram-бота и дождись подтверждения доступа.",
          "Нет доступа",
          true
        );

        break;

      case "INVALID_SIGNATURE":

      case "INVALID_DATA":

      case "INVALID_USER":

        showError(
          "Авторизация не пройдена",
          "Не удалось подтвердить данные Telegram. Попробуй открыть Atmo заново.",
          "Отклонена"
        );

        break;

      case "SERVER_NOT_CONFIGURED":

        showError(
          "Сервер не настроен",
          "Необходимо проверить настройки авторизации сервера.",
          "Ошибка"
        );

        break;

      default:

        showError(
          "Ошибка сервера",
          "Не удалось получить учебный профиль. Повтори попытку немного позже.",
          "Ошибка"
        );

    }

  }

  // ============================================
  // ЗАГРУЗКА ПРОФИЛЯ
  // ============================================

  async function loadProfile(manual = false) {

    if (loading) return;

    const initData = telegram?.initData;

    if (
      typeof initData !== "string" ||
      !initData.trim()
    ) {

      showError(
        "Гостевой режим",
        "Открой Atmo через кнопку приложения в Telegram, чтобы получить доступ к личному кабинету.",
        "Гость",
        true
      );

      return;

    }

    if (!navigator.onLine) {

      showError(
        "Нет подключения",
        "Проверь подключение к интернету и повтори попытку.",
        "Нет сети"
      );

      return;

    }

    loading = true;

    clearTimeout(sessionTimer);

    const currentRequest = ++requestNumber;

    const button = byId("identityRefresh");

    button.disabled = true;

    button.textContent = "Синхронизация…";

    showLoading();

    try {

      const data = await requestProfile(initData);

      if (currentRequest !== requestNumber) {
        return;
      }

      if (data.success !== true) {

        handleServerError(data);

        return;

      }

      if (
        data.authenticated !== true ||
        data.application !== "Atmo" ||
        !data.profile ||
        !data.statistics ||
        !["owner", "student"].includes(
          data.profile.role
        )
      ) {

        throw new Error("INVALID_RESPONSE");

      }

      renderProfile(data);

      scheduleSessionExpiry(
        initData,
        data.serverTime
      );

      if (manual) {

        notify("Профиль синхронизирован");

      }

    } catch (error) {

      if (currentRequest !== requestNumber) {
        return;
      }

      if (error.name === "AbortError") {

        showError(
          "Сервер не отвечает",
          "Превышено время ожидания ответа. Повтори попытку.",
          "Таймаут"
        );

      } else if (
        error.message === "API_NOT_CONFIGURED" ||
        error.message === "INVALID_API_URL"
      ) {

        showError(
          "API не настроен",
          "Проверь подключение модуля api.js.",
          "Ошибка API"
        );

      } else if (
        error.message === "INVALID_RESPONSE"
      ) {

        showError(
          "Неожиданный ответ",
          "Проверь версию сервера и подключение маршрута личного кабинета.",
          "Ошибка API"
        );

      } else if (
        error.message === "HTTP_ERROR"
      ) {

        showError(
          "Ошибка подключения",
          "Сервер вернул ошибку HTTP. Проверь доступность развёртывания.",
          "Ошибка HTTP"
        );

      } else {

        showError(
          "Не удалось подключиться",
          "Проверь интернет. Если Atmo Cloud доступен, возможна проблема с передачей запроса авторизации.",
          "Ошибка сети"
        );

      }

    } finally {

      loading = false;

      button.disabled = false;

      button.textContent = "Обновить данные";

    }

  }

  // ============================================
  // ВЕРСИЯ ПРИЛОЖЕНИЯ
  // ============================================

  function updateVersion() {

    const elements = document.querySelectorAll(
      "#profile .setting .muted, #profile .version"
    );

    elements.forEach(function (element) {

      if (element.closest("#atmoApiPanel")) {
        return;
      }

      if (element.children.length > 0) {
        return;
      }

      const text = element.textContent;

      if (/1\.0\.[123][ab]?/.test(text)) {

        element.textContent = text.replace(
          /1\.0\.[123][ab]?/g,
          PROFILE_CONFIG.VERSION
        );

      }

    });

  }

  // ============================================
  // ЗАПУСК ATMO IDENTITY
  // ============================================

  function startIdentity() {

    installStyles();

    createProfile();

    updateVersion();

    if (!byId("atmoIdentity")) return;

    loadProfile();

    window.addEventListener(
      "online",
      function () {

        if (!loading && telegram?.initData) {

          loadProfile();

        }

      }
    );

  }

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      startIdentity
    );

  } else {

    startIdentity();

  }

})();
