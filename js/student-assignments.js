/* Assigned course URLs keyed by Firebase UID fingerprints. */
(function () {
  const hbUidHashes = new Set([
    '1e10d884c3b1f12346488c8329ca918ee9739d8230f6e95ec564589d6c927f3a',
    'b3047ea7af03bc27f52a8ccc23ddb26ad47b42727a24498fc55511cc80697c6d',
    'c261873ba5d471df253c95e523144815cd54d875071d91e77c6b3683b22f9c0b',
  ]);

  window.findStudentCourse = async function (uid) {
    if (!uid || !window.crypto?.subtle) return null;
    const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid));
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    return hbUidHashes.has(hash) ? 'students/hb/index.html' : null;
  };
})();
