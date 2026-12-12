/* A student folder's authored lesson links define its dashboard scope. */
document.addEventListener('DOMContentLoaded', function () {
  const progress = window.WebsiteProgress;
  const root = window.WebsiteLesson.root;
  const list = document.getElementById('student-lesson-list');
  const entries = [...list.querySelectorAll('[data-lesson-status]')].map(status => {
    const link = status.closest('li').querySelector('a');
    const path = decodeURIComponent(new URL(link.href).pathname).slice(root.pathname.length);
    const lesson = window.WebsiteLessonCatalog.find(lesson => lesson.path === path);
    const control = document.createElement('label');
    control.className = 'lesson-completion-check';
    control.hidden = true;
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.setAttribute('aria-label', `Completed: ${link.textContent.trim()}`);
    checkbox.addEventListener('change', () => progress.setLessonCompletion(path, checkbox.checked));
    control.append(checkbox);
    link.before(control);
    return { status, path, lesson, checkbox, control, link };
  });
  const text = (id, value) => { document.getElementById(id).textContent = value; };

  function render() {
    const summary = progress.summary();
    const signedIn = Boolean(summary.uid);
    const ready = signedIn && !['loading', 'error'].includes(summary.status);
    const name = window.WebsiteStudent?.firstName;
    text('student-lessons-greeting', signedIn && name ? `${name}'s lessons` : 'My Lessons');
    const notice = document.querySelector('.website-save-notice');
    window.WebsiteLesson.updateNotice(notice, document.getElementById('save-status'));
    document.getElementById('retry-sync').hidden = summary.status !== 'error';
    document.getElementById('progress-content').hidden = !ready;
    document.getElementById('no-progress-message').hidden = signedIn || summary.status === 'loading';

    const units = entries.map(({ status, path, lesson, checkbox, control, link }) => {
      link.removeAttribute('aria-current');
      const state = summary.lessons.find(item => item.path === path);
      const complete = Boolean(state?.complete ?? progress.getLessonCompletion(path));
      checkbox.checked = ready && complete;
      checkbox.disabled = !ready;
      control.hidden = !ready;
      status.textContent = !signedIn ? 'Log in to save your progress.' : !ready ?
        'Waiting for your saved progress...' : complete ? 'Completed' :
        state?.started ? `${state.done} of ${lesson.activities.length} activities completed` : 'Not completed';
      return { lesson, state, complete };
    });
    const continuation = document.getElementById('continue-learning');
    continuation.replaceChildren();
    continuation.hidden = true;
    if (!ready) return;
    const completed = units.filter(unit => unit.complete).length;
    const meter = document.getElementById('course-percentage');
    meter.max = units.length || 1;
    meter.value = completed;
    text('course-lessons', `${completed}/${units.length}`);
    const lessons = units.filter(unit => unit.lesson).map(({ lesson, state, complete }) => ({
      ...lesson, done: state?.done || 0, started: Boolean(state?.started), complete,
    }));
    text('course-activities', lessons.reduce((total, lesson) => total + lesson.done, 0));
    text('course-activities-total', `out of ${lessons.reduce((total, lesson) => total + lesson.activities.length, 0)}`);
    text('week-days', summary.week);
    text('month-days', summary.month);
    const next = lessons.find(lesson => lesson.path === summary.last?.path && !lesson.complete) ||
      lessons.find(lesson => !lesson.complete) || lessons[lessons.length - 1];
    if (!next) return;
    const heading = document.createElement('h2');
    const readyToRevise = lessons.every(lesson => lesson.complete);
    if (!readyToRevise) entries.find(entry => entry.path === next.path)?.link.setAttribute('aria-current', 'true');
    heading.textContent = readyToRevise ? 'Ready to revise?' : 'Your next online practice';
    const description = document.createElement('p');
    description.textContent = next.title;
    const link = document.createElement('a');
    link.className = 'nav-button';
    link.href = new URL(next.path, root).href;
    link.textContent = readyToRevise ? 'Revise this lesson' : next.started ? 'Continue lesson' : 'Start lesson';
    continuation.append(heading, description, link);
    continuation.hidden = false;
  }

  progress.subscribe(render);
  document.addEventListener('websiteAccountChanged', render);
  document.getElementById('retry-sync').addEventListener('click', () => progress.flush());
  render();
});
