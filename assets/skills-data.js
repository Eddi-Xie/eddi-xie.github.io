// The skills web. Each skill: { n: name, r: level 1-5, use: [where it was used], k: [sub-skills] }.
// Leave r out for "unrated". Levels are named in LEVELS below.
// "note" is one line per project on what I did with the skill there (optional).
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
  { name: 'Applied', what: 'Used in one project, with help' },
  { name: 'Working', what: 'Built with it on my own' },
  { name: 'Strong', what: 'Several projects; I can teach it' },
  { name: 'Expert', what: 'The person others come to' },
];

// The projects offered as filters above the web, in this order.
window.FILTER_PROJECTS = ['rig', 'drone', 'capstone', 'coddle', 'shutters', 'lockin'];

window.SKILLS = [
  { n: 'Robotics & ML', b: 'robo', side: 'right', k: [
    { n: 'Robot learning', k: [
      { n: 'Imitation learning (ACT)', r: 3, use: ['rig'], note: { rig: "Trained and tested 53 simulation and 10 real-robot ACT policies on a laptop." } },
      { n: 'LeRobot', r: 3, use: ['rig'], note: { rig: "Calibrated both arms and brought up leader-follower teleoperation in LeRobot." } },
      { n: 'PyTorch', r: 3, use: ['rig'], note: { rig: "Cut ACT training from 35 to 88 hours down to about 8 hours per policy on a laptop GPU." } },
      { n: 'Policy ensembles', r: 3, use: ['rig'], note: { rig: "Camera controllers driven by how much the ensemble's policies disagree." } },
      { n: 'Teleoperation', r: 3, use: ['rig'], note: { rig: "Teleoperated 277 task demonstrations and ran 566 trials by hand." } },
      { n: 'Dataset curation', r: 3, use: ['rig'], note: { rig: "Built training sets by re-rendering demonstrations from new camera views." } },
      { n: 'Active vision', r: 3, use: ['rig'], note: { rig: "Gripper tracking finished 12 to 24 points more often than a well-placed fixed camera in simulation." } },
    ] },
    { n: 'Simulation', k: [
      { n: 'MuJoCo', r: 3, use: ['rig'], note: { rig: "Ran the study in simulation before moving to the real two-arm rig." } },
      { n: 'AV-ALOHA', r: 3, use: ['rig'], note: { rig: "The simulated two-arm setup, run in MuJoCo, that the study used." } },
      { n: 'Reachability studies', r: 3, use: ['rig'], note: { rig: "A MuJoCo study of 2,880 viewpoints showed a 5-joint SO-101 can serve as the camera arm." } },
    ] },
    { n: 'Perception', k: [
      { n: 'YOLOv8 detection', r: 3, use: ['drone'], note: { drone: "YOLOv8n detection feeding the tracking pipeline." } },
      { n: 'OpenCV tracking', r: 3, use: ['drone'], note: { drone: "KCF and CSRT trackers in the vision pipeline." } },
      { n: 'Camera streaming', r: 3, use: ['drone'], note: { drone: "The drone's live camera feed." } },
      { n: 'Stereo depth', r: 2 },
    ] },
    { n: 'Control & kinematics', k: [
      { n: 'Real-time loops (50 Hz)', r: 3, use: ['drone'], note: { drone: "A 50 Hz flight-control loop in C++." } },
      { n: 'State machines', r: 3, use: ['drone'], note: { drone: "Flight state machine with a kill latch and a watchdog." } },
      { n: 'Inverse kinematics', r: 2, use: ['rig'], note: { rig: "Used for the arms in the active vision study." } },
      { n: 'PID control', r: 2 },   // from coursework; the drone's follow law is proportional only
      { n: 'Visual servoing', r: 2, use: ['drone'], note: { drone: "A proportional law turning bounding-box error into yaw, forward and altitude commands." } },
      { n: 'Kalman filter (EKF)', r: 2 },
    ] },
    { n: 'AI & LLM engineering', k: [
      { n: 'Claude API (tools, vision)', r: 3, use: ['coddle', 'lockin'], note: { lockin: "An AI coach that reads data through eight tools before answering.", coddle: "Recipe endpoint in production with a strict three-recipe contract." } },
      { n: 'Agentic coding', r: 4, use: ['rig', 'coddle', 'lockin'], note: { lockin: "A spec-driven Claude Code workflow: ten phases in about eight weeks (217 commits).", coddle: "A four-subagent Claude Code pipeline screened 182 name candidates for the rebrand.", rig: "Built the study's code with Claude Code." } },
      { n: 'Research agents', r: 3, use: ['lockin'], note: { lockin: "Web-search agents for companies, labs, startups and stocks that return scored, structured profiles." } },
      { n: 'Prompt versioning', r: 3, use: ['coddle'], note: { coddle: "Prompts are versioned in the database." } },
      { n: 'Cost & latency telemetry', r: 3, use: ['coddle'], note: { coddle: "Per-request token, latency and cost tracking ($0.018 per generation)." } },
    ] },
    { n: 'Experiment design', use: ['rig'], k: [
      { n: 'Pre-registration', r: 3, use: ['rig'], note: { rig: "Three of the experiments were pre-registered." } },
      { n: 'Paired testing', r: 3, use: ['rig'], note: { rig: "Exact McNemar tests on paired starts, fixed before training any policy." } },
      { n: 'Bootstrap intervals', r: 3, use: ['rig'], note: { rig: "Bootstrap confidence intervals in the pre-registered protocol." } },
      { n: 'Power analysis', r: 2, use: ['rig'], note: { rig: "Frozen evaluation scenes cut the smallest detectable effect from 6.6 to 4.2 points." } },
      { n: 'Reproducible runs', r: 3, use: ['rig'], note: { rig: "Pinned library versions, hash-pinned scene sets and bit-identical reruns." } },
    ] },
  ] },
  { n: 'Software', b: 'soft', side: 'right', k: [
    { n: 'Languages', k: [
      { n: 'Python', r: 4, use: ['rig', 'drone', 'capstone'], note: { rig: "The scripts for the active vision study.", drone: "The YOLOv8 vision code and the gateway to the front end.", capstone: "Adapted the Python pipeline that turns PET scans into printable geometry and rewrites G-code." } },
      { n: 'C++17', r: 3, use: ['drone'], note: { drone: "Wrote the flight-control subsystem (3,493 of 3,496 lines), then rebuilt the stack in C++17." } },
      { n: 'TypeScript', r: 3, use: ['drone', 'coddle', 'lockin'], note: { coddle: "Used to build the Coddle app.", drone: "The React and TypeScript ground station (3,420 lines).", lockin: "Next.js 14 with strict TypeScript." } },
      { n: 'JavaScript', r: 2, use: ['coddle'], note: { coddle: "Used to build the Coddle app." } },
      { n: 'SQL', r: 3, use: ['coddle'], note: { coddle: "19 of 23 migrations, full-text search and an event-sourced log." } },
      { n: 'C', r: 3 },
      { n: 'MATLAB', r: 2 },
      { n: 'R', r: 2 },
      { n: 'C#', r: 2 },
    ] },
    { n: 'Backend', k: [
      { n: 'Node.js / Express', r: 3, use: ['coddle'], note: { coddle: "A 38-endpoint API with token auth and rate limits." } },
      { n: 'FastAPI', r: 3, use: ['drone'], note: { drone: "One of four processes in the solo rebuild, on a versioned JSON contract." } },
      { n: 'REST API design', r: 3, use: ['coddle'], note: { coddle: "38 endpoints behind token auth and rate limits." } },
      { n: 'PostgreSQL', r: 3, use: ['coddle', 'lockin'], note: { lockin: "Row-level security on every table with a one-line owner policy.", coddle: "Designed the schema: 19 of 23 migrations, GIN full-text search, event-sourced log." } },
      { n: 'Supabase', r: 2, use: ['lockin'], note: { lockin: "Auth and database in one, with row-level security on every table." } },
      { n: 'WebSockets & SSE', r: 2, use: ['drone', 'coddle'], note: { coddle: "Streams recipes from the Claude API over server-sent events.", drone: "Links the four processes, alongside UDP and TCP." } },
      { n: 'API security', r: 2, use: ['coddle'], note: { coddle: "Token auth and rate limits on the API." } },
    ] },
    { n: 'Frontend & mobile', k: [
      { n: 'React', r: 3, use: ['drone', 'lockin'], note: { lockin: "Used to build the Lock-In web app.", drone: "One of the four processes in the solo rebuild." } },
      { n: 'React Native / Expo', r: 3, use: ['coddle'], note: { coddle: "Cooking mode with wall-clock multi-timers and kill-safe session restore." } },
      { n: 'Next.js', r: 3, use: ['lockin'], note: { lockin: "Next.js 14 App Router, hosted on Vercel." } },
      { n: 'Tailwind CSS', r: 3, use: ['lockin'], note: { lockin: "Tailwind 3 with shadcn/ui." } },
      { n: 'HTML / CSS', r: 2, use: ['lockin'], note: { lockin: "Used to build the Lock-In web app." } },
    ] },
    { n: 'Testing & CI', k: [
      { n: 'Git & GitHub', r: 4, use: ['rig', 'drone', 'coddle', 'lockin'], note: { rig: "Version control for the study's code.", lockin: "217 commits across ten phases.", coddle: "543 of the app's 972 commits.", drone: "Set the Git workflow for a three-person, three-language team." } },
      { n: 'GitHub Actions', r: 3, use: ['drone', 'coddle'], note: { coddle: "Runs migrations and an integration suite against a live Postgres 16 container on every push.", drone: "About 370 CI tests and a 16-item pre-flight gate." } },
      { n: 'pytest', r: 3, use: ['drone'], note: { drone: "191 test functions; 23 launch the real flight-control program in CI." } },
      { n: 'Jest', r: 3, use: ['coddle'], note: { coddle: "Wrote about three quarters of the app's 2,016 tests." } },
      { n: 'CMake / CTest', r: 3, use: ['drone'], note: { drone: "Nine C++ test programs, built and run in CI on every push." } },
      { n: 'Hardware-in-the-loop', r: 2, use: ['drone'], note: { drone: "The first bench run caught minimum throttle arriving as half throttle." } },
    ] },
    { n: 'Systems', k: [
      { n: 'TCP/UDP sockets', r: 3, use: ['drone'], note: { drone: "A versioned JSON contract over UDP, TCP and WebSockets." } },
      { n: 'Threads & mutexes', r: 3, use: ['drone'], note: { drone: "A TCP command server on its own thread, handing commands to the control loop under a mutex." } },
      { n: 'Docker', r: 2 },
    ] },
    { n: 'Data & analytics', k: [
      { n: 'Data analysis', r: 3, use: ['rig', 'coddle'], note: { rig: "Analysed the experiment results to compare conditions and draw conclusions.", coddle: "Analysed discovery survey responses in a 744-line Python notebook." } },
      { n: 'Statistics', r: 3, use: ['rig'], note: { rig: "A pilot over 197 paired starts showed freezing the camera drops success from 20.3% to 0%." } },
      { n: 'Jupyter', r: 3, use: ['coddle'], note: { coddle: "The survey analysis notebook, rendered to a full report." } },
      { n: 'PostHog', r: 3, use: ['coddle'], note: { coddle: "A 38-event taxonomy, 6 server events and a 14-insight dashboard set up as code." } },
      { n: 'Medical imaging (DICOM)', r: 3, use: ['capstone'], note: { capstone: "Adapted a DICOM-to-STL pipeline for UV curing." } },
      { n: 'Data visualization', r: 3 },
    ] },
  ] },
  { n: 'Electrical', b: 'elec', side: 'right', k: [
    { n: 'Embedded', k: [
      { n: 'Raspberry Pi', r: 3, use: ['drone'], note: { drone: "The target computer for the rebuilt four-process stack." } },
      { n: 'Betaflight / MSP', r: 3, use: ['drone'], note: { drone: "Implemented MSPv1 from scratch, validated on a real board with 14 byte-exact tests." } },
      { n: 'UART serial', r: 3, use: ['drone'], note: { drone: "termios serial with partial-frame parsing and link-health monitoring." } },
      { n: 'Arduino', r: 2 },
      { n: 'FPGA (VHDL)', r: 1 },
      { n: 'Assembly', r: 1 },
    ] },
    { n: 'Hardware', k: [
      { n: 'Serial-bus servos', r: 3, use: ['rig'], note: { rig: "Feetech STS3215 servos on the arms." } },
      { n: 'Servo bring-up', r: 3, use: ['rig'], note: { rig: "Confirmed servo gearing and driver-board support before ordering a third arm as parts." } },
      { n: 'Soldering & wiring', r: 2, use: ['drone'], note: { drone: "Soldered the motor-to-ESC and UART links." } },
    ] },
    { n: 'Motors', k: [
      { n: 'Motor sizing', r: 2, use: ['shutters'], note: { shutters: "Sized the drive so the unit fits inside the existing frame." } },
      { n: 'Control electronics', r: 2, use: ['shutters'], note: { shutters: "Built into the proof-of-concept motorized shutter." } },
      { n: 'BLDC motors & ESCs', r: 2, use: ['drone'], note: { drone: "Soldered the motors onto the ESCs." } },
      { n: 'RF remote', r: 2, use: ['shutters'], note: { shutters: "Built into the proof-of-concept motorized shutter." } },
    ] },
  ] },
  { n: 'Mechanical', b: 'mech', side: 'left', k: [
    { n: 'CAD', k: [
      { n: 'SolidWorks', r: 3, use: ['capstone', 'shutters'], note: { shutters: "CAD for the proof-of-concept drive unit.", capstone: "Designed the dual-feed Y-nozzle." } },
      { n: 'Engineering drawings', r: 3, use: ['capstone'], note: { capstone: "Drew the Y-nozzle and the modified paste cap retainer." } },
      { n: 'Siemens NX', r: 3 },
      { n: 'Fusion 360', r: 2 },
      { n: 'Onshape', r: 2 },
    ] },
    { n: 'Fabrication', k: [
      { n: '3D printing', r: 4, use: ['rig', 'capstone', 'drone'], note: { drone: "Printed prototype frames for the drone.", rig: "Printed a custom camera bracket for the rig.", capstone: "Prototyped the Y-nozzle in print before machining it." } },
      { n: 'Paste-extrusion printing', r: 3, use: ['capstone'], note: { capstone: "Converted a paste-extrusion printer to UV-curable resin." } },
      { n: 'Slicing (Bambu, Cura)', r: 3, use: ['capstone'], note: { capstone: "Rebuilt the Cura start and end G-code." } },
      { n: 'G-code', r: 3, use: ['capstone'], note: { capstone: "Cut lamp passes per layer from 90 to 12 and fixed a bug that allowed prints with no UV curing." } },
      { n: 'Machining (mill, lathe)', r: 3, use: ['capstone'], note: { capstone: "Machined the Y-nozzle over about 30 shop hours." } },
      { n: 'Waterjet cutting', r: 2, use: ['capstone'], note: { capstone: "Cut the blanks for the Y-nozzle before machining." } },
    ] },
    { n: 'Design', k: [
      { n: 'Mechanism design', r: 3, use: ['capstone', 'shutters'], note: { capstone: "A helical mixer nozzle, dropped when it proved impossible to machine at that scale.", shutters: "A drive unit that fits inside the existing shutter frame." } },
      { n: 'Prototyping', r: 4, use: ['shutters', 'capstone', 'rig', 'drone'], note: { drone: "Printed prototype frames for the drone.", capstone: "25 hours of hands-on extrusion testing in one ten-day stretch.", rig: "Printed and assembled two SO-101 arms within 8 days of delivery.", shutters: "The prototype passed functional testing and became the basis for production development." } },
      { n: 'Design for manufacture', r: 3, use: ['capstone'], note: { capstone: "Shipped the plain Y-body after the helix version could not hold tolerance." } },
      { n: 'Seal & material selection', r: 2, use: ['capstone'], note: { capstone: "Replaced resin-swollen Buna-N seals with resin-resistant FKM." } },
      { n: 'FEA (Abaqus)', r: 1 },
    ] },
    { n: 'Robot build', use: ['rig'], k: [
      { n: 'SO-101 assembly', r: 3, use: ['rig'], note: { rig: "Built and calibrated a two-arm SO-101 rig." } },
      { n: 'Servo calibration', r: 3, use: ['rig'], note: { rig: "Calibrated both arms a week ahead of the first milestone." } },
    ] },
    { n: 'Testing', k: [
      { n: 'Bench testing', r: 3, use: ['drone'], note: { drone: "Bench-tested with motors detached, with an MSP sweep checked against Betaflight." } },
      { n: 'Material qualification', r: 3, use: ['capstone'], note: { capstone: "About 90 hours of printer and material testing." } },
      { n: 'Root-cause debugging', r: 3, use: ['capstone', 'rig'], note: { rig: "Tracking down bugs in the rig and its code.", capstone: "Diagnosed stripped threads and low stiffness in the printed nozzle." } },
    ] },
  ] },
  { n: 'Product', b: 'prod', side: 'left', k: [
    { n: 'Founding', k: [
      { n: 'Customer discovery', r: 3, use: ['coddle'], note: { coddle: "Ran a survey before building, 12 days before the first feature commit." } },
      { n: 'Closed beta', r: 3, use: ['coddle'], note: { coddle: "Shipped to a TestFlight beta." } },
      { n: 'Product analytics', r: 3, use: ['coddle'], note: { coddle: "Traced a tester's churn to a validation cap that failed 16 recipe requests in a row." } },
    ] },
    { n: 'UI/UX design', k: [
      { n: 'App & web design', r: 3, use: ['coddle', 'lockin'], note: { lockin: "Designed the Lock-In dashboard.", coddle: "Designed the Cook tab and the app's design system." } },
      { n: 'Design systems', r: 3, use: ['lockin'], note: { lockin: "The shared colours, type and components behind Lock-In." } },
      { n: 'Figma', r: 2, use: ['coddle'], note: { coddle: "Prototyped the Coddle app design." } },
    ] },
    { n: 'Leading projects', k: [
      { n: 'Project leadership', r: 4, use: ['rig', 'capstone', 'shutters'], note: { capstone: "Technical Manager on a five-person team.", shutters: "Ran the R&D solo from concept through tuning.", rig: "Led the study independently." } },
      { n: 'Sprint planning', r: 3, use: ['coddle'], note: { coddle: "Planned Coddle's work in sprints." } },
      { n: 'Budgets & BOMs', r: 3, use: ['capstone', 'rig'], note: { rig: "Capped hardware at C$2,300 and held the first build stage to C$2,264.", capstone: "Wrote the budget, 23% under at delivery." } },
      { n: 'Suppliers & procurement', r: 2, use: ['capstone', 'shutters'], note: { capstone: "A four-supplier nozzle comparison on price, sizes and lead time.", shutters: "Worked with suppliers in Mandarin and advised on a CNC machinery purchase." } },
      { n: 'Client management', r: 2, use: ['capstone'], note: { capstone: "Kept the client's expectations and the team's progress in step." } },
    ] },
    { n: 'Engineering process', k: [
      { n: 'Requirements', r: 3, use: ['capstone'], note: { capstone: "Co-owned 19 measurable requirements and AHP scoring." } },
      { n: 'Risk assessment', r: 3, use: ['capstone'], note: { capstone: "Wrote the risk register." } },
      { n: 'Technical writing', r: 4, use: ['capstone', 'rig'], note: { rig: "Wrote the study's report.", capstone: "Wrote the 60+ page final report." } },
      { n: 'Operating procedures', r: 3, use: ['capstone'], note: { capstone: "Wrote the operating procedure." } },
    ] },
  ] },
  { n: 'Other', b: 'crea', side: 'left', k: [
    { n: 'Film', use: ['creative'], k: [
      { n: 'Video editing', r: 3, use: ['creative'] },
      { n: 'Premiere Pro', r: 3, use: ['creative'] },
      { n: 'After Effects', r: 2, use: ['creative'] },
    ] },
    { n: 'Digital art', use: ['creative'], k: [
      { n: 'Procreate', r: 3, use: ['creative'] },
      { n: 'Photoshop', r: 2, use: ['creative'] },
    ] },
    { n: 'Music', use: ['creative'], k: [
      { n: 'Guitar', use: ['creative'] },
      { n: 'Piano', use: ['creative'] },
      { n: 'Drums', use: ['creative'] },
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
