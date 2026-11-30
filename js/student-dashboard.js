/* Personal dashboard content is derived only from the confirmed account. */
document.addEventListener('DOMContentLoaded', function () {
  const progress = window.WebsiteProgress;
  const assignmentEmpty = document.getElementById('dashboard-assignment-empty');
  const hbLink = document.getElementById('dashboard-assignment-hb');
  let assignmentUid;

  async function showAssignment(uid) {
    assignmentUid = uid;
    hbLink.hidden = true;
    assignmentEmpty.hidden = false;
    if (!uid || !window.crypto?.subtle) return;

    try {
      const course = await window.findStudentCourse(uid);
      if (uid !== assignmentUid) return;
      if (course) {
        hbLink.hidden = false;
        assignmentEmpty.hidden = true;
      }
    } catch (error) {
      console.warn('Could not check the personal lesson assignment.', error);
    }
  }

  function render() {
    const summary = progress.summary();
    if (summary.uid !== assignmentUid) showAssignment(summary.uid);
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
