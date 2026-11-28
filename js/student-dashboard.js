/* Personal dashboard content is derived only from the confirmed account. */
document.addEventListener('DOMContentLoaded', function () {
  const progress = window.WebsiteProgress;
  const assignmentEmpty = document.getElementById('dashboard-assignment-empty');
  const hbLink = document.getElementById('dashboard-assignment-hb');
  // Firebase account fingerprints for the HB lesson list.
  const hbUidHashes = new Set([
    '1e10d884c3b1f12346488c8329ca918ee9739d8230f6e95ec564589d6c927f3a',
    'b3047ea7af03bc27f52a8ccc23ddb26ad47b42727a24498fc55511cc80697c6d',
    'c261873ba5d471df253c95e523144815cd54d875071d91e77c6b3683b22f9c0b',
  ]);
  let assignmentUid;

  async function showAssignment(uid) {
    assignmentUid = uid;
    hbLink.hidden = true;
    assignmentEmpty.hidden = false;
    if (!uid || !window.crypto?.subtle) return;

    try {
      const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid));
      if (uid !== assignmentUid) return;
      const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      if (hbUidHashes.has(hash)) {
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
    document.getElementById('dashboard-lessons-intro').textContent = lessons.length ?
      'Pick up a lesson you have started, or explore another course below.' :
      'Choose a course below to get started. Your lessons will appear here as you practise.';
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
