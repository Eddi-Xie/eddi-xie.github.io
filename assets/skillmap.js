// Skill map on the home page.
// The skills are plain buttons in the HTML, so without JS the map still reads as a list.
// With JS: picking a skill (or a whole branch) highlights the project cards that used it,
// hovering a card lights up its skills, and lines are drawn from the centre to each branch.

(() => {
  const map = document.querySelector('[data-map]');
  if (!map) return;

  const status = document.querySelector('.map-status');
  const chips = [...map.querySelectorAll('.chip')];
  const pills = [...map.querySelectorAll('.pill')];
  const cards = [...document.querySelectorAll('.work-card')];
  const titleOf = (id) => {
    const card = cards.find((c) => c.dataset.project === id);
    return card ? card.querySelector('.card-title').textContent : id;
  };
  const projectsOf = (chip) => chip.dataset.projects.split(' ').filter(Boolean);

  let active = null; // the button currently pressed, if any

  const clear = () => {
    active = null;
    [...chips, ...pills].forEach((b) => b.setAttribute('aria-pressed', 'false'));
    cards.forEach((c) => c.classList.remove('dim', 'hit'));
    map.classList.remove('filtering');
    status.textContent = '';
  };

  const show = (button, label, projects) => {
    clear();
    active = button;
    button.setAttribute('aria-pressed', 'true');
    map.classList.add('filtering');
    cards.forEach((c) => {
      const hit = projects.includes(c.dataset.project);
      c.classList.toggle('hit', hit);
      c.classList.toggle('dim', !hit);
    });
    if (projects.length) {
      const names = projects.map(titleOf);
      status.textContent = `${label}: used in ${names.join(', ')}.`;
    } else {
      cards.forEach((c) => c.classList.remove('dim'));
      status.textContent = `${label}: photos and films for this are coming soon.`;
    }
  };

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      if (active === chip) return clear();
      show(chip, chip.textContent, projectsOf(chip));
    });
  });

  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      if (active === pill) return clear();
      const branch = pill.closest('.branch');
      const own = [...branch.querySelectorAll('.chip')].flatMap(projectsOf);
      const projects = cards.map((c) => c.dataset.project).filter((id) => own.includes(id));
      show(pill, pill.textContent, projects);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && active) clear();
  });

  // Reverse link: pointing at a card lights up the skills it used.
  cards.forEach((card) => {
    const id = card.dataset.project;
    const light = (on) => chips.forEach((chip) => {
      if (projectsOf(chip).includes(id)) chip.classList.toggle('lit', on);
    });
    card.addEventListener('mouseenter', () => light(true));
    card.addEventListener('mouseleave', () => light(false));
    card.addEventListener('focusin', () => light(true));
    card.addEventListener('focusout', () => light(false));
  });

  // Spokes from the centre to each branch label, only in the wide layout.
  const svg = map.querySelector('.spokes');
  const centre = map.querySelector('.centre span');
  const wide = window.matchMedia('(min-width: 900px)');
  const NS = 'http://www.w3.org/2000/svg';

  const draw = () => {
    svg.replaceChildren();
    if (!wide.matches) return;
    const box = map.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    const c = centre.getBoundingClientRect();
    const cx = c.left + c.width / 2 - box.left;
    const cy = c.top + c.height / 2 - box.top;
    pills.forEach((pill) => {
      const p = pill.getBoundingClientRect();
      const px = p.left + p.width / 2 - box.left;
      const below = p.top - box.top > cy;
      const py = below ? p.top - box.top : p.bottom - box.top;
      const line = document.createElementNS(NS, 'path');
      const midY = (cy + py) / 2;
      line.setAttribute('d', `M${cx} ${cy} C${cx} ${midY} ${px} ${midY} ${px} ${py}`);
      line.setAttribute('class', pill.closest('.branch').className.replace('branch ', ''));
      svg.append(line);
    });
  };

  draw();
  window.addEventListener('resize', draw);
  wide.addEventListener('change', draw);
  if (document.fonts) document.fonts.ready.then(draw);
})();
