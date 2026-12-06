import React, { useState, useEffect, useRef } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cpu,
  Edit3,
  ExternalLink,
  Eye,
  FileWarning,
  Info,
  Layers,
  MapPin,
  Menu,
  Navigation,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sliders,
  Train,
  Wifi,
  WifiOff,
  X,
  Zap,
  ArrowRight,
  Check,
  Car
} from 'lucide-react';

// --- SIMULATION SEQUENCE STEPS ---
const SIMULATION_STEPS = [
  {
    id: 1,
    title: 'Train Approaches Crossing',
    detail: 'Express Train 12904 enters the outer monitoring zone (1.8 km from crossing).',
    gate: 'OPEN',
    buzzer: false,
    s1: 'NOT DETECTED',
    s2: 'NOT DETECTED',
    s3: 'NOT DETECTED',
    s4: 'NOT DETECTED',
    trainPos: 8,
    gateAngle: 0,
    trafficStopped: false
  },
  {
    id: 2,
    title: 'Sensor 1 Detects Approaching Train',
    detail: 'Sensor 1 (Approach Entry) triggers HIGH signal to ESP32 microcontroller.',
    gate: 'OPEN',
    buzzer: false,
    s1: 'DETECTED',
    s2: 'NOT DETECTED',
    s3: 'NOT DETECTED',
    s4: 'NOT DETECTED',
    trainPos: 20,
    gateAngle: 0,
    trafficStopped: false
  },
  {
    id: 3,
    title: 'Sensor 2 Confirms Train Detection',
    detail: 'Sensor 2 verifies train direction and speed; false-alarm check passed.',
    gate: 'OPEN',
    buzzer: false,
    s1: 'DETECTED',
    s2: 'DETECTED',
    s3: 'NOT DETECTED',
    s4: 'NOT DETECTED',
    trainPos: 30,
    gateAngle: 0,
    trafficStopped: true
  },
  {
    id: 4,
    title: 'ESP32 Activates Buzzer & Warning Lights',
    detail: 'Audio-visual warning beacons engage to alert road vehicles and pedestrians.',
    gate: 'CLOSING',
    buzzer: true,
    s1: 'DETECTED',
    s2: 'DETECTED',
    s3: 'NOT DETECTED',
    s4: 'NOT DETECTED',
    trainPos: 36,
    gateAngle: 25,
    trafficStopped: true
  },
  {
    id: 5,
    title: 'Railway Gate Starts Closing',
    detail: 'ESP32 drives servo/DC motor relay; barrier arms lower steadily.',
    gate: 'CLOSING',
    buzzer: true,
    s1: 'NOT DETECTED',
    s2: 'DETECTED',
    s3: 'NOT DETECTED',
    s4: 'NOT DETECTED',
    trainPos: 42,
    gateAngle: 60,
    trafficStopped: true
  },
  {
    id: 6,
    title: 'Gate Completely Closed & Locked',
    detail: 'Barrier arms reach 90° horizontal lock; AI camera arms for violation watch.',
    gate: 'CLOSED',
    buzzer: true,
    s1: 'NOT DETECTED',
    s2: 'NOT DETECTED',
    s3: 'NOT DETECTED',
    s4: 'NOT DETECTED',
    trainPos: 47,
    gateAngle: 90,
    trafficStopped: true
  },
  {
    id: 7,
    title: 'Train Passes Through Crossing',
    detail: 'Train traverses the road intersection safely while road traffic waits.',
    gate: 'CLOSED',
    buzzer: true,
    s1: 'NOT DETECTED',
    s2: 'NOT DETECTED',
    s3: 'NOT DETECTED',
    s4: 'NOT DETECTED',
    trainPos: 56,
    gateAngle: 90,
    trafficStopped: true
  },
  {
    id: 8,
    title: 'Sensor 3 Detects Train Leaving',
    detail: 'Sensor 3 (Departure Exit) detects locomotive and coaches exiting crossing.',
    gate: 'CLOSED',
    buzzer: true,
    s1: 'NOT DETECTED',
    s2: 'NOT DETECTED',
    s3: 'DETECTED',
    s4: 'NOT DETECTED',
    trainPos: 68,
    gateAngle: 90,
    trafficStopped: true
  },
  {
    id: 9,
    title: 'Sensor 4 Confirms Crossing Cleared',
    detail: 'Last coach clears Sensor 4; track occupancy verified clear by ESP32.',
    gate: 'OPENING',
    buzzer: false,
    s1: 'NOT DETECTED',
    s2: 'NOT DETECTED',
    s3: 'NOT DETECTED',
    s4: 'DETECTED',
    trainPos: 82,
    gateAngle: 45,
    trafficStopped: true
  },
  {
    id: 10,
    title: 'ESP32 Activates Gate-Opening Mechanism',
    detail: 'Buzzer turns OFF; ESP32 reverses motor polarity to raise barrier arms.',
    gate: 'OPENING',
    buzzer: false,
    s1: 'NOT DETECTED',
    s2: 'NOT DETECTED',
    s3: 'NOT DETECTED',
    s4: 'NOT DETECTED',
    trainPos: 92,
    gateAngle: 15,
    trafficStopped: false
  },
  {
    id: 11,
    title: 'Gate Open – Road Traffic Allowed',
    detail: 'Barrier fully vertical; ambulance & traffic dashboards updated to OPEN.',
    gate: 'OPEN',
    buzzer: false,
    s1: 'NOT DETECTED',
    s2: 'NOT DETECTED',
    s3: 'NOT DETECTED',
    s4: 'NOT DETECTED',
    trainPos: 105,
    gateAngle: 0,
    trafficStopped: false
  }
];

const INITIAL_SENSORS = [
  {
    id: 1,
    name: 'Sensor 1 — Approach Entry',
    location: '1,200m East of Crossing (Up-Line)',
    logic: 'Active-LOW IR / Ultrasonic Beam Break',
    function: 'Initial train approaching detection to pre-warn the ESP32 controller.',
    howItWorks: 'Detects the locomotive front axle or body entering the outer approach zone.',
    onDetect: 'Sends interrupt signal to ESP32 to prepare warning systems and verify with Sensor 2.'
  },
  {
    id: 2,
    name: 'Sensor 2 — Approach Confirmation',
    location: '800m East of Crossing (Up-Line)',
    logic: 'Dual-Check Inductive / IR Confirmation',
    function: 'Confirms genuine train approach and filters out stray animals or debris.',
    howItWorks: 'Validates sequential trigger after Sensor 1 within expected speed window.',
    onDetect: 'Triggers ESP32 to sound buzzer, flash warning beacons, and lower railway gate.'
  },
  {
    id: 3,
    name: 'Sensor 3 — Departure Detection',
    location: '400m West of Crossing (Exit Zone)',
    logic: 'Exit Track Occupancy Sensor',
    function: 'Detects that the train has crossed the road intersection and is departing.',
    howItWorks: 'Monitors continuous train passage past the road crossing boundary.',
    onDetect: 'Notifies ESP32 that the train is clearing the crossing; awaits Sensor 4 confirmation.'
  },
  {
    id: 4,
    name: 'Sensor 4 — Full Clearance Confirmation',
    location: '950m West of Crossing (Clear Zone)',
    logic: 'End-of-Train Clearance Verification',
    function: 'Confirms the final coach has completely cleared the crossing zone.',
    howItWorks: 'Detects tail-end clearance and resets track occupancy state to safe.',
    onDetect: 'Commands ESP32 to silence buzzer, open the railway gate, and update ambulance maps.'
  }
];

const INITIAL_VIOLATIONS = [
  {
    id: 'VIO-2026-0841',
    timestamp: '2026-12-06 10:14:22',
    vehicleType: 'Two-Wheeler (Biker)',
    plate: 'RJ-14-SK-4821 [SIM]',
    gateState: 'CLOSED',
    confidence: '96.4%',
    status: 'Pending Verification (Simulated)'
  },
  {
    id: 'VIO-2026-0839',
    timestamp: '2026-12-06 08:47:09',
    vehicleType: 'Two-Wheeler (Scooter)',
    plate: 'RJ-19-DM-1104 [SIM]',
    gateState: 'CLOSED',
    confidence: '93.8%',
    status: 'Submitted to Review Queue (Simulated)'
  },
  {
    id: 'VIO-2026-0835',
    timestamp: '2026-12-05 18:32:51',
    vehicleType: 'Auto Rickshaw',
    plate: 'RJ-27-PA-7730 [SIM]',
    gateState: 'CLOSED',
    confidence: '91.2%',
    status: 'Pending Verification (Simulated)'
  }
];

const CROSSINGS_DATA = [
  {
    id: 'LC-104',
    name: 'Level Crossing LC-104 (Station Road)',
    coords: { x: 46, y: 46 },
    lat: 26.9154,
    lng: 75.7891,
    trainApproaching: true,
    etaTrain: '2 mins (Simulated Telemetry)',
    estReopen: '6–8 mins (Advisory Estimate)',
    source: 'ESP32 Node #1 + Rail Feed (Simulated)',
    confidence: 'High (Dual Sensor)'
  },
  {
    id: 'LC-105',
    name: 'Level Crossing LC-105 (Industrial Bypass)',
    coords: { x: 64, y: 26 },
    lat: 26.9248,
    lng: 75.8042,
    trainApproaching: false,
    etaTrain: 'No train detected in 5 km zone',
    estReopen: 'Currently OPEN',
    source: 'ESP32 Node #2 (Simulated)',
    confidence: 'Verified Clear'
  },
  {
    id: 'LC-106',
    name: 'Flyover Overpass NH-48 (Grade Separated)',
    coords: { x: 68, y: 74 },
    lat: 26.9012,
    lng: 75.8115,
    trainApproaching: false,
    etaTrain: 'N/A — Elevated Road Overbridge',
    estReopen: 'Always Open (No Gate)',
    source: 'Municipal GIS Map',
    confidence: '100% Unobstructed'
  }
];

export default function App() {
  // System Mode: 'DEMO' vs 'LIVE'
  const [systemMode, setSystemMode] = useState('DEMO');
  const [liveEndpoint, setLiveEndpoint] = useState('ws://192.168.1.105:81/ws');
  const [liveConnected, setLiveConnected] = useState(false);

  // Mobile Menu
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Simulation State
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [simSpeed, setSimSpeed] = useState(2200);

  // Configurable Sensors State
  const [sensors, setSensors] = useState(INITIAL_SENSORS);
  const [editingSensorId, setEditingSensorId] = useState(null);
  const [manualSensorOverrides, setManualSensorOverrides] = useState({});

  // Violation Detection State
  const [violations, setViolations] = useState(INITIAL_VIOLATIONS);
  const [violationSimStep, setViolationSimStep] = useState(0);
  const [isSimulatingViolation, setIsSimulatingViolation] = useState(false);

  // Ambulance Route State
  const [ambulanceStatus, setAmbulanceStatus] = useState({
    checked: false,
    locating: false,
    lat: 26.9112,
    lng: 75.7745,
    selectedRoute: 'B',
    selectedCrossingId: 'LC-104'
  });

  // Event Log
  const [eventLogs, setEventLogs] = useState([
    { time: '12:50:04', source: 'SYSTEM', msg: 'Smart Railway Gate Dashboard initialized in DEMO MODE.', level: 'info' },
    { time: '12:50:05', source: 'ESP32', msg: 'Simulated telemetry heartbeat verified (4 sensors online).', level: 'success' },
    { time: '12:50:06', source: 'CAMERA', msg: 'AI Violation Vision Node ready on standby.', level: 'info' }
  ]);

  const addLog = (source, msg, level = 'info') => {
    const now = new Date();
    const time = now.toTimeString().split(' ')[0];
    setEventLogs((prev) => [{ time, source, msg, level }, ...prev.slice(0, 19)]);
  };

  // Current active step object
  const activeStep = SIMULATION_STEPS[currentStepIdx];

  // Derived hardware states respecting DEMO vs LIVE mode
  const isLiveUnavailable = systemMode === 'LIVE' && !liveConnected;

  const effectiveGateState = isLiveUnavailable ? 'UNKNOWN' : activeStep.gate;
  const effectiveBuzzer = isLiveUnavailable ? false : activeStep.buzzer;

  const getSensorState = (num) => {
    if (isLiveUnavailable) return 'CONNECTION ERROR';
    if (manualSensorOverrides[num]) return manualSensorOverrides[num];
    return activeStep[`s${num}`];
  };

  // Simulation Playback Timer
  useEffect(() => {
    if (!isPlaying || systemMode !== 'DEMO') return;
    const timer = setInterval(() => {
      setCurrentStepIdx((prev) => {
        const next = (prev + 1) % SIMULATION_STEPS.length;
        const stepObj = SIMULATION_STEPS[next];
        addLog(
          'SIMULATION',
          `Step ${stepObj.id}: ${stepObj.title}`,
          stepObj.gate === 'CLOSED' ? 'danger' : stepObj.gate === 'CLOSING' ? 'warning' : 'success'
        );
        return next;
      });
    }, simSpeed);
    return () => clearInterval(timer);
  }, [isPlaying, simSpeed, systemMode]);

  // Trigger Violation Simulation
  const runViolationScenario = () => {
    if (isSimulatingViolation) return;
    setIsSimulatingViolation(true);
    setViolationSimStep(1);
    addLog('CAMERA AI', 'Motion detected beneath closed railway gate barrier!', 'danger');

    const timers = [
      setTimeout(() => {
        setViolationSimStep(2);
        addLog('CAMERA AI', 'Object classified: Two-Wheeler crossing under closed gate.', 'danger');
      }, 900),
      setTimeout(() => {
        setViolationSimStep(3);
        addLog('CAMERA AI', 'High-resolution frame snapshot captured.', 'warning');
      }, 1800),
      setTimeout(() => {
        setViolationSimStep(4);
        addLog('ANPR OCR', 'Number plate extracted: RJ-14-XM-9042 [SIMULATED].', 'warning');
      }, 2700),
      setTimeout(() => {
        setViolationSimStep(5);
        const now = new Date();
        const ts = `${now.toISOString().split('T')[0]} ${now.toTimeString().split(' ')[0]}`;
        const newRecord = {
          id: `VIO-2026-${Math.floor(1000 + Math.random() * 9000)}`,
          timestamp: ts,
          vehicleType: 'Two-Wheeler (Biker)',
          plate: 'RJ-14-XM-9042 [SIM]',
          gateState: 'CLOSED',
          confidence: '97.1%',
          status: 'Pending Verification (Simulated)'
        };
        setViolations((prev) => [newRecord, ...prev]);
        addLog('VIOLATION DB', `Record ${newRecord.id} logged (Pending Verification).`, 'danger');
      }, 3600),
      setTimeout(() => {
        setViolationSimStep(6);
        setIsSimulatingViolation(false);
      }, 4500)
    ];

    return () => timers.forEach(clearTimeout);
  };

  // Ambulance Check My Route Handler
  const handleCheckMyRoute = () => {
    setAmbulanceStatus((prev) => ({ ...prev, locating: true }));
    addLog('AMBULANCE GPS', 'Requesting ambulance GPS coordinates & checking nearby crossings...', 'info');

    const finishRouteCheck = (lat, lng, sourceLabel) => {
      setAmbulanceStatus({
        checked: true,
        locating: false,
        lat,
        lng,
        selectedRoute: effectiveGateState === 'CLOSED' || effectiveGateState === 'CLOSING' ? 'B' : 'A',
        selectedCrossingId: 'LC-104'
      });
      addLog(
        'AMBULANCE ROUTE',
        `Route advisory computed (${sourceLabel}). LC-104 status: ${effectiveGateState}.`,
        effectiveGateState === 'CLOSED' ? 'warning' : 'success'
      );
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          finishRouteCheck(Number(pos.coords.latitude.toFixed(4)), Number(pos.coords.longitude.toFixed(4)), 'Browser GPS');
        },
        () => {
          finishRouteCheck(26.9112, 75.7745, 'Simulated Ambulance GPS');
        },
        { timeout: 3000 }
      );
    } else {
      setTimeout(() => finishRouteCheck(26.9112, 75.7745, 'Simulated Ambulance GPS'), 700);
    }
  };

  // Primary Status Banner Helper
  const getPrimaryStatusBanner = () => {
    if (isLiveUnavailable) {
      return {
        label: 'LIVE DATA UNAVAILABLE',
        sub: 'ESP32 hardware endpoint disconnected. Switch to Demo Mode or connect ESP32.',
        bg: 'bg-slate-100 border-slate-300 text-slate-800',
        dot: 'bg-slate-500'
      };
    }
    if (effectiveGateState === 'CLOSED') {
      return {
        label: 'GATE CLOSED',
        sub: 'Danger: Train in crossing zone. Road barrier locked & AI violation monitoring active.',
        bg: 'bg-red-50 border-red-300 text-red-800',
        dot: 'bg-red-600 animate-ping'
      };
    }
    if (effectiveGateState === 'CLOSING' || effectiveGateState === 'OPENING' || activeStep.s1 === 'DETECTED' || activeStep.s2 === 'DETECTED') {
      return {
        label: 'TRAIN APPROACHING',
        sub: 'Warning: Approaching train detected by track sensors. Buzzer active & gate moving.',
        bg: 'bg-amber-50 border-amber-300 text-amber-900',
        dot: 'bg-amber-500 animate-pulse'
      };
    }
    return {
      label: 'GATE OPEN',
      sub: 'Safe Condition: Tracks clear. Road traffic and ambulances may cross normally.',
      bg: 'bg-emerald-50 border-emerald-300 text-emerald-900',
      dot: 'bg-emerald-600'
    };
  };

  const statusInfo = getPrimaryStatusBanner();

  // Dynamic Crossing LC-104 status synced with live/demo simulation
  const getCrossingGateStatus = (crossing) => {
    if (isLiveUnavailable) return 'LIVE DATA UNAVAILABLE';
    if (crossing.id === 'LC-104') return effectiveGateState;
    if (crossing.id === 'LC-105') return 'OPEN';
    return 'OPEN (OVERBRIDGE)';
  };

  const navItems = [
    { label: 'Home', href: '#home' },
    { label: 'Live Dashboard', href: '#dashboard' },
    { label: 'Sensors', href: '#sensors' },
    { label: 'ESP32 System', href: '#esp32' },
    { label: 'Gate Simulation', href: '#simulation' },
    { label: 'Camera & Challan', href: '#camera' },
    { label: 'Ambulance Assistance', href: '#ambulance' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'About Project', href: '#about' }
  ];

  return (
    <div className="min-h-screen bg-white text-slate-800 font-sans selection:bg-blue-100 selection:text-blue-900">
      {/* TOP DATA SOURCE MODE BAR */}
      <div
        className={`sticky top-0 z-50 border-b px-4 py-2 text-xs sm:text-sm transition-colors ${
          systemMode === 'DEMO'
            ? 'bg-blue-900 text-white border-blue-800'
            : liveConnected
            ? 'bg-emerald-800 text-white border-emerald-700'
            : 'bg-amber-600 text-white border-amber-500'
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold bg-white/15 uppercase tracking-wider text-[11px]">
              <Radio className="w-3.5 h-3.5" />
              {systemMode === 'DEMO' ? 'Demo Mode Active' : 'Live Hardware Mode'}
            </span>
            <span className="hidden md:inline text-white/90">
              {systemMode === 'DEMO'
                ? 'Displaying simulated demonstration telemetry for interactive engineering showcase.'
                : liveConnected
                ? 'Connected to ESP32 WebSocket telemetry stream.'
                : 'LIVE DATA UNAVAILABLE — Configure ESP32 API/WebSocket endpoint below.'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setSystemMode('DEMO');
                addLog('MODE', 'Switched to DEMO MODE (Simulated Telemetry).', 'info');
              }}
              className={`px-3 py-1 rounded-md font-medium transition ${
                systemMode === 'DEMO' ? 'bg-white text-blue-900 shadow-sm' : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              Demo Mode
            </button>
            <button
              onClick={() => {
                setSystemMode('LIVE');
                setIsPlaying(false);
                addLog('MODE', 'Switched to LIVE HARDWARE MODE. Awaiting ESP32 connection.', 'warning');
              }}
              className={`px-3 py-1 rounded-md font-medium transition ${
                systemMode === 'LIVE' ? 'bg-white text-slate-900 shadow-sm' : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              Live Hardware Mode
            </button>
          </div>
        </div>
      </div>

      {/* MAIN NAVIGATION BAR */}
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-[41px] z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <a href="#home" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm">
              <Train className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-slate-900 tracking-tight block leading-none">RailGuard AI</span>
              <span className="text-[11px] text-blue-600 font-medium">Smart Crossing Platform</span>
            </div>
          </a>

          <nav className="hidden xl:flex items-center gap-1">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:text-blue-700 hover:bg-blue-50 transition"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <a
              href="#ambulance"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-sm transition"
            >
              <Siren className="w-4 h-4" />
              Ambulance Priority
            </a>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="xl:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="xl:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* Live Hardware Connection Panel (Visible when LIVE MODE selected) */}
      {systemMode === 'LIVE' && (
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-4">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Wifi className="w-4 h-4 text-blue-600" />
                ESP32 Hardware Telemetry Bridge Configuration
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                No fake sensor readings are displayed in Live Hardware Mode. Connect your physical ESP32 WebSocket/MQTT gateway to stream real readings.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <input
                type="text"
                value={liveEndpoint}
                onChange={(e) => setLiveEndpoint(e.target.value)}
                placeholder="ws://192.168.1.105:81/ws"
                className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 w-full sm:w-64"
              />
              <button
                onClick={() => {
                  setLiveConnected(false);
                  addLog('ESP32', `Connection attempt to ${liveEndpoint} timed out (no hardware detected).`, 'danger');
                }}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition"
              >
                Connect Hardware
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. HOMEPAGE / MAIN DASHBOARD HERO */}
      <section id="home" className="bg-gradient-to-b from-blue-50/80 via-white to-white pt-10 pb-14 px-4 sm:px-6 lg:px-8 border-b border-slate-100">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            {/* Left Overview Column */}
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-semibold">
                <Cpu className="w-3.5 h-3.5" />
                IoT + Edge AI + Emergency Route Intelligence
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Smart Railway Gate Automation System
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                Making Railway Crossings Safer Through IoT, Automation and Intelligent Traffic Monitoring.
              </p>

              <p className="text-sm text-slate-600 leading-relaxed">
                Powered by an <strong className="text-slate-800">ESP32 microcontroller</strong>, four track-mounted sensors, automated barrier actuation, AI camera violation detection, and GPS ambulance route assistance to prevent crossing accidents and emergency delays.
              </p>

              {/* Three Primary Status Indicators */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div
                  className={`p-3 rounded-xl border text-center transition ${
                    !isLiveUnavailable && effectiveGateState === 'OPEN'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-md scale-[1.02]'
                      : 'bg-emerald-50/60 text-emerald-800 border-emerald-200 opacity-75'
                  }`}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider">Status 1</div>
                  <div className="text-xs sm:text-sm font-extrabold mt-0.5">GATE OPEN</div>
                </div>

                <div
                  className={`p-3 rounded-xl border text-center transition ${
                    !isLiveUnavailable &&
                    (effectiveGateState === 'CLOSING' ||
                      effectiveGateState === 'OPENING' ||
                      activeStep.s1 === 'DETECTED' ||
                      activeStep.s2 === 'DETECTED')
                      ? 'bg-amber-500 text-white border-amber-500 shadow-md scale-[1.02]'
                      : 'bg-amber-50/60 text-amber-800 border-amber-200 opacity-75'
                  }`}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider">Status 2</div>
                  <div className="text-xs sm:text-sm font-extrabold mt-0.5">TRAIN APPROACHING</div>
                </div>

                <div
                  className={`p-3 rounded-xl border text-center transition ${
                    !isLiveUnavailable && effectiveGateState === 'CLOSED'
                      ? 'bg-red-600 text-white border-red-600 shadow-md scale-[1.02]'
                      : 'bg-red-50/60 text-red-800 border-red-200 opacity-75'
                  }`}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider">Status 3</div>
                  <div className="text-xs sm:text-sm font-extrabold mt-0.5">GATE CLOSED</div>
                </div>
              </div>

              {/* CTA Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="#simulation"
                  onClick={() => {
                    if (systemMode === 'DEMO' && !isPlaying) setIsPlaying(true);
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md shadow-blue-600/20 transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Explore Live Demonstration
                </a>
                <a
                  href="#ambulance"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 font-semibold text-sm transition"
                >
                  <Siren className="w-4 h-4 text-red-600" />
                  Ambulance Route Check
                </a>
              </div>
            </div>

            {/* Right Animated Railway Crossing Illustration Card */}
            <div className="lg:col-span-6">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${statusInfo.dot}`} />
                    <span className="text-xs font-bold text-slate-800">
                      {systemMode === 'DEMO' ? 'SIMULATED LIVE CROSSING VIEW' : 'HARDWARE TELEMETRY VIEW'}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                    Step {activeStep.id} / {SIMULATION_STEPS.length}
                  </span>
                </div>

                {/* Animated Vector Crossing Scene */}
                <div className="relative h-64 bg-gradient-to-b from-sky-100 via-sky-50 to-emerald-50 overflow-hidden select-none">
                  {/* Clouds & Sun */}
                  <div className="absolute top-4 right-8 w-10 h-10 rounded-full bg-amber-300/80 blur-[1px]" />
                  <div className="absolute top-6 left-10 w-16 h-5 rounded-full bg-white/80" />
                  <div className="absolute top-8 left-20 w-12 h-4 rounded-full bg-white/70" />

                  {/* Vertical Road */}
                  <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-24 bg-slate-700 border-x-4 border-slate-300">
                    <div className="h-full w-0.5 mx-auto border-l-2 border-dashed border-amber-300/80" />
                  </div>

                  {/* Railway Track Bed */}
                  <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-11 bg-amber-900/20 border-y border-amber-900/30 flex flex-col justify-between py-2">
                    <div className="w-full h-1 bg-slate-600" />
                    <div className="w-full h-1 bg-slate-600" />
                  </div>

                  {/* 4 Track Sensor Markers */}
                  {[
                    { num: 1, left: '14%' },
                    { num: 2, left: '30%' },
                    { num: 3, left: '70%' },
                    { num: 4, left: '86%' }
                  ].map((s) => {
                    const detected = getSensorState(s.num) === 'DETECTED';
                    return (
                      <div
                        key={s.num}
                        style={{ left: s.left }}
                        className="absolute top-[57%] -translate-x-1/2 flex flex-col items-center"
                      >
                        <div
                          className={`w-3.5 h-3.5 rounded-full border-2 border-white shadow ${
                            detected ? 'bg-amber-500 animate-ping' : 'bg-blue-600'
                          }`}
                        />
                        <span className="mt-1 px-1.5 py-0.2 rounded bg-white/90 text-[10px] font-bold text-slate-800 shadow-sm">
                          S{s.num}
                        </span>
                      </div>
                    );
                  })}

                  {/* Automated Railway Gate Barriers */}
                  <div className="absolute top-[34%] left-[37%] flex items-center">
                    <div className="w-3 h-7 bg-slate-800 rounded-t border border-slate-600" />
                    <div
                      style={{
                        transform: `rotate(${isLiveUnavailable ? 0 : activeStep.gateAngle - 90}deg)`,
                        transformOrigin: 'left center'
                      }}
                      className="w-24 h-2 bg-gradient-to-r from-red-600 via-white to-red-600 border border-slate-700 rounded-r transition-transform duration-700"
                    />
                  </div>

                  {/* Warning Light & Buzzer Post */}
                  <div className="absolute top-[28%] right-[35%] flex flex-col items-center">
                    <div
                      className={`w-4 h-4 rounded-full border border-slate-700 ${
                        effectiveBuzzer ? 'bg-red-500 animate-ping' : 'bg-slate-400'
                      }`}
                    />
                    <div className="w-1.5 h-8 bg-slate-700" />
                  </div>

                  {/* Waiting Vehicle on Road */}
                  <div
                    className={`absolute left-1/2 -translate-x-1/2 transition-all duration-700 ${
                      activeStep.trafficStopped && !isLiveUnavailable ? 'top-[13%]' : 'top-[82%]'
                    }`}
                  >
                    <div className="w-9 h-12 rounded-lg bg-blue-600 border-2 border-white shadow-md flex flex-col items-center justify-between p-1">
                      <div className="w-6 h-2 bg-sky-200 rounded-sm" />
                      <span className="text-[8px] font-bold text-white">CAR</span>
                    </div>
                  </div>

                  {/* Animated Train */}
                  {!isLiveUnavailable && (
                    <div
                      style={{ left: `${activeStep.trainPos}%` }}
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-700 flex items-center"
                    >
                      <div className="flex items-center gap-1 drop-shadow-md">
                        <div className="w-14 h-7 rounded bg-blue-800 border border-blue-950 flex items-center justify-center text-[9px] font-bold text-white">
                          COACH
                        </div>
                        <div className="w-16 h-7 rounded-r-xl bg-gradient-to-r from-blue-700 to-amber-500 border border-slate-900 flex items-center justify-center text-[9px] font-extrabold text-white">
                          ENGINE
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Status Banner Footer inside Illustration Card */}
                <div className={`p-4 border-t ${statusInfo.bg}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm">{statusInfo.label}</span>
                    <span className="text-xs font-semibold">
                      Buzzer: {effectiveBuzzer ? 'ON (ALERT)' : 'OFF'}
                    </span>
                  </div>
                  <p className="text-xs mt-1 opacity-90">{statusInfo.sub}</p>
                </div>
              </div>

              {/* Compact Hardware Status Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3">
                <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-sm">
                  <div className="text-[11px] text-slate-500 font-medium">ESP32 Controller</div>
                  <div className={`text-xs font-bold mt-0.5 flex items-center gap-1.5 ${isLiveUnavailable ? 'text-red-600' : 'text-emerald-600'}`}>
                    <span className={`w-2 h-2 rounded-full ${isLiveUnavailable ? 'bg-red-600' : 'bg-emerald-600'}`} />
                    {isLiveUnavailable ? 'Disconnected' : systemMode === 'DEMO' ? 'Simulated Online' : 'Connected'}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-sm">
                  <div className="text-[11px] text-slate-500 font-medium">4 Track Sensors</div>
                  <div className="text-xs font-bold mt-0.5 text-blue-700">
                    {isLiveUnavailable
                      ? 'No Signal'
                      : `${[1, 2, 3, 4].filter((n) => getSensorState(n) === 'DETECTED').length} / 4 Triggered`}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-sm">
                  <div className="text-[11px] text-slate-500 font-medium">Buzzer Alarm</div>
                  <div className={`text-xs font-bold mt-0.5 ${effectiveBuzzer ? 'text-amber-600' : 'text-slate-700'}`}>
                    {effectiveBuzzer ? 'ON (Active)' : 'OFF (Standby)'}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-sm">
                  <div className="text-[11px] text-slate-500 font-medium">AI Violation Cam</div>
                  <div className={`text-xs font-bold mt-0.5 ${isLiveUnavailable ? 'text-red-600' : 'text-emerald-600'}`}>
                    {isLiveUnavailable ? 'Offline' : 'Online & Armed'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. LIVE MONITORING DASHBOARD & EVENT LOG */}
      <section id="dashboard" className="py-14 px-4 sm:px-6 lg:px-8 bg-blue-50/50 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Real-Time Telemetry</span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">Live System Monitoring Dashboard</h2>
              <p className="text-sm text-slate-600 mt-1">
                Component-level health, track sensor states, gate actuator telemetry, and timestamped activity log.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 shadow-sm">
              <Activity className="w-4 h-4 text-blue-600" />
              Source: {systemMode === 'DEMO' ? 'Simulated Demo Stream' : liveConnected ? 'ESP32 Hardware' : 'LIVE DATA UNAVAILABLE'}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* 9 Component Status Cards */}
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {
                  name: 'ESP32 Controller',
                  value: isLiveUnavailable ? 'Disconnected' : 'Connected',
                  badge: isLiveUnavailable ? 'red' : 'green',
                  sub: systemMode === 'DEMO' ? 'Simulated Node' : 'Wi-Fi Telemetry'
                },
                {
                  name: 'Sensor 1 (Approach)',
                  value: getSensorState(1) === 'DETECTED' ? 'Detected' : isLiveUnavailable ? 'Error' : 'Clear',
                  badge: getSensorState(1) === 'DETECTED' ? 'orange' : isLiveUnavailable ? 'red' : 'green',
                  sub: sensors[0].location.split('(')[0]
                },
                {
                  name: 'Sensor 2 (Confirm)',
                  value: getSensorState(2) === 'DETECTED' ? 'Detected' : isLiveUnavailable ? 'Error' : 'Clear',
                  badge: getSensorState(2) === 'DETECTED' ? 'orange' : isLiveUnavailable ? 'red' : 'green',
                  sub: sensors[1].location.split('(')[0]
                },
                {
                  name: 'Sensor 3 (Leaving)',
                  value: getSensorState(3) === 'DETECTED' ? 'Detected' : isLiveUnavailable ? 'Error' : 'Clear',
                  badge: getSensorState(3) === 'DETECTED' ? 'orange' : isLiveUnavailable ? 'red' : 'green',
                  sub: sensors[2].location.split('(')[0]
                },
                {
                  name: 'Sensor 4 (Cleared)',
                  value: getSensorState(4) === 'DETECTED' ? 'Detected' : isLiveUnavailable ? 'Error' : 'Clear',
                  badge: getSensorState(4) === 'DETECTED' ? 'orange' : isLiveUnavailable ? 'red' : 'green',
                  sub: sensors[3].location.split('(')[0]
                },
                {
                  name: 'Railway Gate',
                  value: isLiveUnavailable ? 'Unavailable' : effectiveGateState,
                  badge:
                    effectiveGateState === 'CLOSED'
                      ? 'red'
                      : effectiveGateState === 'CLOSING' || effectiveGateState === 'OPENING'
                      ? 'orange'
                      : isLiveUnavailable
                      ? 'red'
                      : 'green',
                  sub: `Angle: ${isLiveUnavailable ? '--' : activeStep.gateAngle}°`
                },
                {
                  name: 'Buzzer Alert',
                  value: isLiveUnavailable ? 'Offline' : effectiveBuzzer ? 'ON' : 'OFF',
                  badge: effectiveBuzzer ? 'orange' : isLiveUnavailable ? 'red' : 'green',
                  sub: effectiveBuzzer ? '85 dB Warning Active' : 'Silent Standby'
                },
                {
                  name: 'AI Violation Camera',
                  value: isLiveUnavailable ? 'Offline' : 'Online',
                  badge: isLiveUnavailable ? 'red' : 'green',
                  sub: effectiveGateState === 'CLOSED' ? 'Active Enforcement' : 'Standby Monitoring'
                },
                {
                  name: 'Ambulance GPS',
                  value: ambulanceStatus.checked ? 'Connected' : 'Ready / Standby',
                  badge: ambulanceStatus.checked ? 'green' : 'blue',
                  sub: ambulanceStatus.checked ? `${ambulanceStatus.lat}, ${ambulanceStatus.lng}` : 'Click Check My Route'
                }
              ].map((card) => {
                const badgeStyles = {
                  green: 'bg-emerald-100 text-emerald-800 border-emerald-200',
                  orange: 'bg-amber-100 text-amber-800 border-amber-200',
                  red: 'bg-red-100 text-red-800 border-red-200',
                  blue: 'bg-blue-100 text-blue-800 border-blue-200'
                };
                return (
                  <div key={card.name} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-500">{card.name}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeStyles[card.badge]}`}>
                        {card.value}
                      </span>
                    </div>
                    <div className="mt-3 text-xs text-slate-600 truncate">{card.sub}</div>
                  </div>
                );
              })}
            </div>

            {/* Real-Time Event Log */}
            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  Real-Time System Event Log
                </span>
                <button
                  onClick={() => setEventLogs([])}
                  className="text-[11px] text-slate-500 hover:text-slate-800 font-medium"
                >
                  Clear
                </button>
              </div>
              <div className="p-3 space-y-2 max-h-[340px] overflow-y-auto text-xs">
                {eventLogs.length === 0 && (
                  <p className="text-slate-400 text-center py-8">No events logged yet.</p>
                )}
                {eventLogs.map((log, i) => (
                  <div
                    key={i}
                    className={`p-2.5 rounded-xl border ${
                      log.level === 'danger'
                        ? 'bg-red-50/70 border-red-200 text-red-900'
                        : log.level === 'warning'
                        ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                        : log.level === 'success'
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-[10px] opacity-80">
                      <span>{log.source}</span>
                      <span>{log.time}</span>
                    </div>
                    <p className="mt-0.5 leading-snug">{log.msg}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. AUTOMATIC RAILWAY GATE INTERACTIVE SIMULATION */}
      <section id="simulation" className="py-14 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Interactive Step-by-Step Sequence</span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">Automatic Railway Gate Demonstration</h2>
              <p className="text-sm text-slate-600 mt-1">
                Simulate the complete 11-step automated train detection, gate closure, safe passage, and reopening cycle.
              </p>
            </div>

            {/* Playback Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {!isPlaying ? (
                <button
                  onClick={() => {
                    if (systemMode === 'LIVE') setSystemMode('DEMO');
                    setIsPlaying(true);
                    addLog('SIMULATION', 'Started 11-step automated gate simulation.', 'info');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Start Simulation
                </button>
              ) : (
                <button
                  onClick={() => setIsPlaying(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold shadow-sm transition"
                >
                  <Pause className="w-4 h-4 fill-current" />
                  Pause
                </button>
              )}

              <button
                onClick={() => {
                  setCurrentStepIdx(0);
                  setIsPlaying(true);
                  addLog('SIMULATION', 'Restarted simulation from Step 1.', 'info');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition"
              >
                <RefreshCw className="w-4 h-4" />
                Restart
              </button>

              <button
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentStepIdx(0);
                  setManualSensorOverrides({});
                  addLog('SIMULATION', 'Simulation reset to idle Step 1.', 'info');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>

              <select
                value={simSpeed}
                onChange={(e) => setSimSpeed(Number(e.target.value))}
                className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                aria-label="Simulation Speed"
              >
                <option value={3000}>Speed: 0.75x</option>
                <option value={2200}>Speed: 1x (Normal)</option>
                <option value={1200}>Speed: 1.75x (Fast)</option>
              </select>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Large Interactive Visual Canvas */}
            <div className="lg:col-span-7 bg-slate-50 rounded-2xl border border-slate-200 p-5 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="px-3 py-1 rounded-full bg-blue-600 text-white text-xs font-bold">
                    Step {activeStep.id} of {SIMULATION_STEPS.length}: {activeStep.title}
                  </span>
                  <span className="text-xs font-semibold text-slate-600">
                    Progress: {Math.round((activeStep.id / SIMULATION_STEPS.length) * 100)}%
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden mb-4">
                  <div
                    style={{ width: `${(activeStep.id / SIMULATION_STEPS.length) * 100}%` }}
                    className="h-full bg-blue-600 transition-all duration-500"
                  />
                </div>

                <p className="text-sm text-slate-700 bg-white p-3.5 rounded-xl border border-slate-200 mb-4">
                  {activeStep.detail}
                </p>

                {/* Detailed Crossing Stage */}
                <div className="relative h-72 rounded-2xl bg-gradient-to-b from-sky-100 to-emerald-100/70 border border-slate-300 overflow-hidden">
                  {/* Road */}
                  <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-28 bg-slate-700 border-x-4 border-white">
                    <div className="h-full w-0.5 mx-auto border-l-2 border-dashed border-amber-300" />
                  </div>

                  {/* Railway Track */}
                  <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-14 bg-stone-700/20 border-y-2 border-stone-500 flex flex-col justify-between py-2.5">
                    <div className="w-full h-1.5 bg-slate-700" />
                    <div className="w-full h-1.5 bg-slate-700" />
                  </div>

                  {/* Sensors 1-4 on Track */}
                  {[
                    { num: 1, left: '12%', label: 'S1 Approach' },
                    { num: 2, left: '28%', label: 'S2 Confirm' },
                    { num: 3, left: '72%', label: 'S3 Leaving' },
                    { num: 4, left: '88%', label: 'S4 Cleared' }
                  ].map((s) => {
                    const active = getSensorState(s.num) === 'DETECTED';
                    return (
                      <div key={s.num} style={{ left: s.left }} className="absolute top-[60%] -translate-x-1/2 text-center">
                        <div
                          className={`w-4 h-4 mx-auto rounded-full border-2 border-white shadow ${
                            active ? 'bg-amber-500 ring-4 ring-amber-300' : 'bg-blue-600'
                          }`}
                        />
                        <span className="mt-1 inline-block px-1.5 py-0.5 rounded bg-white/95 text-[10px] font-bold text-slate-800 shadow-sm whitespace-nowrap">
                          {s.label}
                        </span>
                      </div>
                    );
                  })}

                  {/* North & South Gate Barriers */}
                  <div className="absolute top-[33%] left-[36%] flex items-center">
                    <div className="w-3.5 h-8 bg-slate-900 rounded-t" />
                    <div
                      style={{
                        transform: `rotate(${activeStep.gateAngle - 90}deg)`,
                        transformOrigin: 'left center'
                      }}
                      className="w-28 h-2.5 bg-gradient-to-r from-red-600 via-white to-red-600 border border-slate-800 rounded-r transition-transform duration-700"
                    />
                  </div>

                  {/* Warning Lights & Buzzer Indicator */}
                  <div className="absolute top-[25%] right-[33%] bg-white/95 px-2.5 py-1.5 rounded-xl border border-slate-300 shadow-sm flex items-center gap-2">
                    <Bell className={`w-4 h-4 ${effectiveBuzzer ? 'text-red-600 animate-bounce' : 'text-slate-400'}`} />
                    <span className="text-[11px] font-bold text-slate-800">
                      {effectiveBuzzer ? 'BUZZER ON' : 'BUZZER OFF'}
                    </span>
                  </div>

                  {/* Waiting Road Vehicles */}
                  <div
                    className={`absolute left-[46%] -translate-x-1/2 transition-all duration-700 ${
                      activeStep.trafficStopped ? 'top-[12%]' : 'top-[80%]'
                    }`}
                  >
                    <div className="px-2 py-2.5 rounded-lg bg-blue-600 text-white text-[10px] font-bold border-2 border-white shadow">
                      CAR 1
                    </div>
                  </div>
                  <div
                    className={`absolute left-[54%] -translate-x-1/2 transition-all duration-700 ${
                      activeStep.trafficStopped ? 'top-[76%]' : 'top-[14%]'
                    }`}
                  >
                    <div className="px-2 py-2.5 rounded-lg bg-amber-600 text-white text-[10px] font-bold border-2 border-white shadow">
                      CAR 2
                    </div>
                  </div>

                  {/* Train */}
                  <div
                    style={{ left: `${activeStep.trainPos}%` }}
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-700"
                  >
                    <div className="flex items-center gap-1 drop-shadow-lg">
                      <div className="w-16 h-8 rounded bg-blue-900 border border-slate-950 flex items-center justify-center text-[10px] font-bold text-white">
                        COACH 2
                      </div>
                      <div className="w-16 h-8 rounded bg-blue-800 border border-slate-950 flex items-center justify-center text-[10px] font-bold text-white">
                        COACH 1
                      </div>
                      <div className="w-20 h-8 rounded-r-2xl bg-gradient-to-r from-blue-700 to-red-600 border border-slate-950 flex items-center justify-center text-[10px] font-extrabold text-white">
                        LOCO
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Safety Disclaimer */}
              <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p>
                  <strong>Engineering Safety Notice:</strong> This simulation is for educational and prototype demonstration. Real-world railway deployment requires certified SIL-4 fail-safe hardware, interlocking, and authorized railway signaling approval.
                </p>
              </div>
            </div>

            {/* 11-Step Interactive Checklist */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center justify-between">
                <span>11-Step Automated Sequence</span>
                <span className="text-xs font-normal text-slate-500">Click any step to inspect</span>
              </h3>
              <div className="space-y-2 max-h-[470px] overflow-y-auto pr-1">
                {SIMULATION_STEPS.map((step, idx) => {
                  const isCurrent = idx === currentStepIdx;
                  const isDone = idx < currentStepIdx;
                  return (
                    <button
                      key={step.id}
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentStepIdx(idx);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition flex items-start gap-3 ${
                        isCurrent
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : isDone
                          ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
                          : 'bg-slate-50 hover:bg-blue-50/50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                          isCurrent
                            ? 'bg-white text-blue-700'
                            : isDone
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {isDone ? <Check className="w-3.5 h-3.5" /> : step.id}
                      </span>
                      <div>
                        <div className="text-xs font-bold">{step.title}</div>
                        <div className={`text-[11px] mt-0.5 ${isCurrent ? 'text-blue-100' : 'text-slate-500'}`}>
                          Gate: {step.gate} • Buzzer: {step.buzzer ? 'ON' : 'OFF'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. FOUR SENSOR MONITORING SECTION */}
      <section id="sensors" className="py-14 px-4 sm:px-6 lg:px-8 bg-blue-50/50 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Configurable Track Detection Array</span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">Four-Sensor Railway Monitoring System</h2>
              <p className="text-sm text-slate-600 mt-1 max-w-2xl">
                Four track-mounted sensors determine train direction, approach confirmation, crossing occupancy, and full departure. Sensor labels, locations, and trigger logic are fully configurable to match your physical prototype layout.
              </p>
            </div>
            <button
              onClick={() => setManualSensorOverrides({})}
              className="self-start md:self-auto px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm"
            >
              Reset Sensor Overrides
            </button>
          </div>

          {/* Animated Track Diagram Showing Sensor Installation */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-8 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Track Installation Topology Diagram
              </span>
              <span className="text-xs text-blue-700 font-medium">Train Travel Direction →</span>
            </div>

            <div className="relative py-8 px-4 bg-slate-50 rounded-xl border border-slate-200 overflow-x-auto">
              <div className="min-w-[640px] relative flex items-center justify-between">
                {/* Horizontal Track Line */}
                <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-2 bg-slate-300 rounded-full" />

                {/* Sensor 1 & 2 */}
                {[0, 1].map((idx) => {
                  const s = sensors[idx];
                  const state = getSensorState(s.id);
                  return (
                    <div key={s.id} className="relative z-10 flex flex-col items-center w-40 text-center">
                      <span className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold shadow-sm">
                        Sensor {s.id}
                      </span>
                      <div
                        className={`w-5 h-5 my-2 rounded-full border-4 border-white shadow ${
                          state === 'DETECTED'
                            ? 'bg-amber-500 animate-pulse'
                            : state === 'CONNECTION ERROR'
                            ? 'bg-red-600'
                            : 'bg-emerald-500'
                        }`}
                      />
                      <span className="text-[11px] font-bold text-slate-800">{s.name.split('—')[1] || s.name}</span>
                      <span className="text-[10px] text-slate-500">{state}</span>
                    </div>
                  );
                })}

                {/* Center Crossing Marker */}
                <div className="relative z-10 flex flex-col items-center w-36 text-center">
                  <div className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold shadow">
                    RAILWAY GATE
                  </div>
                  <span className="mt-2 text-[11px] font-semibold text-slate-600">Road Intersection</span>
                </div>

                {/* Sensor 3 & 4 */}
                {[2, 3].map((idx) => {
                  const s = sensors[idx];
                  const state = getSensorState(s.id);
                  return (
                    <div key={s.id} className="relative z-10 flex flex-col items-center w-40 text-center">
                      <span className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold shadow-sm">
                        Sensor {s.id}
                      </span>
                      <div
                        className={`w-5 h-5 my-2 rounded-full border-4 border-white shadow ${
                          state === 'DETECTED'
                            ? 'bg-amber-500 animate-pulse'
                            : state === 'CONNECTION ERROR'
                            ? 'bg-red-600'
                            : 'bg-emerald-500'
                        }`}
                      />
                      <span className="text-[11px] font-bold text-slate-800">{s.name.split('—')[1] || s.name}</span>
                      <span className="text-[10px] text-slate-500">{state}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Four Interactive Sensor Cards */}
          <div className="grid md:grid-cols-2 gap-6">
            {sensors.map((sensor) => {
              const currentState = getSensorState(sensor.id);
              const isEditing = editingSensorId === sensor.id;

              const stateBadge =
                currentState === 'DETECTED'
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : currentState === 'CONNECTION ERROR'
                  ? 'bg-red-100 text-red-800 border-red-300'
                  : 'bg-emerald-100 text-emerald-800 border-emerald-300';

              return (
                <div key={sensor.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-xl bg-blue-600 text-white font-bold text-sm flex items-center justify-center">
                          #{sensor.id}
                        </span>
                        <div>
                          {isEditing ? (
                            <input
                              type="text"
                              value={sensor.name}
                              onChange={(e) =>
                                setSensors((prev) =>
                                  prev.map((item) => (item.id === sensor.id ? { ...item, name: e.target.value } : item))
                                )
                              }
                              className="px-2 py-1 text-sm font-bold border border-blue-300 rounded-lg"
                            />
                          ) : (
                            <h3 className="font-bold text-slate-900 text-base">{sensor.name}</h3>
                          )}
                          <p className="text-xs text-slate-500 mt-0.5">{sensor.location}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${stateBadge}`}>
                          {currentState}
                        </span>
                        <button
                          onClick={() => setEditingSensorId(isEditing ? null : sensor.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                          title="Configure Sensor"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="mt-3 p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-2 text-xs">
                        <div>
                          <label className="font-semibold text-slate-700 block">Installation Location:</label>
                          <input
                            type="text"
                            value={sensor.location}
                            onChange={(e) =>
                              setSensors((prev) =>
                                prev.map((item) => (item.id === sensor.id ? { ...item, location: e.target.value } : item))
                              )
                            }
                            className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-slate-700 block">Trigger Logic:</label>
                          <input
                            type="text"
                            value={sensor.logic}
                            onChange={(e) =>
                              setSensors((prev) =>
                                prev.map((item) => (item.id === sensor.id ? { ...item, logic: e.target.value } : item))
                              )
                            }
                            className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-300 bg-white"
                          />
                        </div>
                      </div>
                    )}

                    <div className="mt-4 space-y-2 text-xs text-slate-600">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                        <span className="font-bold text-slate-800">Primary Function: </span>
                        {sensor.function}
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                        <span className="font-bold text-slate-800">How It Works ({sensor.logic}): </span>
                        {sensor.howItWorks}
                      </div>
                      <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-100">
                        <span className="font-bold text-blue-900">Action on Detection: </span>
                        {sensor.onDetect}
                      </div>
                    </div>
                  </div>

                  {/* Interactive Demo Sensor State Tester */}
                  {systemMode === 'DEMO' && (
                    <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-500">Test Sensor State:</span>
                      <div className="flex items-center gap-1.5">
                        {['DETECTED', 'NOT DETECTED', 'CONNECTION ERROR'].map((st) => (
                          <button
                            key={st}
                            onClick={() => {
                              setManualSensorOverrides((prev) => ({ ...prev, [sensor.id]: st }));
                              addLog(`SENSOR ${sensor.id}`, `Manual test state set to ${st}.`, st === 'DETECTED' ? 'warning' : st === 'CONNECTION ERROR' ? 'danger' : 'success');
                            }}
                            className={`px-2 py-1 rounded text-[10px] font-bold border transition ${
                              currentState === st
                                ? 'bg-slate-800 text-white border-slate-800'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {st === 'CONNECTION ERROR' ? 'ERROR' : st}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. ESP32 – THE BRAIN OF THE PROJECT */}
      <section id="esp32" className="py-14 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-3xl mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Microcontroller & Edge Logic</span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">ESP32 – The Brain of the Project</h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              The ESP32 dual-core Wi-Fi microcontroller continuously reads signals from all four railway sensors, executes fail-safe gate timing logic, drives the gate motor and warning buzzer, triggers the AI violation camera when closed, and publishes real-time status updates to this dashboard.
            </p>
          </div>

          {/* Animated Signal Flow Block Diagram */}
          <div className="bg-blue-50/60 rounded-2xl border border-blue-200 p-6 mb-8">
            <div className="text-xs font-bold uppercase tracking-wider text-blue-800 mb-4">
              Live Signal & Control Architecture
            </div>

            <div className="grid lg:grid-cols-11 gap-4 items-center">
              {/* Input: Four Sensors */}
              <div className="lg:col-span-3 bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
                <div className="text-xs font-bold text-slate-500 uppercase">Input Layer</div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">Four Track Sensors</div>
                <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px] font-semibold">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className={`px-2 py-1 rounded border ${
                        getSensorState(n) === 'DETECTED'
                          ? 'bg-amber-100 border-amber-300 text-amber-900'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      S{n}: {getSensorState(n) === 'DETECTED' ? 'HIGH' : 'LOW'}
                    </div>
                  ))}
                </div>
              </div>

              {/* Arrow */}
              <div className="lg:col-span-1 flex justify-center">
                <ArrowRight className="w-6 h-6 text-blue-600 rotate-90 lg:rotate-0 animate-pulse" />
              </div>

              {/* Center: ESP32 */}
              <div className="lg:col-span-3 bg-blue-700 text-white rounded-2xl p-5 shadow-md border border-blue-800 text-center">
                <Cpu className="w-8 h-8 mx-auto text-blue-200" />
                <div className="text-base font-extrabold mt-2">ESP32 Microcontroller</div>
                <div className="text-xs text-blue-100 mt-1">
                  Real-Time GPIO Interrupts + Wi-Fi Telemetry
                </div>
                <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">
                  <span className={`w-2 h-2 rounded-full ${isLiveUnavailable ? 'bg-red-400' : 'bg-emerald-400'}`} />
                  {isLiveUnavailable ? 'Offline' : 'Processing Active'}
                </div>
              </div>

              {/* Arrow */}
              <div className="lg:col-span-1 flex justify-center">
                <ArrowRight className="w-6 h-6 text-blue-600 rotate-90 lg:rotate-0 animate-pulse" />
              </div>

              {/* Outputs */}
              <div className="lg:col-span-3 space-y-2.5">
                {[
                  { title: 'Gate Motor Driver', state: isLiveUnavailable ? 'N/A' : effectiveGateState },
                  { title: 'Warning Buzzer & Lights', state: effectiveBuzzer ? 'ACTIVE (ON)' : 'STANDBY (OFF)' },
                  { title: 'AI Camera Monitoring', state: effectiveGateState === 'CLOSED' ? 'ARMED (VIOLATION WATCH)' : 'MONITORING' },
                  { title: 'Website & Ambulance API', state: isLiveUnavailable ? 'DISCONNECTED' : 'SYNCED' }
                ].map((out) => (
                  <div key={out.title} className="bg-white rounded-xl px-3.5 py-2.5 border border-slate-200 shadow-sm flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">{out.title}</span>
                    <span className="text-[11px] font-bold text-blue-700">{out.state}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ESP32 Telemetry Cards (Green = Connected, Red = Disconnected) */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              {
                label: 'ESP32 Status',
                val: isLiveUnavailable ? 'Disconnected' : 'Connected',
                ok: !isLiveUnavailable
              },
              {
                label: 'Wi-Fi Link',
                val: isLiveUnavailable ? 'Disconnected' : 'Connected (-54 dBm)',
                ok: !isLiveUnavailable
              },
              {
                label: 'Sensor Inputs',
                val: isLiveUnavailable ? 'No Input' : '4/4 GPIO Active',
                ok: !isLiveUnavailable
              },
              {
                label: 'Gate Motor Output',
                val: isLiveUnavailable ? 'Offline' : effectiveGateState,
                ok: !isLiveUnavailable
              },
              {
                label: 'Buzzer Output',
                val: isLiveUnavailable ? 'Offline' : effectiveBuzzer ? 'HIGH (ON)' : 'LOW (OFF)',
                ok: !isLiveUnavailable
              },
              {
                label: 'Last Update',
                val: isLiveUnavailable ? 'Never' : eventLogs[0]?.time || 'Just now',
                ok: !isLiveUnavailable
              }
            ].map((item) => (
              <div
                key={item.label}
                className={`p-3.5 rounded-xl border ${
                  item.ok ? 'bg-emerald-50/70 border-emerald-200' : 'bg-red-50/70 border-red-200'
                }`}
              >
                <div className="text-[11px] font-semibold text-slate-600">{item.label}</div>
                <div className={`text-xs font-extrabold mt-1 ${item.ok ? 'text-emerald-800' : 'text-red-700'}`}>
                  {item.val}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. AI CAMERA-BASED TRAFFIC VIOLATION DETECTION */}
      <section id="camera" className="py-14 px-4 sm:px-6 lg:px-8 bg-blue-50/50 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Computer Vision Enforcement</span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                Smart Camera – Railway Gate Violation Detection
              </h2>
              <p className="text-sm text-slate-600 mt-1 max-w-2xl">
                When the railway gate is closed, the trackside AI vision module monitors the barrier zone to detect bikers or vehicles illegally ducking beneath the closed gate.
              </p>
            </div>

            <button
              onClick={runViolationScenario}
              disabled={isSimulatingViolation}
              className="self-start lg:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition"
            >
              <Camera className="w-4 h-4" />
              {isSimulatingViolation ? 'Simulating Violation Capture...' : 'Simulate Gate Violation Event'}
            </button>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Live Camera Feed Placeholder & 6-Step Detection Workflow */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-blue-600" />
                  Trackside AI Camera Feed (Simulated)
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    isLiveUnavailable ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {isLiveUnavailable ? 'OFFLINE' : 'ONLINE'}
                </span>
              </div>

              {/* Camera Viewport Illustration */}
              <div className="relative h-52 rounded-xl bg-slate-900 text-white p-4 flex flex-col justify-between overflow-hidden">
                <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono">
                  <span>CAM-01 • LC-104 WEST</span>
                  <span>{new Date().toISOString().split('T')[0]}</span>
                </div>

                {/* Simulated Bounding Box Overlay */}
                <div className="my-auto mx-auto text-center">
                  {violationSimStep > 0 ? (
                    <div className="px-4 py-3 rounded-lg border-2 border-red-500 bg-red-500/20 animate-pulse">
                      <div className="text-xs font-extrabold text-red-300 uppercase">
                        VIOLATION ALERT: BIKER UNDER CLOSED GATE
                      </div>
                      <div className="text-sm font-mono font-bold text-white mt-1">
                        PLATE: RJ-14-XM-9042 [SIM]
                      </div>
                    </div>
                  ) : (
                    <div className="px-4 py-3 rounded-lg border border-dashed border-slate-600 text-slate-300 text-xs">
                      Monitoring Closed-Gate Zone — Click "Simulate Gate Violation Event" to test AI capture
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
                  <span>Gate State: {effectiveGateState}</span>
                  <span>Challan: {violationSimStep >= 5 ? 'Pending Verification' : 'Standby'}</span>
                </div>
              </div>

              {/* 6-Step Violation Pipeline */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-700 mb-2">6-Step Automated Violation Pipeline:</div>
                {[
                  '1. Camera detects vehicle crossing closed barrier zone',
                  '2. AI vision model classifies unauthorized gate violation',
                  '3. High-resolution timestamped vehicle snapshot captured',
                  '4. Automatic Number Plate Recognition (ANPR) attempted',
                  '5. Simulated violation evidence record generated',
                  '6. Challan status marked Pending / Submitted for review'
                ].map((label, idx) => {
                  const active = violationSimStep >= idx + 1;
                  return (
                    <div
                      key={label}
                      className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between border ${
                        active
                          ? 'bg-red-50 border-red-200 text-red-900 font-semibold'
                          : 'bg-slate-50 border-slate-100 text-slate-600'
                      }`}
                    >
                      <span>{label}</span>
                      {active && <CheckCircle2 className="w-4 h-4 text-red-600 shrink-0" />}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sample Violation History Table & Privacy Notice */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-slate-900">Sample Violation History (Simulated Records)</h3>
                  <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 text-[11px] font-bold">
                    DEMO / SIMULATED DATA
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <th className="py-2.5 px-3 font-bold">Record ID</th>
                        <th className="py-2.5 px-3 font-bold">Date & Time</th>
                        <th className="py-2.5 px-3 font-bold">Vehicle</th>
                        <th className="py-2.5 px-3 font-bold">ANPR Plate</th>
                        <th className="py-2.5 px-3 font-bold">Challan Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {violations.map((v) => (
                        <tr key={v.id} className="hover:bg-blue-50/40">
                          <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{v.id}</td>
                          <td className="py-2.5 px-3 text-slate-600">{v.timestamp}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-800">{v.vehicleType}</td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">{v.plate}</td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold text-[11px]">
                              {v.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Legal & Privacy Disclaimer */}
              <div className="mt-6 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-blue-600" />
                  Enforcement & Data Privacy Consideration
                </div>
                <p>
                  All violation logs and plate numbers shown above are <strong>simulated demonstration records</strong>. No legal traffic challan is issued without authorized integration with official government traffic enforcement portals, human verification, and compliance with applicable vehicle data privacy regulations.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. SPECIAL FEATURE – AMBULANCE PRIORITY SMART EMERGENCY ROUTE ASSISTANCE */}
      <section id="ambulance" className="py-14 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto">
          <div className="bg-gradient-to-r from-red-600 to-blue-700 rounded-2xl p-6 sm:p-8 text-white shadow-lg mb-8">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold uppercase tracking-wider">
                  <Siren className="w-4 h-4" />
                  Life-Saving Emergency Navigation Support
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  AMBULANCE PRIORITY – SMART EMERGENCY ROUTE ASSISTANCE
                </h2>
                <p className="text-sm text-blue-50 leading-relaxed">
                  Helps ambulance drivers check live railway crossing states ahead of time and select unobstructed alternative routes or flyovers—without ever compromising railway safety.
                </p>
              </div>

              <button
                onClick={handleCheckMyRoute}
                disabled={ambulanceStatus.locating}
                className="self-start lg:self-center inline-flex items-center gap-2.5 px-6 py-4 rounded-xl bg-white hover:bg-red-50 text-red-700 font-extrabold text-sm shadow-md transition shrink-0"
              >
                <Navigation className="w-5 h-5" />
                {ambulanceStatus.locating ? 'Checking GPS & Crossings...' : 'CHECK MY ROUTE'}
              </button>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Interactive Ambulance & Crossing Map */}
            <div className="lg:col-span-7 bg-slate-50 rounded-2xl border border-slate-200 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-red-600" />
                  Interactive Emergency Crossing Map ({systemMode === 'DEMO' ? 'Simulated GPS' : 'Live Mode'})
                </span>
                <span className="text-xs font-mono text-slate-600">
                  Ambulance GPS: {ambulanceStatus.lat}, {ambulanceStatus.lng}
                </span>
              </div>

              {/* Stylized Interactive SVG City / Track Map */}
              <div className="relative h-80 rounded-xl bg-sky-50 border border-slate-300 overflow-hidden">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  {/* Railway Track Line */}
                  <line x1="0" y1="70" x2="100" y2="20" stroke="#475569" strokeWidth="1.6" strokeDasharray="2,1" />
                  <text x="6" y="64" fontSize="3" fill="#334155" fontWeight="bold">
                    MAIN RAILWAY LINE
                  </text>

                  {/* Route A: Direct through LC-104 */}
                  <polyline
                    points="18,80 46,46 84,22"
                    fill="none"
                    stroke={ambulanceStatus.selectedRoute === 'A' ? '#2563eb' : '#94a3b8'}
                    strokeWidth={ambulanceStatus.selectedRoute === 'A' ? '2.2' : '1.2'}
                  />

                  {/* Route B: Alternative via LC-105 */}
                  <polyline
                    points="18,80 32,34 64,26 84,22"
                    fill="none"
                    stroke={ambulanceStatus.selectedRoute === 'B' ? '#059669' : '#94a3b8'}
                    strokeWidth={ambulanceStatus.selectedRoute === 'B' ? '2.2' : '1.2'}
                    strokeDasharray="3,1.5"
                  />

                  {/* Route C: Emergency Flyover NH-48 */}
                  <polyline
                    points="18,80 68,74 84,22"
                    fill="none"
                    stroke={ambulanceStatus.selectedRoute === 'C' ? '#d97706' : '#94a3b8'}
                    strokeWidth={ambulanceStatus.selectedRoute === 'C' ? '2.2' : '1.2'}
                  />

                  {/* Ambulance Origin */}
                  <circle cx="18" cy="80" r="3.5" fill="#dc2626" stroke="#ffffff" strokeWidth="1" />
                  <text x="10" y="88" fontSize="3.2" fill="#991b1b" fontWeight="bold">
                    AMBULANCE
                  </text>

                  {/* Hospital Destination */}
                  <circle cx="84" cy="22" r="3.5" fill="#0284c7" stroke="#ffffff" strokeWidth="1" />
                  <text x="72" y="16" fontSize="3.2" fill="#075985" fontWeight="bold">
                    CITY HOSPITAL
                  </text>
                </svg>

                {/* Clickable Crossing Pins Overlaid */}
                {CROSSINGS_DATA.map((c) => {
                  const st = getCrossingGateStatus(c);
                  const isClosed = st === 'CLOSED' || st === 'CLOSING';
                  return (
                    <button
                      key={c.id}
                      onClick={() => setAmbulanceStatus((prev) => ({ ...prev, selectedCrossingId: c.id }))}
                      style={{ left: `${c.coords.x}%`, top: `${c.coords.y}%` }}
                      className={`-translate-x-1/2 -translate-y-1/2 absolute px-2 py-1 rounded-lg text-[10px] font-extrabold shadow border transition ${
                        isClosed
                          ? 'bg-red-600 text-white border-white'
                          : st === 'LIVE DATA UNAVAILABLE'
                          ? 'bg-slate-700 text-white border-white'
                          : 'bg-emerald-600 text-white border-white'
                      }`}
                    >
                      {c.id}: {st}
                    </button>
                  );
                })}
              </div>

              {/* Selected Crossing Detailed Telemetry Card */}
              {(() => {
                const sel = CROSSINGS_DATA.find((c) => c.id === ambulanceStatus.selectedCrossingId) || CROSSINGS_DATA[0];
                const st = getCrossingGateStatus(sel);
                return (
                  <div className="mt-4 bg-white rounded-xl p-4 border border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900">{sel.name}</h4>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          st === 'CLOSED' || st === 'CLOSING'
                            ? 'bg-red-100 text-red-800'
                            : st === 'LIVE DATA UNAVAILABLE'
                            ? 'bg-slate-200 text-slate-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        Gate: {st}
                      </span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2 mt-3 text-xs text-slate-600">
                      <div>
                        <strong>Train Status:</strong> {isLiveUnavailable ? 'LIVE DATA UNAVAILABLE' : sel.etaTrain}
                      </div>
                      <div>
                        <strong>Est. Reopening:</strong> {isLiveUnavailable ? 'Unavailable' : sel.estReopen}
                      </div>
                      <div>
                        <strong>Data Source:</strong> {sel.source}
                      </div>
                      <div>
                        <strong>Confidence:</strong> {sel.confidence}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Route Comparison Panel & Safety Rules */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h3 className="text-base font-bold text-slate-900">Advisory Route Comparison Panel</h3>
                <p className="text-xs text-slate-600">
                  Select a route to inspect crossing status and launch turn-by-turn navigation.
                </p>

                {[
                  {
                    id: 'A',
                    name: 'Route A – Current Direct Route',
                    via: 'Via Level Crossing LC-104',
                    eta: isLiveUnavailable ? 'ETA Unavailable' : effectiveGateState === 'CLOSED' ? '14 mins (+6m gate delay)' : '8 mins',
                    crossingStatus: getCrossingGateStatus(CROSSINGS_DATA[0]),
                    recommended: !isLiveUnavailable && effectiveGateState === 'OPEN'
                  },
                  {
                    id: 'B',
                    name: 'Route B – Alternative Crossing Route',
                    via: 'Via Level Crossing LC-105 (Clear)',
                    eta: isLiveUnavailable ? 'ETA Unavailable' : '10 mins (No delay)',
                    crossingStatus: getCrossingGateStatus(CROSSINGS_DATA[1]),
                    recommended: !isLiveUnavailable && effectiveGateState !== 'OPEN'
                  },
                  {
                    id: 'C',
                    name: 'Route C – Emergency Overbridge Route',
                    via: 'Via NH-48 Grade-Separated Flyover',
                    eta: '11 mins (Zero railway crossing)',
                    crossingStatus: 'ALWAYS OPEN (OVERBRIDGE)',
                    recommended: isLiveUnavailable
                  }
                ].map((route) => {
                  const selected = ambulanceStatus.selectedRoute === route.id;
                  return (
                    <div
                      key={route.id}
                      onClick={() => setAmbulanceStatus((prev) => ({ ...prev, selectedRoute: route.id }))}
                      className={`p-3.5 rounded-xl border cursor-pointer transition ${
                        selected ? 'bg-blue-50 border-blue-500 shadow-sm' : 'bg-slate-50 border-slate-200 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900">{route.name}</span>
                        {route.recommended && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                            RECOMMENDED
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 mt-1">{route.via}</div>
                      <div className="flex items-center justify-between mt-2 text-xs font-semibold">
                        <span className="text-blue-700">{route.eta}</span>
                        <span className="text-slate-700">{route.crossingStatus}</span>
                      </div>
                    </div>
                  );
                })}

                <a
                  href={`https://www.google.com/maps/dir/?api=1&origin=${ambulanceStatus.lat},${ambulanceStatus.lng}&destination=26.9280,75.8180&travelmode=driving`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open Selected Route ({ambulanceStatus.selectedRoute}) in Google Maps
                </a>
              </div>

              {/* Mandatory Railway Safety Guardrails */}
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-950 space-y-1.5">
                <div className="font-extrabold flex items-center gap-1.5 text-red-800">
                  <ShieldAlert className="w-4 h-4" />
                  Strict Railway Safety & Advisory Rules
                </div>
                <ul className="list-disc pl-4 space-y-1 text-red-900">
                  <li>Route guidance is strictly <strong>advisory</strong> and never overrides railway safety signals or closed barriers.</li>
                  <li>This system <strong>never automatically opens or holds railway gates</strong> for an approaching ambulance when a train is inbound.</li>
                  <li>ESP32 point-sensor data alone cannot guarantee exact train arrival or gate reopening times without verified railway interlocking feeds.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10. HOW IT WORKS – 10-STEP VISUAL FLOWCHART */}
      <section id="how-it-works" className="py-14 px-4 sm:px-6 lg:px-8 bg-blue-50/50 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">End-to-End Operation</span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">How the System Works</h2>
            <p className="text-sm text-slate-600 mt-1">
              A simple 10-step workflow from train detection to automated gate control, violation enforcement, and ambulance route updates.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { step: 1, title: 'Train Approaches', desc: 'Train enters the outer railway monitoring corridor.' },
              { step: 2, title: 'Sensors Detect Train', desc: 'Sensors 1 & 2 verify train presence and travel direction.' },
              { step: 3, title: 'ESP32 Receives Signals', desc: 'Microcontroller processes real-time sensor interrupts.' },
              { step: 4, title: 'Buzzer Alerts Public', desc: 'Audible buzzer and warning lights alert road users.' },
              { step: 5, title: 'Gate Closes Automatically', desc: 'Motorized barrier lowers smoothly to block road traffic.' },
              { step: 6, title: 'Camera Monitors Crossing', desc: 'AI vision watches for bikers crossing beneath closed gate.' },
              { step: 7, title: 'Train Passes Safely', desc: 'Train clears the road intersection without conflict.' },
              { step: 8, title: 'Departure Confirmed', desc: 'Sensors 3 & 4 confirm the last coach has cleared.' },
              { step: 9, title: 'Gate Opens Again', desc: 'ESP32 raises barrier arms and restores road traffic.' },
              { step: 10, title: 'Ambulance Map Updates', desc: 'Crossing status updates live for emergency route planning.' }
            ].map((item) => (
              <div key={item.step} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm relative">
                <div className="w-7 h-7 rounded-lg bg-blue-600 text-white text-xs font-extrabold flex items-center justify-center mb-3">
                  {item.step}
                </div>
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 11. ABOUT THE PROJECT */}
      <section id="about" className="py-14 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-3xl mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Engineering Overview</span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">About the Project</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <div className="p-6 rounded-2xl bg-red-50/70 border border-red-200">
              <h3 className="text-base font-extrabold text-red-900 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                The Problem
              </h3>
              <p className="text-sm text-slate-700 mt-2 leading-relaxed">
                Manual railway gate operation relies on human communication and reaction time, leaving room for delays or error. Additionally, impatient bikers frequently duck under closed barriers, and ambulances lose critical minutes when unexpectedly blocked at closed level crossings.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-emerald-50/70 border border-emerald-200">
              <h3 className="text-base font-extrabold text-emerald-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                Our Solution
              </h3>
              <p className="text-sm text-slate-700 mt-2 leading-relaxed">
                An integrated IoT and Edge-AI railway crossing platform powered by ESP32 and four track sensors that automates barrier control, logs illegal under-gate crossings via computer vision, and provides real-time crossing status to ambulance drivers for faster emergency routing.
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Core Technologies */}
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200">
              <h3 className="text-base font-bold text-slate-900 mb-3">Core Technologies Used</h3>
              <div className="flex flex-wrap gap-2">
                {[
                  'ESP32 Microcontroller',
                  'IoT Telemetry',
                  '4-Sensor Track Array',
                  'GPS Location Tracking',
                  'Trackside Vision Camera',
                  'AI Vehicle & ANPR Detection',
                  'React & Tailwind Dashboard',
                  'Real-Time WebSocket / API Ready'
                ].map((tech) => (
                  <span
                    key={tech}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-blue-800 shadow-sm"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            {/* Key Benefits */}
            <div className="p-6 rounded-2xl bg-blue-50/60 border border-blue-200">
              <h3 className="text-base font-bold text-slate-900 mb-3">Key Infrastructure Benefits</h3>
              <ul className="grid sm:grid-cols-2 gap-2 text-xs text-slate-700 font-medium">
                {[
                  'Improved railway crossing safety & awareness',
                  'Automated multi-sensor train monitoring',
                  'Reduced manual gate operation latency',
                  'AI-assisted traffic violation documentation',
                  'Emergency route awareness for ambulances',
                  'Scalable smart transportation architecture'
                ].map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-slate-900 text-slate-300 py-8 px-4 sm:px-6 lg:px-8 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Train className="w-4 h-4 text-blue-400" />
            <span className="font-bold text-white">Smart Railway Gate Automation System</span>
          </div>
          <p className="text-slate-400 text-center sm:text-right">
            Engineering Project Prototype • Educational Demonstration & IoT Telemetry Platform
          </p>
        </div>
      </footer>
    </div>
  );
}
