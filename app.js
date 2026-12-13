"use strict";

const STORAGE_KEY = "daymark.tasks.v2";
const LEGACY_STORAGE_KEY = "daymark.tasks.v1";
const DATE_STORAGE_KEY = "daymark.selected-date.v1";
const THEME_STORAGE_KEY = "daymark.theme.v1";
const taskForm = document.querySelector("#task-form");
const taskInput = document.querySelector("#task-input");
const taskList = document.querySelector("#task-list");
const emptyState = document.querySelector("#empty-state");
const emptyTitle = document.querySelector("#empty-title");
const emptyDescription = document.querySelector("#empty-description");
const showAllButton = document.querySelector("#show-all");
const formMessage = document.querySelector("#form-message");
const filters = document.querySelector(".filters");
const storageStatus = document.querySelector("#storage-status");
const calendarDays = document.querySelector("#calendar-days");
const calendarMonth = document.querySelector("#calendar-month");
const themeToggle = document.querySelector("#theme-toggle");

let storageAvailable = true;
const todayKey = getDateKey(new Date());
let selectedDate = loadSelectedDate();
let displayedMonth = monthStart(dateFromKey(selectedDate));
let state = {
  tasks: loadTasks(),
  filter: "all",
};

function loadTasks() {
  try {
    const current = window.localStorage.getItem(STORAGE_KEY);
    const saved = current ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!saved) return [];

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((task) => task && typeof task.text === "string")
      .map((task, index) => ({
        id: typeof task.id === "string" ? task.id : `saved-${index}`,
        text: task.text.trim().slice(0, 120),
        completed: task.completed === true,
        createdAt: Number.isFinite(task.createdAt) ? task.createdAt : Date.now(),
        date: isValidDateKey(task.date) ? task.date : todayKey,
      }))
      .filter((task) => task.text.length > 0);
  } catch {
    storageAvailable = false;
    return [];
  }
}

function getDateKey(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

function dateFromKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function isValidDateKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && getDateKey(dateFromKey(value)) === value;
}

function monthStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1, 12);
}

function loadSelectedDate() {
  try {
    const savedDate = window.localStorage.getItem(DATE_STORAGE_KEY);
    return isValidDateKey(savedDate) ? savedDate : getDateKey(new Date());
  } catch {
    storageAvailable = false;
    return getDateKey(new Date());
  }
}

function loadTheme() {
  try {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
  } catch {
    storageAvailable = false;
  }

  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme, persist = false) {
  document.documentElement.dataset.theme = theme;
  themeToggle.setAttribute("aria-pressed", String(theme === "dark"));
  themeToggle.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} mode`);
  themeToggle.title = `Switch to ${theme === "dark" ? "light" : "dark"} mode`;

  if (persist) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
    updateStorageStatus();
  }
}

function saveTasks() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }

  updateStorageStatus();
}

function updateStorageStatus() {
  storageStatus.textContent = storageAvailable
    ? "Your list is saved on this device"
    : "Your list is available until you close this tab";
}

function getSelectedDayTasks() {
  return state.tasks.filter((task) => task.date === selectedDate);
}

function setSelectedDate(dateKey) {
  if (!isValidDateKey(dateKey)) return;

  selectedDate = dateKey;
  displayedMonth = monthStart(dateFromKey(dateKey));
  state.filter = "all";
  try {
    window.localStorage.setItem(DATE_STORAGE_KEY, selectedDate);
  } catch {
    storageAvailable = false;
  }
  render();
}

function renderCalendar() {
  const firstOfMonth = monthStart(displayedMonth);
  const year = firstOfMonth.getFullYear();
  const month = firstOfMonth.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leadingBlanks = (firstOfMonth.getDay() + 6) % 7;
  const taskCounts = new Map();

  for (const task of state.tasks) {
    taskCounts.set(task.date, (taskCounts.get(task.date) || 0) + 1);
  }

  calendarMonth.textContent = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(firstOfMonth);

  const cells = [];
  for (let index = 0; index < leadingBlanks; index += 1) {
    const blank = document.createElement("span");
    blank.className = "calendar-blank";
    blank.setAttribute("aria-hidden", "true");
    cells.push(blank);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day, 12);
    const dateKey = getDateKey(date);
    const count = taskCounts.get(dateKey) || 0;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "calendar-day";
    button.textContent = String(day);
    button.dataset.dateKey = dateKey;
    button.setAttribute("aria-pressed", String(dateKey === selectedDate));
    const fullDate = new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(date);
    button.setAttribute(
      "aria-label",
      `${fullDate}${dateKey === todayKey ? ", today" : ""}${count ? `, ${count} ${count === 1 ? "task" : "tasks"}` : ""}`,
    );
    if (dateKey === todayKey) button.classList.add("is-today");
    if (dateKey === selectedDate) button.classList.add("is-selected");
    if (count > 0) button.classList.add("has-tasks");
    cells.push(button);
  }

  calendarDays.replaceChildren(...cells);
}

function renderSelectedDate() {
  const date = dateFromKey(selectedDate);
  const dateElement = document.querySelector("#today-date");
  const titleDate = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(date);

  dateElement.dateTime = selectedDate;
  dateElement.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);

  document.querySelector("#selected-date-label").textContent =
    selectedDate === todayKey ? "TODAY" : selectedDate < todayKey ? "PAST DAY" : "UPCOMING";
  document.querySelector("#tasks-heading").textContent =
    selectedDate === todayKey ? "Today's tasks" : `Tasks for ${titleDate}`;
  document.querySelector("#input-hint").textContent =
    selectedDate === todayKey
      ? "New tasks go on the selected day."
      : `New tasks will be saved for ${new Intl.DateTimeFormat(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
        }).format(date)}.`;
}

function getVisibleTasks() {
  const dayTasks = getSelectedDayTasks();
  if (state.filter === "active") {
    return dayTasks.filter((task) => !task.completed);
  }

  if (state.filter === "completed") {
    return dayTasks.filter((task) => task.completed);
  }

  return dayTasks;
}

function createTaskElement(task) {
  const item = document.createElement("li");
  item.className = `task-item${task.completed ? " is-complete" : ""}`;
  item.dataset.id = task.id;

  const toggle = document.createElement("button");
  toggle.className = "task-toggle";
  toggle.type = "button";
  toggle.dataset.action = "toggle";
  toggle.dataset.id = task.id;
  toggle.setAttribute("aria-pressed", String(task.completed));
  toggle.setAttribute(
    "aria-label",
    `${task.completed ? "Mark as to do" : "Mark as complete"}: ${task.text}`,
  );
  toggle.innerHTML = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3.5 8.2 2.8 2.7 6.2-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>';

  const copy = document.createElement("div");
  copy.className = "task-copy";

  const text = document.createElement("span");
  text.className = "task-text";
  text.textContent = task.text;

  const meta = document.createElement("time");
  meta.className = "task-meta";
  meta.dateTime = new Date(task.createdAt).toISOString();
  meta.textContent = `Added ${new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(new Date(task.createdAt))}`;
  copy.append(text, meta);

  const remove = document.createElement("button");
  remove.className = "delete-button";
  remove.type = "button";
  remove.dataset.action = "delete";
  remove.dataset.id = task.id;
  remove.setAttribute("aria-label", `Delete task: ${task.text}`);
  remove.title = "Delete task";
  remove.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 7h15M9.5 10.5v7M14.5 10.5v7M6.5 7l.8 13h9.4l.8-13M9 7V4.5h6V7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>';

  item.append(toggle, copy, remove);
  return item;
}

function render() {
  const dayTasks = getSelectedDayTasks();
  const total = dayTasks.length;
  const completed = dayTasks.filter((task) => task.completed).length;
  const active = total - completed;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const visibleTasks = getVisibleTasks();

  renderSelectedDate();
  renderCalendar();

  document.querySelector("#list-count").textContent = `${total} ${total === 1 ? "task" : "tasks"}`;
  document.querySelector("#completed-count").textContent = String(completed);
  document.querySelector("#active-count").textContent = String(active);
  document.querySelector('[data-count="all"]').textContent = String(total);
  document.querySelector('[data-count="active"]').textContent = String(active);
  document.querySelector('[data-count="completed"]').textContent = String(completed);

  for (const button of filters.querySelectorAll("[data-filter]")) {
    const isSelected = button.dataset.filter === state.filter;
    button.classList.toggle("is-active", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  }

  taskList.replaceChildren(...visibleTasks.map(createTaskElement));
  emptyState.hidden = visibleTasks.length > 0;
  showAllButton.hidden = total === 0 || state.filter === "all";

  if (total === 0) {
    emptyTitle.textContent = state.tasks.length === 0 ? "A little breathing room." : "Nothing planned for this day.";
    emptyDescription.textContent = state.tasks.length === 0
      ? "Add your first task above and make a start."
      : "Add a task for this date, or choose another day in your calendar.";
  } else if (visibleTasks.length === 0 && state.filter === "active") {
    emptyTitle.textContent = "All caught up.";
    emptyDescription.textContent = "Everything on your list is complete. Nice work.";
  } else if (visibleTasks.length === 0) {
    emptyTitle.textContent = "Nothing checked off yet.";
    emptyDescription.textContent = "Your finished tasks will show up here.";
  }

  document.querySelector("#progress-ring").style.setProperty("--progress", `${percent * 3.6}deg`);
  document.querySelector("#progress-ring").setAttribute("aria-label", `${percent}% of tasks completed`);
  document.querySelector("#progress-percent").textContent = `${percent}%`;
  document.querySelector("#progress-bar").setAttribute("aria-valuenow", String(percent));
  document.querySelector("#progress-fill").style.width = `${percent}%`;

  const summary = document.querySelector("#progress-summary");
  const detail = document.querySelector("#progress-detail");
  if (total === 0) {
    summary.textContent = "You're just getting started";
    detail.textContent = "Every checked task is a win.";
  } else if (active === 0) {
    summary.textContent = "You did it. All done!";
    detail.textContent = "Take a moment to enjoy that.";
  } else if (completed > 0) {
    summary.textContent = `${completed} of ${total} tasks complete`;
    detail.textContent = `${active} ${active === 1 ? "step" : "steps"} left at your pace.`;
  } else {
    summary.textContent = "You're ready when you are";
    detail.textContent = "Pick one task and get started.";
  }

  updateStorageStatus();
}

function createId() {
  return typeof window.crypto?.randomUUID === "function"
    ? window.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const text = taskInput.value.trim();
  if (!text) {
    taskInput.setCustomValidity("Please enter a task before adding it.");
    taskInput.reportValidity();
    return;
  }

  taskInput.setCustomValidity("");
  state.tasks.push({
    id: createId(),
    text,
    completed: false,
    createdAt: Date.now(),
    date: selectedDate,
  });
  state.filter = "all";
  saveTasks();
  render();
  taskForm.reset();
  formMessage.textContent = `“${text}” added to your list.`;
  taskInput.focus();
});

taskInput.addEventListener("input", () => {
  taskInput.setCustomValidity("");
  formMessage.textContent = "";
});

filters.addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;

  state.filter = button.dataset.filter;
  render();
});

taskList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const task = state.tasks.find((item) => item.id === button.dataset.id);
  if (!task) return;

  if (button.dataset.action === "toggle") {
    task.completed = !task.completed;
    formMessage.textContent = task.completed
      ? `“${task.text}” marked complete.`
      : `“${task.text}” marked to do.`;
  } else if (button.dataset.action === "delete") {
    state.tasks = state.tasks.filter((item) => item.id !== task.id);
    formMessage.textContent = `“${task.text}” deleted.`;
  }

  saveTasks();
  render();
});

showAllButton.addEventListener("click", () => {
  state.filter = "all";
  render();
});

calendarDays.addEventListener("click", (event) => {
  const dayButton = event.target.closest("button[data-date-key]");
  if (dayButton) setSelectedDate(dayButton.dataset.dateKey);
});

document.querySelector(".calendar-controls").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-month-shift]");
  if (!button) return;

  const offset = Number(button.dataset.monthShift);
  displayedMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() + offset, 1, 12);
  renderCalendar();
});

themeToggle.addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme, true);
});

window.addEventListener("storage", (event) => {
  if (event.key === null || event.key === STORAGE_KEY || event.key === LEGACY_STORAGE_KEY) {
    state.tasks = loadTasks();
  }
  if (event.key === null || event.key === DATE_STORAGE_KEY) {
    selectedDate = loadSelectedDate();
    displayedMonth = monthStart(dateFromKey(selectedDate));
  }
  if (event.key === null || event.key === THEME_STORAGE_KEY) {
    applyTheme(loadTheme());
  }
  render();
});

applyTheme(loadTheme());
render();
