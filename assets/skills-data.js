// The skills web. Each skill: { n: name, r: level 1-5, use: [where it was used], k: [sub-skills] }.
// Leave r out for "unrated". Levels are named in LEVELS below.
// "use" takes project ids (see PROJECTS below) or the pages creative, cooking and sport.
// Edit freely: the web and the phone list are both drawn from this file.

window.PROJECTS = {
  rig: { title: 'Active vision for imitation learning', href: 'work/active-vision.html', img: 'assets/sim-tracking-poster.jpg' },
  drone: { title: 'Autonomous object-tracking drone', href: 'work/drone.html', img: 'assets/drone-hardware.jpg' },
  capstone: { title: '3D-printed radioactive imaging phantoms', href: 'work/capstone.html', img: 'assets/capstone-gradients.jpg' },
  coddle: { title: 'Coddle', href: 'work/coddle.html', img: 'assets/coddle-poster.jpg' },
  shutters: { title: 'Motorized shutter prototype', href: 'work/shutters.html', img: '' },
  lockin: { title: 'Lock-In', href: 'work/lock-in.html', img: 'assets/lockin-career.jpg' },
  creative: { title: 'Creative: film and music', href: 'creative.html', img: '' },
  cooking: { title: 'Cooking', href: 'cooking.html', img: '' },
  sport: { title: 'Sport', href: 'sport.html', img: '' },
};

window.LEVELS = [
  null,
  { name: 'Learned', what: 'Coursework or tutorials only' },
  { name: 'Tried', what: 'Used in one project, with help' },
  { name: 'Working', what: 'Built with it on my own' },
  { name: 'Strong', what: 'Several projects; I can teach it' },
  { name: 'Expert', what: 'The person others come to' },
];

// The projects offered as filters above the web, in this order.
window.FILTER_PROJECTS = ['rig', 'drone', 'capstone', 'coddle', 'shutters', 'lockin'];

window.SKILLS = [
  { n: 'Robotics & ML', b: 'robo', side: 'right', k: [
    { n: 'Robot learning', k: [
      { n: 'Imitation learning (ACT)', r: 3, use: ['rig'] },
      { n: 'LeRobot', r: 3, use: ['rig'] },
      { n: 'PyTorch', r: 3, use: ['rig'] },
      { n: 'Policy ensembles', r: 3, use: ['rig'] },
      { n: 'Teleoperated demos', r: 3, use: ['rig'] },
    ] },
    { n: 'Simulation', k: [
      { n: 'MuJoCo', r: 3, use: ['rig'] },
      { n: 'AV-ALOHA', r: 3, use: ['rig'] },
    ] },
    { n: 'Perception', k: [
      { n: 'YOLOv8 detection', r: 3, use: ['drone'] },
      { n: 'OpenCV tracking', r: 3, use: ['drone'] },
      { n: 'Camera models', r: 2, use: ['rig'] },
      { n: 'Stereo depth', r: 1 },
    ] },
    { n: 'Control & kinematics', k: [
      { n: 'Forward kinematics', r: 3, use: ['rig'] },
      { n: 'State machines', r: 3, use: ['drone'] },
      { n: '50 Hz control loops', r: 3, use: ['drone'] },
      { n: 'Kalman filter (EKF)', r: 1 },
    ] },
    { n: 'AI agents', k: [
      { n: 'LLM tool calling', r: 3, use: ['lockin'] },
      { n: 'Research agents', r: 3, use: ['lockin'] },
    ] },
    { n: 'Experiment design', use: ['rig'], k: [
      { n: 'Paired testing', r: 3, use: ['rig'] },
      { n: 'Bootstrap intervals', r: 3, use: ['rig'] },
    ] },
  ] },
  { n: 'Software', b: 'soft', side: 'right', k: [
    { n: 'Programming languages', k: [
      { n: 'C++17', r: 3, use: ['drone'] },
      { n: 'Python', r: 4, use: ['rig', 'drone', 'capstone'] },
      { n: 'TypeScript', r: 3, use: ['drone', 'coddle', 'lockin'] },
      { n: 'SQL', r: 3, use: ['coddle'] },
      { n: 'C', r: 2 },
      { n: 'MATLAB', r: 2 },
    ] },
    { n: 'Web & backend', k: [
      { n: 'React', r: 3, use: ['drone', 'lockin'] },
      { n: 'Next.js', r: 3, use: ['lockin'] },
      { n: 'FastAPI', r: 3, use: ['drone'] },
      { n: 'Node.js', r: 3, use: ['coddle'] },
      { n: 'PostgreSQL / Supabase', r: 3, use: ['coddle', 'lockin'] },
    ] },
    { n: 'Testing & CI', k: [
      { n: 'GitHub Actions', r: 3, use: ['drone', 'coddle'] },
      { n: 'pytest', r: 3, use: ['drone'] },
      { n: 'Jest', r: 3, use: ['coddle'] },
      { n: 'Hardware-in-the-loop', r: 2, use: ['drone'] },
    ] },
    { n: 'G-code', r: 3, use: ['capstone'] },
  ] },
  { n: 'Electrical', b: 'elec', side: 'right', k: [
    { n: 'Hardware', k: [
      { n: 'Soldering & wiring', r: 2, use: ['drone'] },
      { n: 'Serial-bus servos', r: 3, use: ['rig'] },
      { n: 'Raspberry Pi', r: 2, use: ['drone'] },
    ] },
    { n: 'Motors', k: [
      { n: 'Motor sizing', r: 2, use: ['shutters'] },
      { n: 'Control electronics', r: 2, use: ['shutters'] },
    ] },
    { n: 'RF remote', r: 2, use: ['shutters'] },
    { n: 'UART / MSP', r: 3, use: ['drone'] },
  ] },
  { n: 'Mechanical', b: 'mech', side: 'left', k: [
    { n: 'CAD', k: [
      { n: 'SolidWorks', r: 3, use: ['capstone', 'shutters'] },
      { n: 'Siemens NX', r: 2 },
      { n: 'Fusion 360', r: 2 },
      { n: 'Onshape', r: 2 },
    ] },
    { n: 'Fabrication', k: [
      { n: '3D printing', r: 4, use: ['rig', 'capstone'] },
      { n: 'Machining', r: 3, use: ['capstone'] },
      { n: 'Waterjet cutting', r: 2, use: ['capstone'] },
    ] },
    { n: 'Design', k: [
      { n: 'Mechanism design', r: 3, use: ['capstone', 'shutters'] },
      { n: 'Prototyping', r: 4, use: ['shutters', 'capstone', 'rig'] },
      { n: 'FEA (Abaqus)', r: 1 },
    ] },
    { n: 'Robot build', use: ['rig'], k: [
      { n: 'SO-101 assembly', r: 3, use: ['rig'] },
      { n: 'Calibration', r: 3, use: ['rig'] },
      { n: 'Camera bracket', r: 3, use: ['rig'] },
    ] },
  ] },
  { n: 'Product', b: 'prod', side: 'left', k: [
    { n: 'Founding', k: [
      { n: 'Coddle co-founder', r: 3, use: ['coddle'] },
      { n: 'Closed beta', r: 3, use: ['coddle'] },
      { n: 'Analytics (PostHog)', r: 3, use: ['coddle'] },
    ] },
    { n: 'UI/UX design', r: 3, use: ['coddle', 'lockin'] },
    { n: 'Leading projects', r: 4, use: ['rig', 'capstone', 'shutters'] },
    { n: 'Requirements & docs', r: 3, use: ['capstone'] },
  ] },
  { n: 'Other', b: 'crea', side: 'left', k: [
    { n: 'Film', use: ['creative'], k: [
      { n: 'Video editing', r: 3, use: ['creative'] },
      { n: 'Muay Thai club edits', use: ['creative'] },
    ] },
    { n: 'Music', use: ['creative'], k: [
      { n: 'Guitar', use: ['creative'] },
    ] },
    { n: 'Cooking', use: ['cooking'] },
    { n: 'Sport', use: ['sport'], k: [
      { n: 'Muay Thai', use: ['sport'] },
      { n: 'Snowboarding', use: ['sport'] },
      { n: 'Volleyball', use: ['sport'] },
      { n: 'Tennis', use: ['sport'] },
    ] },
    { n: 'Spoken languages', k: [
      { n: 'English' },
      { n: 'Dutch' },
      { n: 'Mandarin (conversational)' },
    ] },
  ] },
];
