/* Personal dashboard content is derived only from the confirmed account. */
document.addEventListener('DOMContentLoaded', function () {
  const progress = window.WebsiteProgress;
  const assignmentEmpty = document.getElementById('dashboard-assignment-empty');
  const assignment = document.getElementById('dashboard-assignment');
  const indexLink = document.getElementById('dashboard-lesson-index');
  const currentLesson = document.getElementById('dashboard-current-lesson');
  let assignmentUid;
  let assignmentRequest = 0;
  let courseLessons = [];

  async function showAssignment(uid) {
    assignmentUid = uid;
    const request = ++assignmentRequest;
    courseLessons = [];
    assignment.hidden = true;
    indexLink.removeAttribute('href');
    assignmentEmpty.hidden = false;
    if (!uid) return;

    try {
      const course = await window.findStudentCourse(uid);
      if (request !== assignmentRequest || !course) return;
      const root = window.WebsiteLesson.root;
      indexLink.href = new URL(course, root).href;
      assignment.hidden = false;
      assignmentEmpty.hidden = true;
      const lessons = await window.readStudentCourse(course, root);
      if (request !== assignmentRequest) return;
      courseLessons = lessons;
      renderCurrentLesson(progress.summary());
    } catch (error) {
      console.warn('Could not load the personal lesson assignment.', error);
    }
  }

  function renderCurrentLesson(summary) {
    currentLesson.replaceChildren();
    currentLesson.hidden = !courseLessons.length || ['loading', 'error'].includes(summary.status);
    if (currentLesson.hidden) return;
    const incomplete = courseLessons.filter(lesson => {
      const state = summary.lessons.find(item => item.path === lesson.path);
      return !(state?.complete ?? progress.getLessonCompletion(lesson.path));
    });
    const lesson = incomplete.find(item => item.path === summary.last?.path) || incomplete[0];
    if (!lesson) {
      currentLesson.textContent = 'All lessons and worksheets completed.';
      return;
    }
    const link = document.createElement('a');
    link.href = lesson.href;
    link.textContent = lesson.title;
    currentLesson.append('Current lesson — ', link);
  }

  function render() {
    const summary = progress.summary();
    if (summary.uid !== assignmentUid) showAssignment(summary.uid);
    renderCurrentLesson(summary);
    const name = window.WebsiteStudent?.firstName;
    document.getElementById('dashboard-greeting').textContent = summary.uid && name ? `Welcome, ${name}!` : 'My Dashboard';
    const container = document.getElementById('dashboard-lessons');
    container.replaceChildren();
    if (!summary.uid) return;
    const lessons = summary.lessons.filter(l => l.started);
    const list = document.createElement('ul'); list.className = 'activity-list';
    for (const lesson of lessons) {
      const item = document.createElement('li'); item.className = 'activity-item';
      const details = document.createElement('div'); details.className = 'activity-details';
      const link = document.createElement('a'); link.className = 'activity-title';
      link.textContent = lesson.title; link.href = new URL(lesson.path, window.WebsiteLesson.root).href;
      const status = document.createElement('p'); status.className = 'activity-meta';
      status.textContent = lesson.complete ? 'Completed' : `${lesson.done} of ${lesson.activities.length} activities done`;
      details.append(link, status); item.append(details); list.append(item);
    }
    container.append(list);
  }
  progress.subscribe(render);
  document.addEventListener('websiteAccountChanged', render);
  render();
});
