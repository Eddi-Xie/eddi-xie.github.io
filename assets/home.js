// Home page: old one-page links (#rig, #drone, ...) go to the new project pages,
// and the section ring tells the arm which slice is hovered.
(() => {
  const old = {
    '#rig': 'work/active-vision.html', '#drone': 'work/drone.html', '#capstone': 'work/capstone.html',
    '#coddle': 'work/coddle.html', '#shutters': 'work/shutters.html', '#lockin': 'work/lock-in.html',
    '#about': 'index.html', '#contact': 'index.html',
  };
  if (old[location.hash] && old[location.hash] !== 'index.html') location.replace(old[location.hash]);

  const stage = document.querySelector('.stage');
  if (!stage) return;
  const aim = (el) => {
    const r = el && el.getBoundingClientRect();
    stage.dispatchEvent(new CustomEvent('menu:aim', {
      detail: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null,
    }));
  };
  stage.querySelectorAll('.mtile').forEach((a) => {
    a.addEventListener('mouseenter', () => aim(a));
    a.addEventListener('mousemove', () => aim(a));
    a.addEventListener('mouseleave', () => aim(null));
    a.addEventListener('focus', () => { a.classList.add('on'); aim(a); });
    a.addEventListener('blur', () => { a.classList.remove('on'); aim(null); });
  });
})();
