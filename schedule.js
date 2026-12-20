(function () {

  "use strict";

  // ============================================
  // ATMO SMART SCHEDULE
  // Version 1.0.5
  // ============================================

  const CONFIG = {

    VERSION: "1.0.5",

    TIMEOUT: 30000,

    CACHE_TIME: 10 * 60 * 1000,

    SESSION_TIME: 60 * 60 * 1000,

    TIMEZONE: "Asia/Yekaterinburg",

    MIN_BREAK: 20,

    MIN_WINDOW: 60

  };

  const tg = window.Telegram?.WebApp;

  const $ = id => document.getElementById(id);

  let data = null;

  let selectedDate = "";

  let filter = "all";

  let loading = false;

  let lastSync = 0;

  let serverOffset = 0;

  let expiresAt = 0;

  let dayMap = new Map();

  let liveCards = [];

  let activeSheet = null;

  let previousOverflow = "";

  let previousFocus = null;

  let swipeStart = null;

  let initialized = false;

  const filterKey =
    "atmo_schedule_filter_" +
    String(
      tg?.initDataUnsafe?.user?.id || "browser"
    );

  // ============================================
  // СОЗДАНИЕ ЭЛЕМЕНТОВ
  // ============================================

  function el(tag, className, text) {

    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== undefined && text !== null) {
      element.textContent = String(text);
    }

    return element;

  }

  function button(className, text, action) {

    const element = el("button", className, text);

    element.type = "button";

    element.addEventListener("click", action);

    return element;

  }

  function setText(id, text) {

    const element = $(id);

    if (element) {
      element.textContent = String(text ?? "");
    }

  }

  function haptic() {

    if (typeof window.haptic === "function") {
      window.haptic();
    }

  }

  function toast(message) {

    if (typeof window.toast === "function") {
      window.toast(message);
    }

  }

  function capitalize(text) {

    return text
      ? text.charAt(0).toUpperCase() + text.slice(1)
      : "";

  }

  function plural(number, forms) {

    const n = Math.abs(number) % 100;

    const last = n % 10;

    if (n > 10 && n < 20) return forms[2];

    if (last > 1 && last < 5) return forms[1];

    if (last === 1) return forms[0];

    return forms[2];

  }

  // ============================================
  // ДАТА И ВРЕМЯ
  // ============================================

  const zoneFormatter = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: CONFIG.TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }
  );

  function now() {

    return Date.now() + serverOffset;

  }

  function getClock() {

    const parts = {};

    zoneFormatter
      .formatToParts(new Date(now()))
      .forEach(part => {

        parts[part.type] = part.value;

      });

    const date =
      parts.year + "-" +
      parts.month + "-" +
      parts.day;

    const seconds =
      Number(parts.hour) * 3600 +
      Number(parts.minute) * 60 +
      Number(parts.second);

    return {

      date: date,

      seconds: seconds,

      minutes: Math.floor(seconds / 60)

    };

  }

  function dateObject(key) {

    return new Date(key + "T12:00:00Z");

  }

  function shiftDate(key, days) {

    const date = dateObject(key);

    date.setUTCDate(
      date.getUTCDate() + days
    );

    return date.toISOString().slice(0, 10);

  }

  function mondayOf(key) {

    const date = dateObject(key);

    const day = date.getUTCDay();

    return shiftDate(
      key,
      -(day === 0 ? 6 : day - 1)
    );

  }

  function formatDate(key, options) {

    return dateObject(key)
      .toLocaleDateString("ru-RU", {

        ...options,

        timeZone: "UTC"

      });

  }

  function formatMinutes(value) {

    const minutes = Math.max(
      0,
      Math.round(value)
    );

    const hours = Math.floor(minutes / 60);

    const rest = minutes % 60;

    if (!hours) return rest + " мин";

    if (!rest) return hours + " ч";

    return hours + " ч " + rest + " мин";

  }

  function clockTime(minutes) {

    return String(
      Math.floor(minutes / 60)
    ).padStart(2, "0") +

    ":" +

    String(minutes % 60).padStart(2, "0");

  }

  function countdown(seconds) {

    seconds = Math.max(
      0,
      Math.ceil(seconds)
    );

    const hours = Math.floor(seconds / 3600);

    const minutes = Math.floor(
      seconds % 3600 / 60
    );

    const rest = seconds % 60;

    if (hours > 0) {

      return hours + " ч " +
             minutes + " мин";

    }

    return String(minutes).padStart(2, "0") +
           ":" +
           String(rest).padStart(2, "0");

  }

  // ============================================
  // ФИЛЬТРЫ ЗАНЯТИЙ
  // ============================================

  function restoreFilter() {

    try {

      const saved = localStorage.getItem(
        filterKey
      );

      if (
        ["all", "required", "exams"].includes(saved)
      ) {

        filter = saved;

      }

    } catch (error) {

      filter = "all";

    }

  }

  function saveFilter() {

    try {

      localStorage.setItem(filterKey, filter);

    } catch (error) {

      // Работа без сохранения настроек

    }

  }

  function filteredLessons(lessons) {

    if (filter === "required") {

      return lessons.filter(lesson => {

        return lesson.category !== "consultation";

      });

    }

    if (filter === "exams") {

      return lessons.filter(lesson => {

        return lesson.category === "exam";

      });

    }

    return lessons.slice();

  }

  function updateFilters() {

    document.querySelectorAll(
      "[data-sch-filter]"
    ).forEach(element => {

      const active =
        element.dataset.schFilter === filter;

      element.classList.toggle(
        "is-active",
        active
      );

      element.setAttribute(
        "aria-pressed",
        String(active)
      );

    });

  }

  // ============================================
  // ИСТОЧНИК РАСПИСАНИЯ
  // ============================================

  function sourceLink() {

    const link = el(
      "a",
      "sch-source-link",
      "Источник расписания — ЮУрГУ ↗"
    );

    let url =
      "https://www.susu.ru/students/schedules/1048/group/3252";

    try {

      const source = new URL(data?.source?.url);

      if (
        source.protocol === "https:" &&
        ["www.susu.ru", "susu.ru"].includes(
          source.hostname
        ) &&
        !source.username &&
        !source.password &&
        !source.port
      ) {

        url = source.href;

      }

    } catch (error) {

      // Используется официальный адрес группы

    }

    link.href = url;

    link.target = "_blank";

    link.rel = "noopener noreferrer";

    return link;

  }

  function renderFooter() {

    const footer = $("schFooter");

    footer.replaceChildren();

    if (!data) return;

    if (data.source?.checked) {

      footer.append(

        el(
          "div",
          "",
          "Проверено: " + data.source.checked
        )

      );

    }

    if (data.source?.updated) {

      footer.append(

        el(
          "div",
          "",
          "Обновлено: " + data.source.updated
        )

      );

    }

    footer.append(sourceLink());

    footer.append(

      el(
        "div",
        "",
        "Atmo Smart Schedule · " +
        CONFIG.VERSION
      )

    );

  }

  // ============================================
  // СООБЩЕНИЯ И ЗАГРУЗКА
  // ============================================

  function messageBox(
    icon,
    title,
    description,
    actionText,
    action
  ) {

    const box = el("div", "sch-message");

    box.append(

      el("div", "sch-message-icon", icon),

      el("div", "sch-message-title", title),

      el(
        "div",
        "sch-message-description",
        description
      )

    );

    if (actionText && action) {

      box.append(

        button(
          "sch-action",
          actionText,
          action
        )

      );

    }

    return box;

  }

  function showLoading() {

    const content = $("schContent");

    content.replaceChildren();

    $("schCalendarArea").hidden = true;

    $("schFooter").replaceChildren();

    setText(
      "schSubtitle",
      "Синхронизация с Atmo Cloud…"
    );

    for (let i = 0; i < 4; i++) {

      content.append(

        el("div", "sch-skeleton")

      );

    }

    $("schRefresh").disabled = true;

    $("schRefreshIcon")
      .classList.add("sch-spinning");

  }

  function clearPrivateData() {

    closeSheet();

    data = null;

    dayMap.clear();

    liveCards = [];

    expiresAt = 0;

    lastSync = 0;

    $("schCalendar").replaceChildren();

    $("schContent").replaceChildren();

    $("schFooter").replaceChildren();

    $("schCalendarArea").hidden = true;

  }

  function showError(title, description) {

    clearPrivateData();

    setText(
      "schSubtitle",
      "Atmo Smart Schedule"
    );

    $("schContent").append(

      messageBox(

        "☁️",

        title,

        description,

        "Повторить попытку",

        () => loadSchedule(true)

      )

    );

  }

  // ============================================
  // ПОДКЛЮЧЕНИЕ К API
  // ============================================

  function getApiUrl() {

    if (!window.ATMO_API_URL) {

      throw new Error("API_NOT_CONFIGURED");

    }

    const url = new URL(window.ATMO_API_URL);

    if (

      url.protocol !== "https:" ||

      url.hostname !== "script.google.com" ||

      url.search ||

      url.hash ||

      url.username ||

      url.password ||

      url.port ||

      !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(
        url.pathname
      )

    ) {

      throw new Error("INVALID_API_URL");

    }

    url.searchParams.set("atmo", "schedule");

    return url.toString();

  }

  async function requestSchedule(initData) {

    const controller = new AbortController();

    const timeout = setTimeout(

      () => controller.abort(),

      CONFIG.TIMEOUT

    );

    try {

      const response = await fetch(

        getApiUrl(),

        {

          method: "POST",

          mode: "cors",

          credentials: "omit",

          redirect: "follow",

          referrerPolicy: "no-referrer",

          signal: controller.signal,

          headers: {

            "Content-Type":
              "text/plain;charset=UTF-8"

          },

          body: JSON.stringify({

            initData: initData

          })

        }

      );

      if (!response.ok) {

        throw new Error("HTTP_ERROR");

      }

      let result;

      try {

        result = await response.json();

      } catch (error) {

        throw new Error("INVALID_RESPONSE");

      }

      if (!result || typeof result !== "object") {

        throw new Error("INVALID_RESPONSE");

      }

      return result;

    } finally {

      clearTimeout(timeout);

    }

  }

  // ============================================
  // ПРОВЕРКА СЕССИИ
  // ============================================

  function checkSession() {

    if (!data) return false;

    if (!expiresAt || now() >= expiresAt) {

      showError(

        "Сессия завершена",

        "Полностью закрой Atmo и открой приложение заново через Telegram."

      );

      return false;

    }

    return true;

  }

  function processError(result) {

    const error = String(
      result.error || result.code || ""
    );

    switch (error) {

      case "ACCESS_DENIED":

        showError(

          "Доступ ограничен",

          "Для просмотра расписания необходимо получить доступ через Telegram-бота."

        );

        break;

      case "SESSION_EXPIRED":

        showError(

          "Сессия завершена",

          "Открой Atmo заново через Telegram."

        );

        break;

      case "INVALID_SIGNATURE":

      case "INVALID_DATA":

      case "INVALID_USER":

        showError(

          "Ошибка авторизации",

          "Не удалось подтвердить данные Telegram. Перезапусти приложение."

        );

        break;

      case "UNKNOWN_ROUTE":

        showError(

          "API расписания недоступен",

          "Проверь, опубликована ли серверная версия 1.0.5."

        );

        break;

      default:

        showError(

          "Ошибка сервера",

          "Не удалось получить расписание. Попробуй повторить запрос позднее."

        );

    }

  }

  // ============================================
  // ЗАГРУЗКА РАСПИСАНИЯ
  // ============================================

  async function loadSchedule(manual = false) {

    if (loading) return;

    const initData = tg?.initData;

    if (!initData) {

      showError(

        "Гостевой режим",

        "Открой Atmo через Telegram, чтобы получить персональное расписание."

      );

      return;

    }

    if (navigator.onLine === false) {

      showError(

        "Нет подключения",

        "Проверь подключение к интернету."

      );

      return;

    }

    loading = true;

    clearPrivateData();

    showLoading();

    try {

      const result = await requestSchedule(
        initData
      );

      if (result.success !== true) {

        processError(result);

        return;

      }

      if (

        result.authenticated !== true ||

        result.application !== "Atmo" ||

        !result.profile ||

        !result.statistics ||

        !Array.isArray(result.days) ||

        !result.days.every(day =>

          /^\d{4}-\d{2}-\d{2}$/.test(
            day.dateKey
          ) &&

          Array.isArray(day.lessons)

        )

      ) {

        throw new Error("INVALID_RESPONSE");

      }

      const serverTime = Date.parse(
        result.serverTime
      );

      const authDate = Number(

        new URLSearchParams(initData)
          .get("auth_date")

      );

      if (

        !Number.isFinite(serverTime) ||

        !Number.isSafeInteger(authDate) ||

        authDate <= 0

      ) {

        throw new Error("INVALID_RESPONSE");

      }

      serverOffset = serverTime - Date.now();

      expiresAt =
        authDate * 1000 +
        CONFIG.SESSION_TIME;

      if (serverTime >= expiresAt) {

        showError(

          "Сессия завершена",

          "Открой Atmo заново через Telegram."

        );

        return;

      }

      data = result;

      dayMap = new Map();

      data.days.forEach(day => {

        dayMap.set(day.dateKey, day);

      });

      lastSync = Date.now();

      const today = getClock().date;

      if (!selectedDate) {

        selectedDate = today;

        // Если сегодня нет пар,
        // открываем ближайший учебный день.

        if (!dayMap.has(today)) {

          const next = data.days.find(day => {

            return day.dateKey > today;

          });

          if (next) {

            selectedDate = next.dateKey;

          }

        }

      }

      render();

      if (manual) {

        toast("Расписание обновлено");

      }

    } catch (error) {

      if (error.name === "AbortError") {

        showError(

          "Сервер не отвечает",

          "Превышено время ожидания ответа."

        );

      } else if (

        error.message === "API_NOT_CONFIGURED" ||

        error.message === "INVALID_API_URL"

      ) {

        showError(

          "API не настроен",

          "Не удалось определить адрес Atmo Cloud."

        );

      } else if (

        error.message === "INVALID_RESPONSE"

      ) {

        showError(

          "Неожиданный ответ",

          "Проверь подключение API расписания v1.0.5."

        );

      } else if (

        error.message === "HTTP_ERROR"

      ) {

        showError(

          "Ошибка HTTP",

          "Проверь доступность сервера Atmo."

        );

      } else {

        showError(

          "Ошибка загрузки",

          "Не удалось получить расписание. Проверь соединение или повтори попытку."

        );

      }

    } finally {

      loading = false;

      $("schRefresh").disabled = false;

      $("schRefreshIcon")
        .classList.remove("sch-spinning");

    }

  }

  // ============================================
  // ПЕРЕКЛЮЧЕНИЕ ДАТЫ
  // ============================================

  function selectDate(key) {

    if (!checkSession()) return;

    selectedDate = key;

    haptic();

    render();

  }

  function moveWeek(direction) {

    if (!selectedDate) return;

    selectDate(

      shiftDate(selectedDate, direction * 7)

    );

  }

  // ============================================
  // ИНТЕРАКТИВНЫЙ КАЛЕНДАРЬ
  // ============================================

  function renderCalendar() {

    const calendar = $("schCalendar");

    calendar.replaceChildren();

    const monday = mondayOf(selectedDate);

    const today = getClock().date;

    const names = [

      "Пн", "Вт", "Ср", "Чт",

      "Пт", "Сб", "Вс"

    ];

    const month = formatDate(

      selectedDate,

      {

        month: "long",

        year: "numeric"

      }

    ).replace(/\s*г\.$/, "");

    setText("schMonth", capitalize(month));

    for (let i = 0; i < 7; i++) {

      const key = shiftDate(monday, i);

      const day = dayMap.get(key);

      const lessons = filteredLessons(
        day?.lessons || []
      );

      const element = button(

        "sch-day",

        "",

        () => selectDate(key)

      );

      element.classList.toggle(

        "is-selected",

        key === selectedDate

      );

      element.classList.toggle(

        "is-today",

        key === today

      );

      element.classList.toggle(

        "is-empty",

        lessons.length === 0

      );

      element.setAttribute(

        "aria-pressed",

        String(key === selectedDate)

      );

      element.setAttribute(

        "aria-label",

        formatDate(key, {

          day: "numeric",

          month: "long"

        })

      );

      element.append(

        el(

          "span",

          "sch-day-name",

          names[i]

        ),

        el(

          "span",

          "sch-day-number",

          Number(key.slice(8, 10))

        )

      );

      const dots = el(

        "span",

        "sch-day-dots"

      );

      if (lessons.length) {

        const hasExam = lessons.some(

          lesson => lesson.category === "exam"

        );

        const onlyConsultations = lessons.every(

          lesson =>
            lesson.category === "consultation"

        );

        const count = Math.min(

          lessons.length,

          3

        );

        for (let j = 0; j < count; j++) {

          let className = "sch-day-dot";

          if (hasExam && j === 0) {

            className += " exam";

          } else if (onlyConsultations) {

            className += " consultation";

          }

          dots.append(el("span", className));

        }

      }

      element.append(dots);

      calendar.append(element);

    }

  }

  // ============================================
  // РАСЧЁТ ДЛИТЕЛЬНОСТИ И ОКОН
  // ============================================

  function calculateDay(lessons) {

    if (!lessons.length) return null;

    const first = lessons[0].startMinutes;

    let end = lessons[0].endMinutes;

    let study = end - first;

    const gaps = new Map();

    for (let i = 1; i < lessons.length; i++) {

      const lesson = lessons[i];

      const gap = lesson.startMinutes - end;

      if (gap >= CONFIG.MIN_BREAK) {

        gaps.set(lesson.id, {

          start: end,

          end: lesson.startMinutes,

          duration: gap,

          window: gap >= CONFIG.MIN_WINDOW

        });

      }

      if (lesson.startMinutes >= end) {

        study +=
          lesson.endMinutes -
          lesson.startMinutes;

      } else {

        study += Math.max(

          0,

          lesson.endMinutes - end

        );

      }

      end = Math.max(end, lesson.endMinutes);

    }

    return {

      first: first,

      last: end,

      duration: end - first,

      study: study,

      gaps: gaps

    };

  }

  function hasConflict(lesson, lessons) {

    return lessons.some(other => {

      return (

        other.id !== lesson.id &&

        other.startMinutes < lesson.endMinutes &&

        other.endMinutes > lesson.startMinutes

      );

    });

  }

  // ============================================
  // СВОДКА ДНЯ
  // ============================================

  function renderSummary(lessons, info) {

    const summary = el("div", "sch-summary");

    const top = el("div", "sch-summary-top");

    const left = el("div");

    const weekday = formatDate(

      selectedDate,

      { weekday: "long" }

    );

    const date = formatDate(

      selectedDate,

      {

        day: "numeric",

        month: "long"

      }

    );

    left.append(

      el(

        "div",

        "sch-summary-weekday",

        weekday

      ),

      el(

        "div",

        "sch-summary-date",

        date

      )

    );

    const count = el(

      "div",

      "sch-summary-count"

    );

    count.append(

      el(

        "div",

        "sch-summary-number",

        lessons.length

      ),

      el(

        "div",

        "sch-summary-caption",

        plural(

          lessons.length,

          ["занятие", "занятия", "занятий"]

        )

      )

    );

    top.append(left, count);

    summary.append(top);

    const details = el(

      "div",

      "sch-summary-details"

    );

    function tag(text) {

      details.append(

        el("span", "sch-summary-tag", text)

      );

    }

    if (info) {

      tag(

        clockTime(info.first) +

        " — " +

        clockTime(info.last)

      );

    }

    tag(data.profile.group);

    const subgroup = String(

      data.profile.subgroup || ""

    );

    tag(

      ["1", "2"].includes(subgroup)

        ? subgroup + " подгруппа"

        : subgroup || "Подгруппа не выбрана"

    );

    summary.append(details);

    if (info) {

      summary.append(

        el(

          "div",

          "sch-summary-note",

          "Учебный день: " +

          formatMinutes(info.duration) +

          " · Занятия: " +

          formatMinutes(info.study)

        )

      );

    }

    if (

      lessons.some(lesson =>

        lesson.subgroup?.unknown

      )

    ) {

      summary.append(

        el(

          "div",

          "sch-summary-note",

          "⚠ Есть занятия с неопределённой подгруппой."

        )

      );

    }

    return summary;

  }

  // ============================================
  // ПЕРЕРЫВЫ И ОКНА
  // ============================================

  function renderGap(gap) {

    if (!gap.window) {

      return el(

        "div",

        "sch-gap",

        "☕ Перерыв · " +

        formatMinutes(gap.duration)

      );

    }

    const box = el("div", "sch-window");

    const left = el("div");

    left.append(

      el(

        "div",

        "sch-window-title",

        "🪟 Окно"

      ),

      el(

        "div",

        "sch-window-time",

        clockTime(gap.start) +

        " — " +

        clockTime(gap.end)

      )

    );

    box.append(

      left,

      el(

        "div",

        "sch-window-duration",

        formatMinutes(gap.duration)

      )

    );

    return box;

  }

  // ============================================
  // ТИПЫ ЗАНЯТИЙ
  // ============================================

  const categoryNames = {

    lecture: "Лекция",

    practice: "Практика",

    laboratory: "Лабораторная",

    consultation: "Консультация",

    exam: "Экзамен",

    credit: "Зачёт",

    other: "Занятие"

  };

  function categoryName(lesson) {

    return categoryNames[lesson.category] ||

           lesson.type ||

           "Занятие";

  }

  // ============================================
  // КАРТОЧКА ЗАНЯТИЯ
  // ============================================

  function createLesson(

    lesson,

    index,

    lessons

  ) {

    const card = button(

      "sch-lesson",

      "",

      () => {

        haptic();

        openSheet(lesson, lessons);

      }

    );

    card.dataset.category = lesson.category;

    card.style.setProperty(

      "--sch-delay",

      Math.min(index * 40, 200) + "ms"

    );

    const top = el("div", "sch-lesson-top");

    const status = el(

      "span",

      "sch-lesson-number",

      "№ " + (index + 1)

    );

    top.append(

      el(

        "span",

        "sch-lesson-time",

        lesson.start + " — " + lesson.end

      ),

      status

    );

    const subject = el(

      "div",

      "sch-lesson-subject",

      lesson.subject

    );

    const bottom = el(

      "div",

      "sch-lesson-bottom"

    );

    bottom.append(

      el(

        "span",

        "sch-lesson-type",

        categoryName(lesson)

      ),

      el(

        "span",

        "sch-lesson-room",

        lesson.room

          ? "📍 " + lesson.room

          : "Без аудитории"

      )

    );

    const tags = el(

      "div",

      "sch-lesson-tags"

    );

    if (lesson.subgroup?.unknown) {

      tags.append(

        el(

          "span",

          "sch-tag warning",

          "⚠ Подгруппа не определена"

        )

      );

    } else if (

      lesson.subgroup?.marked &&

      ["1", "2"].includes(

        lesson.subgroup.assigned

      )

    ) {

      tags.append(

        el(

          "span",

          "sch-tag",

          lesson.subgroup.assigned +

          " подгруппа"

        )

      );

    }

    if (hasConflict(lesson, lessons)) {

      tags.append(

        el(

          "span",

          "sch-tag conflict",

          "⚡ Пересечение занятий"

        )

      );

    }

    const live = el("div", "sch-live");

    live.hidden = true;

    const liveRow = el(

      "div",

      "sch-live-row"

    );

    const liveStatus = el(

      "span",

      "sch-live-status"

    );

    const liveDot = el(

      "span",

      "sch-live-dot"

    );

    const liveTitle = el("span");

    liveStatus.append(liveDot, liveTitle);

    const liveTime = el(

      "span",

      "sch-live-time"

    );

    liveRow.append(liveStatus, liveTime);

    const progress = el(

      "div",

      "sch-progress"

    );

    const fill = el(

      "div",

      "sch-progress-fill"

    );

    progress.append(fill);

    const caption = el(

      "div",

      "sch-progress-caption"

    );

    const captionText = el(

      "span",

      "",

      "Прогресс занятия"

    );

    const percentText = el("span");

    caption.append(captionText, percentText);

    live.append(liveRow, progress, caption);

    card.append(

      top,

      subject,

      bottom,

      tags,

      live

    );

    liveCards.push({

      lesson,

      index,

      card,

      status,

      live,

      liveTitle,

      liveTime,

      progress,

      fill,

      caption,

      percentText

    });

    return card;

  }

  // ============================================
  // ДИНАМИЧЕСКИЕ ТАЙМЕРЫ
  // ============================================

  function updateTimers() {

    if (!data || !checkSession()) return;

    if (!$("schedule").classList.contains("active")) {
      return;
    }

    const clock = getClock();

    const today = clock.date;

    const seconds = clock.seconds;

    const future = liveCards.filter(item => {

      return (

        item.lesson.dateKey === today &&

        item.lesson.startMinutes * 60 > seconds

      );

    });

    const nextStart = future.length

      ? Math.min(

          ...future.map(item =>

            item.lesson.startMinutes

          )

        )

      : null;

    liveCards.forEach(item => {

      const lesson = item.lesson;

      const start = lesson.startMinutes * 60;

      const end = lesson.endMinutes * 60;

      const past =

        lesson.dateKey < today ||

        (

          lesson.dateKey === today &&

          seconds >= end

        );

      const current =

        lesson.dateKey === today &&

        seconds >= start &&

        seconds < end;

      const next =

        lesson.dateKey === today &&

        lesson.startMinutes === nextStart &&

        seconds < start;

      item.card.classList.toggle(

        "is-past",

        past

      );

      item.card.classList.toggle(

        "is-current",

        current

      );

      item.live.hidden = !(current || next);

      item.progress.hidden = !current;

      item.caption.hidden = !current;

      if (past) {

        item.status.textContent = "✓ Завершено";

        return;

      }

      if (current) {

        item.status.textContent = "Сейчас";

        item.liveTitle.textContent =

          "До окончания";

        item.liveTime.textContent =

          countdown(end - seconds);

        const percent = Math.min(

          100,

          Math.max(

            0,

            (seconds - start) /

            (end - start) * 100

          )

        );

        item.fill.style.width = percent + "%";

        item.percentText.textContent =

          Math.floor(percent) + "%";

        return;

      }

      if (next) {

        item.status.textContent = "Далее";

        item.liveTitle.textContent =

          "До начала";

        item.liveTime.textContent =

          countdown(start - seconds);

        return;

      }

      item.status.textContent =

        "№ " + (item.index + 1);

    });

  }

  // ============================================
  // ВЫДВИЖНАЯ КАРТОЧКА
  // ============================================

  function closeSheet() {

    if (!activeSheet) return;

    activeSheet.remove();

    activeSheet = null;

    document.body.style.overflow =

      previousOverflow;

    if (

      previousFocus &&

      previousFocus.isConnected

    ) {

      previousFocus.focus({

        preventScroll: true

      });

    }

    previousFocus = null;

  }

  function openSheet(lesson, lessons) {

    if (!checkSession()) return;

    closeSheet();

    previousFocus = document.activeElement;

    const sheet = el("div");

    sheet.id = "schSheet";

    const content = el(

      "div",

      "sch-sheet-content"

    );

    content.setAttribute("role", "dialog");

    content.setAttribute("aria-modal", "true");

    content.setAttribute(

      "aria-labelledby",

      "schSheetTitle"

    );

    const title = el(

      "div",

      "sch-sheet-title",

      lesson.subject

    );

    title.id = "schSheetTitle";

    content.append(

      el("div", "sch-sheet-handle"),

      el(

        "div",

        "sch-sheet-type",

        categoryName(lesson)

      ),

      title

    );

    const info = el(

      "div",

      "sch-sheet-info"

    );

    function row(label, value) {

      const line = el(

        "div",

        "sch-sheet-row"

      );

      line.append(

        el(

          "span",

          "sch-sheet-label",

          label

        ),

        el(

          "span",

          "sch-sheet-value",

          value

        )

      );

      info.append(line);

    }

    row(

      "Дата",

      capitalize(

        formatDate(lesson.dateKey, {

          weekday: "long",

          day: "numeric",

          month: "long"

        })

      )

    );

    row(

      "Время",

      lesson.start + " — " + lesson.end

    );

    row(

      "Длительность",

      formatMinutes(lesson.duration)

    );

    row(

      "Аудитория",

      lesson.room || "Не указана"

    );

    row(

      "Тип занятия",

      lesson.type

    );

    row(

      "Группа",

      data.profile.group

    );

    if (lesson.subgroup?.unknown) {

      row(

        "Подгруппа",

        "Не определена"

      );

    } else if (

      ["1", "2"].includes(

        lesson.subgroup?.assigned

      )

    ) {

      row(

        "Подгруппа",

        lesson.subgroup.assigned

      );

    } else {

      row(

        "Подгруппа",

        "Вся группа"

      );

    }

    if (hasConflict(lesson, lessons)) {

      row(

        "Внимание",

        "Есть пересечение занятий"

      );

    }

    content.append(info);

    const source = sourceLink();

    source.className = "sch-action";

    source.textContent =

      "Открыть расписание ЮУрГУ ↗";

    const close = button(

      "sch-action sch-sheet-close",

      "Закрыть",

      closeSheet

    );

    content.append(source, close);

    sheet.append(content);

    sheet.addEventListener("click", event => {

      if (event.target === sheet) {

        closeSheet();

      }

    });

    sheet.addEventListener("keydown", event => {

      if (event.key === "Tab") {

        if (

          event.shiftKey &&

          document.activeElement === source

        ) {

          event.preventDefault();

          close.focus();

        } else if (

          !event.shiftKey &&

          document.activeElement === close

        ) {

          event.preventDefault();

          source.focus();

        }

      }

    });

    previousOverflow =

      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    activeSheet = sheet;

    document.body.append(sheet);

    close.focus({ preventScroll: true });

  }

  // ============================================
  // ОТОБРАЖЕНИЕ РАСПИСАНИЯ
  // ============================================

  function render() {

    if (!initialized || !data) return;

    if (!checkSession()) return;

    liveCards = [];

    const content = $("schContent");

    content.replaceChildren();

    $("schCalendarArea").hidden = false;

    const subgroup = String(

      data.profile.subgroup || ""

    );

    setText(

      "schSubtitle",

      data.profile.group +

      " · " +

      (

        ["1", "2"].includes(subgroup)

          ? subgroup + " подгруппа"

          : subgroup || "Все подгруппы"

      )

    );

    renderCalendar();

    updateFilters();

    const day = dayMap.get(selectedDate);

    const rawLessons = day?.lessons || [];

    const lessons = filteredLessons(rawLessons);

    const info = calculateDay(lessons);

    content.append(

      renderSummary(lessons, info)

    );

    if (!rawLessons.length) {

      const outsidePeriod =

        !data.period?.first ||

        !data.period?.last ||

        selectedDate < data.period.first ||

        selectedDate > data.period.last;

      const next = data.days.find(item => {

        return (

          item.dateKey > selectedDate &&

          filteredLessons(item.lessons).length > 0

        );

      });

      content.append(

        messageBox(

          outsidePeriod ? "📅" : "☕",

          outsidePeriod

            ? "Нет данных на эту дату"

            : "Занятий не найдено",

          outsidePeriod

            ? "Эта дата находится за пределами загруженного расписания."

            : "В загруженном расписании на этот день занятий нет.",

          next

            ? "Ближайший учебный день"

            : "",

          next

            ? () => selectDate(next.dateKey)

            : null

        )

      );

      renderFooter();

      return;

    }

    if (!lessons.length) {

      content.append(

        messageBox(

          "🔎",

          "Нет занятий по фильтру",

          "На выбранную дату есть другие занятия.",

          "Показать все занятия",

          () => {

            filter = "all";

            saveFilter();

            render();

          }

        )

      );

      renderFooter();

      return;

    }

    const list = el(

      "div",

      "sch-lessons"

    );

    lessons.forEach((lesson, index) => {

      const gap = info.gaps.get(lesson.id);

      if (gap) {

        list.append(renderGap(gap));

      }

      list.append(

        createLesson(

          lesson,

          index,

          lessons

        )

      );

    });

    content.append(list);

    renderFooter();

    updateTimers();

  }

  // ============================================
  // ГОРИЗОНТАЛЬНЫЕ СВАЙПЫ
  // ============================================

  function setupSwipe() {

    const area = $("schContent");

    area.addEventListener(

      "touchstart",

      event => {

        if (

          event.touches.length !== 1 ||

          !data ||

          activeSheet

        ) {

          swipeStart = null;

          return;

        }

        const touch = event.touches[0];

        // Не мешаем системным жестам iPhone.

        if (

          touch.clientX < 28 ||

          touch.clientX > window.innerWidth - 28

        ) {

          swipeStart = null;

          return;

        }

        swipeStart = {

          x: touch.clientX,

          y: touch.clientY,

          time: Date.now()

        };

      },

      { passive: true }

    );

    area.addEventListener(

      "touchend",

      event => {

        if (!swipeStart || !data) return;

        const start = swipeStart;

        swipeStart = null;

        const touch = event.changedTouches[0];

        if (!touch) return;

        const dx = touch.clientX - start.x;

        const dy = touch.clientY - start.y;

        const elapsed = Date.now() - start.time;

        if (

          Math.abs(dx) < 75 ||

          Math.abs(dx) < Math.abs(dy) * 2 ||

          elapsed > 700

        ) {

          return;

        }

        selectDate(

          shiftDate(

            selectedDate,

            dx < 0 ? 1 : -1

          )

        );

      },

      { passive: true }

    );

    area.addEventListener(

      "touchcancel",

      () => {

        swipeStart = null;

      },

      { passive: true }

    );

  }

  // ============================================
  // ОТКРЫТИЕ СТРАНИЦЫ
  // ============================================

  function open() {

    if (!initialized || loading) return;

    if (data && !checkSession()) return;

    if (

      !data ||

      Date.now() - lastSync >= CONFIG.CACHE_TIME

    ) {

      loadSchedule();

      return;

    }

    render();

  }

  // ============================================
  // ВЕРСИЯ ПРИЛОЖЕНИЯ
  // ============================================

  function updateVersion() {

    document.querySelectorAll(

      "#profile .setting .muted, #profile .version"

    ).forEach(element => {

      if (

        element.closest("#atmoApiPanel") ||

        element.children.length

      ) {

        return;

      }

      const text = element.textContent;

      if (/1\.0\.[1234][ab]?/.test(text)) {

        element.textContent = text.replace(

          /1\.0\.[1234][ab]?/g,

          CONFIG.VERSION

        );

      }

    });

  }

  // ============================================
  // ИНИЦИАЛИЗАЦИЯ
  // ============================================

  function init() {

    if (initialized || !$("atmoSchedule")) {

      return;

    }

    initialized = true;

    restoreFilter();

    updateVersion();

    $("schRefresh").addEventListener(

      "click",

      () => {

        haptic();

        loadSchedule(true);

      }

    );

    $("schPrevious").addEventListener(

      "click",

      () => moveWeek(-1)

    );

    $("schNext").addEventListener(

      "click",

      () => moveWeek(1)

    );

    $("schToday").addEventListener(

      "click",

      () => selectDate(getClock().date)

    );

    document.querySelectorAll(

      "[data-sch-filter]"

    ).forEach(element => {

      element.addEventListener(

        "click",

        () => {

          if (!checkSession()) return;

          haptic();

          filter = element.dataset.schFilter;

          saveFilter();

          render();

        }

      );

    });

    document.addEventListener(

      "keydown",

      event => {

        if (event.key === "Escape") {

          closeSheet();

        }

      }

    );

    setupSwipe();

    setInterval(updateTimers, 1000);

    document.addEventListener(

      "visibilitychange",

      () => {

        if (document.hidden) return;

        if (data && !checkSession()) return;

        if (

          $("schedule").classList.contains("active")

        ) {

          open();

        }

      }

    );

    if (

      $("schedule").classList.contains("active")

    ) {

      open();

    }

  }

  // ============================================
  // ПУБЛИЧНЫЙ ИНТЕРФЕЙС МОДУЛЯ
  // ============================================

  window.AtmoSchedule = {

    open: open,

    render: render,

    refresh: () => loadSchedule(true),

    closeSheet: closeSheet

  };

  if (document.readyState === "loading") {

    document.addEventListener(

      "DOMContentLoaded",

      init

    );

  } else {

    init();

  }

})();
