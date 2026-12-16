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
      { n: 'Teleoperation', r: 3, use: ['rig'] },
      { n: 'Dataset curation', r: 3, use: ['rig'] },
      { n: 'Active vision', r: 3, use: ['rig'] },
    ] },
    { n: 'Simulation', k: [
      { n: 'MuJoCo', r: 3, use: ['rig'] },
      { n: 'AV-ALOHA', r: 3, use: ['rig'] },
      { n: 'Reachability studies', r: 3, use: ['rig'] },
    ] },
    { n: 'Perception', k: [
      { n: 'YOLOv8 detection', r: 3, use: ['drone'] },
      { n: 'OpenCV tracking', r: 3, use: ['drone'] },
      { n: 'Camera streaming', r: 3, use: ['drone'] },
      { n: 'Camera models', r: 2, use: ['rig'] },
      { n: 'Stereo depth', r: 2 },
    ] },
    { n: 'Control & kinematics', k: [
      { n: 'Real-time loops (50 Hz)', r: 3, use: ['drone'] },
      { n: 'State machines', r: 3, use: ['drone'] },
      { n: 'Inverse kinematics', r: 2, use: ['rig'] },
      { n: 'PID control', r: 2, use: ['drone'] },
      { n: 'Visual servoing', r: 2, use: ['drone'] },
      { n: 'Kalman filter (EKF)', r: 2 },
    ] },
    { n: 'AI & LLM engineering', k: [
      { n: 'Claude API (tools, vision)', r: 3, use: ['coddle', 'lockin'] },
      { n: 'Agentic coding', r: 4, use: ['rig', 'coddle', 'lockin'] },
      { n: 'Research agents', r: 3, use: ['lockin'] },
      { n: 'Prompt versioning', r: 3, use: ['coddle'] },
      { n: 'Cost & latency telemetry', r: 3, use: ['coddle'] },
    ] },
    { n: 'Experiment design', use: ['rig'], k: [
      { n: 'Pre-registration', r: 3, use: ['rig'] },
      { n: 'Paired testing', r: 3, use: ['rig'] },
      { n: 'Bootstrap intervals', r: 3, use: ['rig'] },
      { n: 'Power analysis', r: 2, use: ['rig'] },
      { n: 'Reproducible runs', r: 3, use: ['rig'] },
    ] },
  ] },
  { n: 'Software', b: 'soft', side: 'right', k: [
    { n: 'Languages', k: [
      { n: 'Python', r: 4, use: ['rig', 'drone', 'capstone'] },
      { n: 'C++17', r: 3, use: ['drone'] },
      { n: 'TypeScript', r: 3, use: ['drone', 'coddle', 'lockin'] },
      { n: 'JavaScript', r: 3, use: ['coddle'] },
      { n: 'SQL', r: 3, use: ['coddle'] },
      { n: 'C', r: 2 },
      { n: 'MATLAB', r: 2 },
      { n: 'R', r: 2 },
      { n: 'C#', r: 1 },
    ] },
    { n: 'Backend', k: [
      { n: 'Node.js / Express', r: 3, use: ['coddle'] },
      { n: 'FastAPI', r: 3, use: ['drone'] },
      { n: 'REST API design', r: 3, use: ['coddle'] },
      { n: 'PostgreSQL', r: 3, use: ['coddle', 'lockin'] },
      { n: 'Supabase', r: 3, use: ['lockin'] },
      { n: 'WebSockets & SSE', r: 3, use: ['drone', 'coddle'] },
      { n: 'API security', r: 3, use: ['coddle'] },
    ] },
    { n: 'Frontend & mobile', k: [
      { n: 'React', r: 3, use: ['drone', 'lockin'] },
      { n: 'React Native / Expo', r: 3, use: ['coddle'] },
      { n: 'Next.js', r: 3, use: ['lockin'] },
      { n: 'Tailwind CSS', r: 3, use: ['lockin'] },
      { n: 'HTML / CSS', r: 3, use: ['lockin'] },
    ] },
    { n: 'Testing & CI', k: [
      { n: 'Git & GitHub', r: 4, use: ['rig', 'drone', 'coddle', 'lockin'] },
      { n: 'GitHub Actions', r: 3, use: ['drone', 'coddle'] },
      { n: 'pytest', r: 3, use: ['drone'] },
      { n: 'Jest', r: 3, use: ['coddle'] },
      { n: 'CMake / CTest', r: 3, use: ['drone'] },
      { n: 'Hardware-in-the-loop', r: 2, use: ['drone'] },
    ] },
    { n: 'Systems', k: [
      { n: 'Linux', r: 2, use: ['drone'] },
      { n: 'TCP/UDP sockets', r: 3, use: ['drone'] },
      { n: 'Threads & mutexes', r: 3, use: ['drone'] },
      { n: 'Docker', r: 1 },
    ] },
    { n: 'Data & analytics', k: [
      { n: 'Data analysis', r: 3, use: ['rig', 'coddle'] },
      { n: 'Statistics', r: 3, use: ['rig'] },
      { n: 'Jupyter', r: 3, use: ['coddle'] },
      { n: 'PostHog', r: 3, use: ['coddle'] },
      { n: 'Medical imaging (DICOM)', r: 3, use: ['capstone'] },
    ] },
  ] },
  { n: 'Electrical', b: 'elec', side: 'right', k: [
    { n: 'Embedded', k: [
      { n: 'Raspberry Pi', r: 3, use: ['drone'] },
      { n: 'Betaflight / MSP', r: 3, use: ['drone'] },
      { n: 'UART serial', r: 3, use: ['drone'] },
      { n: 'Arduino', r: 2 },
      { n: 'FPGA (VHDL)', r: 1 },
      { n: 'Assembly', r: 1 },
    ] },
    { n: 'Hardware', k: [
      { n: 'Serial-bus servos', r: 3, use: ['rig'] },
      { n: 'Servo bring-up', r: 3, use: ['rig'] },
      { n: 'Soldering & wiring', r: 2, use: ['drone'] },
      { n: 'Power supply sizing', r: 2, use: ['rig'] },
    ] },
    { n: 'Motors', k: [
      { n: 'Motor sizing', r: 2, use: ['shutters'] },
      { n: 'Control electronics', r: 2, use: ['shutters'] },
      { n: 'BLDC motors & ESCs', r: 2, use: ['drone'] },
      { n: 'RF remote', r: 2, use: ['shutters'] },
    ] },
  ] },
  { n: 'Mechanical', b: 'mech', side: 'left', k: [
    { n: 'CAD', k: [
      { n: 'SolidWorks', r: 3, use: ['capstone', 'shutters'] },
      { n: 'Engineering drawings', r: 3, use: ['capstone'] },
      { n: 'Siemens NX', r: 2 },
      { n: 'Fusion 360', r: 2 },
      { n: 'Onshape', r: 2 },
    ] },
    { n: 'Fabrication', k: [
      { n: '3D printing', r: 4, use: ['rig', 'capstone', 'drone'] },
      { n: 'TPU printing', r: 3, use: ['rig'] },
      { n: 'Paste-extrusion printing', r: 3, use: ['capstone'] },
      { n: 'Slicing (Bambu, Cura)', r: 3, use: ['rig', 'capstone'] },
      { n: 'G-code', r: 3, use: ['capstone'] },
      { n: 'Machining (mill, lathe)', r: 3, use: ['capstone'] },
      { n: 'Waterjet cutting', r: 2, use: ['capstone'] },
    ] },
    { n: 'Design', k: [
      { n: 'Mechanism design', r: 3, use: ['capstone', 'shutters'] },
      { n: 'Prototyping', r: 4, use: ['shutters', 'capstone', 'rig', 'drone'] },
      { n: 'Design for manufacture', r: 3, use: ['capstone'] },
      { n: 'Seal & material selection', r: 2, use: ['capstone'] },
      { n: 'FEA (Abaqus)', r: 1 },
    ] },
    { n: 'Robot build', use: ['rig'], k: [
      { n: 'SO-101 assembly', r: 3, use: ['rig'] },
      { n: 'Servo calibration', r: 3, use: ['rig'] },
      { n: 'Compliant grippers', r: 3, use: ['rig'] },
    ] },
    { n: 'Testing', k: [
      { n: 'Bench testing', r: 3, use: ['drone'] },
      { n: 'Material qualification', r: 3, use: ['capstone'] },
      { n: 'Root-cause debugging', r: 3, use: ['capstone', 'rig'] },
    ] },
  ] },
  { n: 'Product', b: 'prod', side: 'left', k: [
    { n: 'Founding', k: [
      { n: 'Coddle co-founder', r: 3, use: ['coddle'] },
      { n: 'Customer discovery', r: 3, use: ['coddle'] },
      { n: 'Closed beta', r: 3, use: ['coddle'] },
      { n: 'Product analytics', r: 3, use: ['coddle'] },
    ] },
    { n: 'UI/UX design', k: [
      { n: 'App & web design', r: 3, use: ['coddle', 'lockin'] },
      { n: 'Design systems', r: 3, use: ['lockin'] },
      { n: 'Figma', r: 2, use: ['coddle'] },
    ] },
    { n: 'Leading projects', k: [
      { n: 'Project leadership', r: 4, use: ['rig', 'capstone', 'shutters'] },
      { n: 'Sprint planning', r: 3, use: ['coddle'] },
      { n: 'Budgets & BOMs', r: 3, use: ['capstone', 'rig'] },
      { n: 'Suppliers & procurement', r: 3, use: ['capstone', 'shutters'] },
      { n: 'Client management', r: 3, use: ['capstone'] },
    ] },
    { n: 'Engineering process', k: [
      { n: 'Requirements', r: 3, use: ['capstone'] },
      { n: 'Trade studies', r: 3, use: ['capstone'] },
      { n: 'Risk assessment', r: 3, use: ['capstone'] },
      { n: 'Technical writing', r: 4, use: ['capstone', 'rig'] },
      { n: 'Operating procedures', r: 3, use: ['capstone'] },
    ] },
  ] },
  { n: 'Other', b: 'crea', side: 'left', k: [
    { n: 'Film', use: ['creative'], k: [
      { n: 'Video editing', r: 3, use: ['creative'] },
      { n: 'Premiere Pro', use: ['creative'] },
      { n: 'After Effects', use: ['creative'] },
      { n: 'Muay Thai club edits', use: ['creative'] },
    ] },
    { n: 'Digital art', use: ['creative'], k: [
      { n: 'Procreate', use: ['creative'] },
      { n: 'Photoshop', use: ['creative'] },
    ] },
    { n: 'Music', use: ['creative'], k: [
      { n: 'Guitar', use: ['creative'] },
    ] },
    { n: 'Cooking', use: ['cooking'] },
    { n: 'Sport', use: ['sport'], k: [
      { n: 'Muay Thai', use: ['sport'] },
      { n: 'Snowboarding', use: ['sport'] },
      { n: 'Football (soccer)', use: ['sport'] },
      { n: 'Tennis', use: ['sport'] },
    ] },
    { n: 'Spoken languages', k: [
      { n: 'English' },
      { n: 'Dutch' },
      { n: 'Mandarin (conversational)' },
    ] },
  ] },
];
