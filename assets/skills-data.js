// The skills web. Each skill: { n: name, use: [where it was used], k: [sub-skills] }.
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

window.SKILLS = [
  { n: 'Robotics & ML', b: 'robo', side: 'right', k: [
    { n: 'Robot learning', k: [
      { n: 'Imitation learning (ACT)', use: ['rig'] },
      { n: 'LeRobot', use: ['rig'] },
      { n: 'PyTorch', use: ['rig'] },
      { n: 'Policy ensembles', use: ['rig'] },
      { n: 'Teleoperated demos', use: ['rig'] },
    ] },
    { n: 'Simulation', k: [
      { n: 'MuJoCo', use: ['rig'] },
      { n: 'AV-ALOHA', use: ['rig'] },
    ] },
    { n: 'Perception', k: [
      { n: 'YOLOv8 detection', use: ['drone'] },
      { n: 'OpenCV tracking', use: ['drone'] },
      { n: 'Camera models', use: ['rig'] },
      { n: 'Stereo depth (course)' },
    ] },
    { n: 'Control & kinematics', k: [
      { n: 'Forward kinematics', use: ['rig'] },
      { n: 'State machines', use: ['drone'] },
      { n: '50 Hz control loops', use: ['drone'] },
      { n: 'EKF (course)' },
    ] },
    { n: 'AI agents', k: [
      { n: 'LLM tool calling', use: ['lockin'] },
      { n: 'Research agents', use: ['lockin'] },
    ] },
    { n: 'Experiment design', use: ['rig'], k: [
      { n: 'Paired testing', use: ['rig'] },
      { n: 'Bootstrap intervals', use: ['rig'] },
    ] },
  ] },
  { n: 'Software', b: 'soft', side: 'right', k: [
    { n: 'Languages', k: [
      { n: 'C++17', use: ['drone'] },
      { n: 'Python', use: ['rig', 'drone', 'capstone'] },
      { n: 'TypeScript', use: ['drone', 'coddle', 'lockin'] },
      { n: 'SQL', use: ['coddle'] },
      { n: 'C' },
      { n: 'MATLAB' },
    ] },
    { n: 'Web & backend', k: [
      { n: 'React', use: ['drone', 'lockin'] },
      { n: 'Next.js', use: ['lockin'] },
      { n: 'FastAPI', use: ['drone'] },
      { n: 'Node.js', use: ['coddle'] },
      { n: 'PostgreSQL / Supabase', use: ['coddle', 'lockin'] },
    ] },
    { n: 'Testing & CI', k: [
      { n: 'GitHub Actions', use: ['drone', 'coddle'] },
      { n: 'pytest', use: ['drone'] },
      { n: 'Jest', use: ['coddle'] },
      { n: 'Hardware-in-the-loop', use: ['drone'] },
    ] },
    { n: 'G-code', use: ['capstone'] },
  ] },
  { n: 'Electrical', b: 'elec', side: 'right', k: [
    { n: 'Hardware', k: [
      { n: 'Soldering & wiring', use: ['drone'] },
      { n: 'Serial-bus servos', use: ['rig'] },
      { n: 'Raspberry Pi', use: ['drone'] },
    ] },
    { n: 'Motors', k: [
      { n: 'Motor sizing', use: ['shutters'] },
      { n: 'Control electronics', use: ['shutters'] },
    ] },
    { n: 'RF remote', use: ['shutters'] },
    { n: 'UART / MSP', use: ['drone'] },
  ] },
  { n: 'Mechanical', b: 'mech', side: 'left', k: [
    { n: 'CAD', k: [
      { n: 'SolidWorks', use: ['capstone', 'shutters'] },
      { n: 'Siemens NX' },
      { n: 'Fusion 360' },
      { n: 'Onshape' },
    ] },
    { n: 'Fabrication', k: [
      { n: '3D printing', use: ['rig', 'capstone'] },
      { n: 'Machining', use: ['capstone'] },
      { n: 'Waterjet cutting', use: ['capstone'] },
    ] },
    { n: 'Design', k: [
      { n: 'Mechanism design', use: ['capstone', 'shutters'] },
      { n: 'Prototyping', use: ['shutters', 'capstone', 'rig'] },
      { n: 'FEA (Abaqus)' },
    ] },
    { n: 'Robot build', use: ['rig'], k: [
      { n: 'SO-101 assembly', use: ['rig'] },
      { n: 'Calibration', use: ['rig'] },
      { n: 'Camera bracket', use: ['rig'] },
    ] },
  ] },
  { n: 'Product', b: 'prod', side: 'left', k: [
    { n: 'Founding', k: [
      { n: 'Coddle co-founder', use: ['coddle'] },
      { n: 'Closed beta', use: ['coddle'] },
      { n: 'Analytics (PostHog)', use: ['coddle'] },
    ] },
    { n: 'UI/UX design', use: ['coddle', 'lockin'] },
    { n: 'Leading projects', use: ['rig', 'capstone', 'shutters'] },
    { n: 'Requirements & docs', use: ['capstone'] },
  ] },
  { n: 'Creative', b: 'crea', side: 'left', k: [
    { n: 'Film', use: ['creative'], k: [
      { n: 'Video editing', use: ['creative'] },
      { n: 'Muay Thai club edits', use: ['creative'] },
    ] },
    { n: 'Guitar', use: ['creative'] },
    { n: 'Cooking', use: ['cooking'] },
    { n: 'Sport', use: ['sport'], k: [
      { n: 'Muay Thai', use: ['sport'] },
      { n: 'Snowboarding', use: ['sport'] },
      { n: 'Volleyball', use: ['sport'] },
      { n: 'Tennis', use: ['sport'] },
    ] },
  ] },
];
