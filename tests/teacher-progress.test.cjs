const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('../tools/test-browser/node_modules/jsdom');

test('teacher sees assigned lessons, one lesson score and classroom completion', async () => {
  const dom = new JSDOM(fs.readFileSync('teacher-progress.html', 'utf8'), {
    url: 'https://website.test/teacher-progress.html', runScripts: 'outside-only',
  });
  const { window: w } = dom;
  const tick = () => new Promise(resolve => setTimeout(resolve, 0));
  const read = path => fs.readFileSync(path, 'utf8');
  try {
    w.eval(read('js/website-lesson-catalog.js'));
    w.eval(read('js/website-progress.js'));
    w.eval(read('js/student-assignments.js'));
    const course = 'students/hb/index.html';
    const path = 'students/hb/4-past-simple.html';
    const [first, second] = w.WebsiteLessonCatalog.find(lesson => lesson.path === path).activities;
    w.findStudentCourse = async uid => uid === 'assigned' ? course : null;
    w.fetch = async url => ({ ok: true, text: async () => read(url.pathname.slice(1)) });
    let access = null;
    w.teacherProgressAccess = () => access;
    w.eval(read('js/teacher-progress.js').replace(/^import .*\n/, ''));
    const roster = w.document.getElementById('teacher-students');
    assert.equal(roster.hidden, true);

    const marks = {};
    let failSave = false;
    access = {
      read: async () => ({
        students: [{ uid: 'assigned', data: { name: 'Test student', websiteProgress: JSON.stringify({
          version: 2, days: [], lessons: { [path]: { completedAt: 1, activities: {
            [first.id]: { gradedScore: { correct: 4, total: 5 } },
            [second.id]: { checked: true, score: 2, total: 5 },
          } } },
        }) } }, { uid: 'unassigned', data: { name: 'Hidden student' } }],
        inClass: { assigned: marks },
      }),
      setInClass: async (uid, lesson, complete) => {
        assert.equal(uid, 'assigned');
        if (failSave) throw new Error('Offline');
        marks[lesson] = complete;
      },
    };
    w.document.dispatchEvent(new w.Event('websiteAccountChanged'));
    await tick();
    assert.equal(roster.querySelectorAll('li').length, 7);
    assert.doesNotMatch(roster.textContent, /Hidden student/);
    assert.match(roster.querySelector('summary').textContent, /1 of 7 completed/);
    assert.match(roster.textContent, /Lesson score: 6 \/ 10/);

    const checkboxes = roster.querySelectorAll('input');
    checkboxes[3].click();
    await tick();
    assert.match(roster.querySelector('summary').textContent, /1 of 7 completed/);
    checkboxes[0].click();
    await tick();
    assert.match(roster.querySelector('summary').textContent, /2 of 7 completed/);
    w.document.getElementById('teacher-refresh').click();
    await tick();
    const worksheet = roster.querySelector('input');
    assert.equal(worksheet.checked, true);
    failSave = true;
    worksheet.click();
    await tick();
    assert.equal(worksheet.checked, true);
    assert.match(w.document.getElementById('teacher-status').textContent, /could not be saved/);
  } finally { dom.window.close(); }
});
