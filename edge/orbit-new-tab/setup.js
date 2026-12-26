const u = document.getElementById('u');
u.value = localStorage.getItem('orbit') || '';
document.getElementById('f').onsubmit = (e) => {
  e.preventDefault();
  try {
    const text = u.value.trim();
    const a = new URL(/^https?:/i.test(text) ? text : 'https://' + text);
    if (a.protocol !== 'https:' || !a.hostname.includes('.')) throw 0;
    localStorage.setItem('orbit', a.href);
    location.replace(a.href);
  } catch { document.getElementById('m').textContent = 'That address doesn\'t look right. Copy it from the tab where Orbit is open.'; }
};
