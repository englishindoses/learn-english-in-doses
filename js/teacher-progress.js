import { teacherProgressAccess } from './account.js';

const status = document.getElementById('teacher-status');
const refresh = document.getElementById('teacher-refresh');
const roster = document.getElementById('teacher-students');
const progress = window.WebsiteProgress;
const catalog = new Map(window.WebsiteLessonCatalog.map(lesson => [lesson.path, lesson]));
const root = new URL('./', location.href);
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
let generation = 0;
let pendingSaves = 0;

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

async function readCourse(course) {
  const url = new URL(course, root);
  const response = await fetch(url);
  if (!response.ok) throw new Error('Assigned course could not load');
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  return [...page.querySelectorAll('#student-lesson-list [data-lesson-status]')].map(marker => {
    const link = marker.closest('li').querySelector('a');
    const href = new URL(link.getAttribute('href'), url);
    const path = decodeURIComponent(href.pathname).slice(root.pathname.length);
    return { href, path, title: link.textContent.trim(), activities: catalog.get(path)?.activities || [] };
  });
}

function lessonScore(saved, activities) {
  let correct = 0;
  let total = 0;
  for (const { id } of activities) {
    const record = saved?.activities?.[id];
    const score = record?.gradedScore || progress.checkedScore(record);
    if (!score) continue;
    correct += score.correct;
    total += score.total;
  }
  return total ? `${correct} / ${total}` : 'No score yet';
}

function studentPanel(access, student, lessons, marks, index) {
  const raw = student.data.websiteProgress;
  const data = (typeof raw === 'string' ? JSON.parse(raw) : raw) || progress.empty();
  if (data.version !== 2) throw new Error('Unsupported website progress version');
  const panel = node('details');
  panel.open = index === 0;
  const name = student.data.name || student.data.websiteDisplayName || student.data.username || `Student ${index + 1}`;
  const summary = node('summary');
  const stats = node('p', '', 'activity-meta');
  const list = node('ul', '', 'activity-list');
  const days = Array.isArray(data.days) ? data.days : [];
  const last = days.reduce((latest, day) => /^\d{4}-\d{2}-\d{2}$/.test(day) && day > latest ? day : latest, '');
  const lastDate = new Date(last);
  const lastPractised = Number.isNaN(lastDate.getTime()) ? 'No practice yet' : `Last practised ${dateFormat.format(lastDate)}`;
  const { week } = progress.practiceCounts(days);
  const entries = lessons.map(lesson => {
    const saved = data.lessons?.[lesson.path];
    const online = progress.lessonComplete(saved, lesson.activities);
    const item = node('li', '', 'activity-item');
    const details = node('div', '', 'activity-details');
    const link = node('a', lesson.title, 'activity-title');
    link.href = lesson.href;
    const meta = node('p', `${online ? 'Completed online' : 'Online incomplete'} · Lesson score: ${lessonScore(saved, lesson.activities)}`, 'activity-meta');
    const label = node('label', '', 'lesson-completion-check');
    const checkbox = node('input');
    checkbox.type = 'checkbox';
    checkbox.checked = marks[lesson.path] === true;
    checkbox.setAttribute('aria-label', `Completed in class: ${lesson.title} for ${name}`);
    label.append(checkbox, ' Completed in class');
    const entry = { online, inClass: checkbox.checked };
    checkbox.addEventListener('change', async () => {
      checkbox.disabled = true;
      pendingSaves++;
      refresh.disabled = true;
      const complete = checkbox.checked;
      try {
        await access.setInClass(student.uid, lesson.path, complete);
        entry.inClass = complete;
        updateTotals();
        if (item.isConnected) status.textContent = 'Classroom completion saved.';
      } catch {
        checkbox.checked = entry.inClass;
        if (item.isConnected) status.textContent = 'Classroom completion could not be saved. Try ticking the box again.';
      } finally {
        checkbox.disabled = false;
        pendingSaves--;
        if (item.isConnected) refresh.disabled = pendingSaves > 0;
      }
    });
    details.append(link, meta, label);
    item.append(details);
    list.append(item);
    return entry;
  });

  function updateTotals() {
    const complete = entries.filter(entry => entry.online || entry.inClass).length;
    summary.textContent = `${name} · ${complete} of ${lessons.length} completed`;
  }

  updateTotals();
  stats.textContent = `${lastPractised} · ${week} practice ${week === 1 ? 'day' : 'days'} this week`;
  panel.append(summary, stats, list);
  return panel;
}

async function loadProgress() {
  const request = ++generation;
  const access = teacherProgressAccess();
  roster.hidden = true;
  roster.replaceChildren();
  refresh.hidden = !access;
  if (!access) {
    status.textContent = 'Sign in with the teacher’s Google account to view progress.';
    return;
  }

  refresh.disabled = true;
  status.textContent = 'Loading student progress…';
  try {
    const { students, inClass } = await access.read();
    const courses = new Map();
    const assigned = await Promise.all(students.map(async student => ({
      ...student, course: await window.findStudentCourse(student.uid),
    })));
    const visible = assigned.filter(student => student.course).sort((a, b) =>
      (a.data.name || a.data.websiteDisplayName || a.data.username || '').localeCompare(
        b.data.name || b.data.websiteDisplayName || b.data.username || '') || a.uid.localeCompare(b.uid));
    const panels = await Promise.all(visible.map(async (student, index) => {
      if (!courses.has(student.course)) courses.set(student.course, readCourse(student.course));
      return studentPanel(access, student, await courses.get(student.course), inClass[student.uid] || {}, index);
    }));
    if (request !== generation || !teacherProgressAccess()) return;
    roster.append(...panels);
    roster.hidden = !panels.length;
    status.textContent = panels.length ? '' : 'Assigned students appear here after their first website or app progress sync.';
  } catch {
    if (request === generation) status.textContent = 'Student progress could not load. Check your connection and teacher access, then refresh.';
  } finally {
    if (request === generation) refresh.disabled = pendingSaves > 0;
  }
}

refresh.addEventListener('click', loadProgress);
document.addEventListener('websiteAccountChanged', loadProgress);
if (teacherProgressAccess() || window.WebsiteProgress.summary().status !== 'loading') loadProgress();
