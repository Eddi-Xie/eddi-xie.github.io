// Home page: old one-page links (#rig, #drone, ...) go to the new project pages.
(() => {
  const old = {
    '#rig': 'work/active-vision.html', '#drone': 'work/drone.html', '#capstone': 'work/capstone.html',
    '#coddle': 'work/coddle.html', '#shutters': 'work/shutters.html', '#lockin': 'work/lock-in.html',
  };
  if (old[location.hash]) location.replace(old[location.hash]);
})();
