import { RocketComponentInfo, SensorSpec } from '../types/mission';

export const SENSOR_SPECS: SensorSpec[] = [
  {
    id: 'temperature',
    name: 'Atmospheric Temperature',
    shortName: 'Temp',
    model: 'PT1000-Aero Dual RTD Array',
    unit: '°C',
    measurementPrinciple: 'Platinum resistance thermometry with radiation-shielded airflow shroud',
    range: '-80 °C to +60 °C',
    accuracy: '±0.15 °C',
    massGrams: 85,
    powerMw: 140,
    bus: 'SPI',
    bayPosition: 'Upper Payload Port A (Ram-Air Shielded)',
    defaultIntervalSec: 1,
    dataBytesPerSample: 8,
    accentColor: '#22d3ee',
    description:
      'Measures vertical ambient air temperature across tropospheric cooling and stratospheric ozone warming layers.',
  },
  {
    id: 'pressure',
    name: 'Atmospheric Pressure',
    shortName: 'Pressure',
    model: 'MS5611-Strat MEMS Barometer',
    unit: 'hPa',
    measurementPrinciple: 'Piezoresistive silicon diaphragm with 24-bit ADC temperature compensation',
    range: '0.5 hPa to 1100 hPa',
    accuracy: '±0.8 hPa',
    massGrams: 62,
    powerMw: 95,
    bus: 'I2C',
    bayPosition: 'Static Pressure Manifold Ring',
    defaultIntervalSec: 1,
    dataBytesPerSample: 8,
    accentColor: '#38bdf8',
    description:
      'Tracks exponential barometric decay with altitude for atmospheric density estimation and pressure-altitude cross-checking.',
  },
  {
    id: 'humidity',
    name: 'Relative Humidity',
    shortName: 'Humidity',
    model: 'SHT45-Aero Capacitive Hygrometer',
    unit: '% RH',
    measurementPrinciple: 'Thin-film polymer dielectric capacitance shift with rapid thermal recovery',
    range: '0 % to 100 % RH',
    accuracy: '±1.2 % RH',
    massGrams: 54,
    powerMw: 75,
    bus: 'I2C',
    bayPosition: 'Upper Payload Port B (Ventilated Duct)',
    defaultIntervalSec: 1,
    dataBytesPerSample: 6,
    accentColor: '#34d399',
    description:
      'Monitors water vapor distribution in the planetary boundary layer and identifies the dry tropopause transition.',
  },
  {
    id: 'airQuality',
    name: 'Air Quality & Particulates',
    shortName: 'Air Quality',
    model: 'OPC-N3 Laser Aerosol & VOC Cell',
    unit: 'AQI',
    secondaryUnit: 'µg/m³ PM2.5',
    measurementPrinciple: 'Laser light-scattering optical particle counter with metal-oxide VOC cell',
    range: '0 – 500 AQI (0.3 – 10 µm)',
    accuracy: '±8 %',
    massGrams: 195,
    powerMw: 420,
    bus: 'UART',
    bayPosition: 'Mid Payload Intake Chamber',
    defaultIntervalSec: 2,
    dataBytesPerSample: 16,
    accentColor: '#fb923c',
    description:
      'Profiles boundary-layer aerosols, fine particulate matter (PM2.5), and trace volatile compounds during lower ascent and recovery.',
  },
  {
    id: 'uvIntensity',
    name: 'UV Solar Radiance',
    shortName: 'UV Index',
    model: 'SiC-UVB280 Photodiode Radiometer',
    unit: 'UV Index',
    secondaryUnit: 'W/m²',
    measurementPrinciple: 'Wide-bandgap silicon carbide photodiode with quartz cosine diffuser window',
    range: '0 – 35 UV Index',
    accuracy: '±3 %',
    massGrams: 92,
    powerMw: 110,
    bus: 'ADC',
    bayPosition: 'Payload External Quartz Viewport',
    defaultIntervalSec: 1,
    dataBytesPerSample: 8,
    accentColor: '#f59e0b',
    description:
      'Captures ultraviolet irradiance growth as the conceptual payload rises above UV-absorbing ozone strata.',
  },
  {
    id: 'altitude',
    name: 'Fused Altitude Altimeter',
    shortName: 'Altitude',
    model: 'GNSS-Baro Kalman Altimeter',
    unit: 'km',
    secondaryUnit: 'm',
    measurementPrinciple: 'Conceptual multi-constellation GNSS vertical solution fused with barometric pressure',
    range: '0 m to 80,000 m',
    accuracy: '±12 m',
    massGrams: 118,
    powerMw: 310,
    bus: 'UART',
    bayPosition: 'Avionics / Payload Interface Bulkhead',
    defaultIntervalSec: 0.5,
    dataBytesPerSample: 12,
    accentColor: '#60a5fa',
    description:
      'Provides continuous vertical reference coordinates to align every environmental sample with its atmospheric layer.',
  },
  {
    id: 'acceleration',
    name: '3-Axis Inertial Accelerometer',
    shortName: 'Accel',
    model: 'IMU-6D MEMS Inertial Unit',
    unit: 'G',
    measurementPrinciple: 'Tri-axial capacitive MEMS proof-mass acceleration sensing',
    range: '±16 G',
    accuracy: '±0.02 G',
    massGrams: 68,
    powerMw: 165,
    bus: 'SPI',
    bayPosition: 'Centerline Avionics Vibration-Isolated Mount',
    defaultIntervalSec: 0.5,
    dataBytesPerSample: 12,
    accentColor: '#f97316',
    description:
      'Detects conceptual flight phase transitions including ascent, low-G apogee coasting, atmospheric drag, and canopy deployment.',
  },
];

export const ROCKET_COMPONENTS: RocketComponentInfo[] = [
  {
    id: 'noseCone',
    name: 'Nose Cone Fairing',
    zoneLabel: 'Section 01 · Forward Aerodynamic Shroud',
    material: 'Filament-Wound Fiberglass Composite (RF-Transparent)',
    massEstimateKg: 2.1,
    dimensions: 'Length 0.68 m · Base Ø 0.22 m (Von Kármán Ogive)',
    educationalRole:
      'Minimizes aerodynamic drag during conceptual ascent while remaining radio-transparent for internal GNSS and telemetry antennas.',
    highlights: [
      'Low-drag ogive profile suited for atmospheric sounding vehicles',
      'Thermal protective gelcoat shielding forward instrumentation',
      'Quick-release educational inspection collar for lab assembly',
    ],
    cameraTargetY: 3.1,
    cameraDistance: 3.4,
  },
  {
    id: 'payloadCompartment',
    name: 'Environmental Payload Compartment',
    zoneLabel: 'Section 02 · Scientific Experiment Bay',
    material: 'CNC-Machined 6061-T6 Aluminum Frame with Ventilated Ports',
    massEstimateKg: 3.4,
    dimensions: 'Length 0.82 m · Ø 0.22 m · Modular 3-Tier Deck',
    educationalRole:
      'Houses the removable environmental instrument sled with calibrated static pressure ports, airflow baffles, and an external UV optical window.',
    highlights: [
      'Modular aluminum sled supporting rapid university sensor swaps',
      'Four radial static-pressure equalization ports around the airframe',
      'Acoustic and thermal insulation separating electronics from ambient probes',
    ],
    cameraTargetY: 1.75,
    cameraDistance: 3.1,
  },
  {
    id: 'sensorModule',
    name: 'Multi-Probe Sensor Module',
    zoneLabel: 'Section 03 · Active Atmospheric Array',
    material: 'Anodized Instrument Ring · Quartz & PTFE Shrouds',
    massEstimateKg: 0.67,
    dimensions: 'Ø 0.19 m Instrument Ring · 7 Integrated Channels',
    educationalRole:
      'Collects synchronized temperature, barometric pressure, humidity, particulate air quality, and UV irradiance measurements throughout the flight profile.',
    highlights: [
      'Radiation-shielded dual RTD temperature probes prevent solar heating bias',
      'Quartz cosine window provides unobstructed upper-atmosphere UV sampling',
      'Standardized I2C/SPI/UART sensor bus for educational telemetry logging',
    ],
    cameraTargetY: 1.68,
    cameraDistance: 2.5,
  },
  {
    id: 'avionicsCompartment',
    name: 'Avionics & Telemetry Compartment',
    zoneLabel: 'Section 04 · Flight Computer & Downlink Bay',
    material: 'Carbon-Reinforced Bulkhead & EMI-Shielded Enclosure',
    massEstimateKg: 2.6,
    dimensions: 'Length 0.64 m · Ø 0.22 m',
    educationalRole:
      'Runs the conceptual onboard microcontroller, timestamping sensor frames, storing redundant onboard flight logs, and streaming S-band telemetry packets to the ground station.',
    highlights: [
      'Dual-redundant microSD flight data recorder for post-recovery verification',
      'Conceptual 2.24 GHz S-band transceiver and patch antenna array',
      'LiFePO4 regulated power distribution bus (5 V / 3.3 V instrument rails)',
    ],
    cameraTargetY: 0.45,
    cameraDistance: 3.2,
  },
  {
    id: 'recoverySystem',
    name: 'Recovery System Bay',
    zoneLabel: 'Section 05 · Parachute & Beacon Canister',
    material: 'Ripstop Nylon Canopies · Kevlar Shock Harness',
    massEstimateKg: 2.3,
    dimensions: 'Length 0.58 m · Dual-Deployment Concept',
    educationalRole:
      'Ensures safe, slow descent of the environmental sensor payload after apogee profiling so hardware and high-resolution onboard logs can be recovered.',
    highlights: [
      'Conceptual drogue canopy stabilizes high-altitude descent',
      'Main parachute opens at ~5.2 km simulated altitude for soft touchdown',
      'Integrated GPS recovery beacon aids field retrieval teams',
    ],
    cameraTargetY: -0.75,
    cameraDistance: 3.2,
  },
  {
    id: 'structuralBody',
    name: 'Structural Airframe & Stabilizer Fins',
    zoneLabel: 'Section 06 · Conceptual Lower Airframe',
    material: '2024-T3 Aerospace Aluminum Tube & Composite Fins',
    massEstimateKg: 5.8,
    dimensions: 'Length 1.55 m · 4 Swept Aerodynamic Fins',
    educationalRole:
      'Provides structural stiffness and passive aerodynamic stability along the simulated ascent corridor. Conceptual educational representation only—no propulsion hardware details.',
    highlights: [
      'Four swept trapezoidal fins maintain passive weathercock stability',
      'High-visibility orange/white roll-tracking pattern for optical observation',
      'Educational structural mockup strictly excluding propulsion construction specs',
    ],
    cameraTargetY: -2.25,
    cameraDistance: 3.9,
  },
];

export interface KnowledgeTopic {
  id: string;
  title: string;
  subtitle: string;
  readingTime: string;
  summary: string;
  keyPoints: { heading: string; detail: string }[];
  calloutTitle: string;
  calloutText: string;
  diagramType:
    | 'sounding-rocket'
    | 'environmental-payload'
    | 'atmospheric-sensors'
    | 'telemetry-link'
    | 'atmospheric-layers'
    | 'scientific-pipeline';
}

export const KNOWLEDGE_TOPICS: KnowledgeTopic[] = [
  {
    id: 'sounding-rocket',
    title: 'What is a Sounding Rocket?',
    subtitle: 'Sub-orbital research vehicles for vertical atmospheric and space science',
    readingTime: '4 min concept',
    summary:
      'A sounding rocket is an uncrewed, sub-orbital research vehicle designed to carry scientific instruments along a steep parabolic trajectory into regions of the upper atmosphere that are too high for weather balloons (~35 km ceiling) yet too low for orbiting satellites (>160 km). The term "sounding" comes from the nautical practice of measuring depth—here, vertically probing the atmosphere.',
    keyPoints: [
      {
        heading: 'Sub-Orbital Parabolic Flight',
        detail:
          'Unlike orbital launch vehicles that accelerate sideways to ~7.8 km/s, sounding rockets travel mostly vertically, spending several minutes sampling upper atmospheric layers before descending under parachute recovery.',
      },
      {
        heading: 'Rapid University & Lab Access',
        detail:
          'Because missions are compact and recoverable, universities and atmospheric institutes use sounding rockets to validate new environmental sensors and train aerospace engineers.',
      },
      {
        heading: 'Conceptual Educational Focus',
        detail:
          'In AEROSENSE AI, the vehicle trajectory is mathematically modeled strictly as an educational platform for studying atmospheric profiles, sensor design, and ground telemetry.',
      },
    ],
    calloutTitle: 'Why Balloons and Satellites Cannot Replace Sounding Rockets',
    calloutText:
      'The altitude corridor between 35 km and 150 km—often nicknamed the "ignorosphere"—lies above balloon burst altitudes and below sustainable satellite orbits. Sounding rockets provide direct in-situ measurements through this vertical slice.',
    diagramType: 'sounding-rocket',
  },
  {
    id: 'environmental-payload',
    title: 'What is an Environmental Payload?',
    subtitle: 'Self-contained scientific instrument bays engineered for extreme gradients',
    readingTime: '3 min concept',
    summary:
      'An environmental payload is the modular scientific package mounted inside a sounding rocket’s forward bay. It combines physical transducers, signal conditioning circuits, power regulation, thermal protection, and a data-handling computer to capture accurate atmospheric readings without interference from vehicle heating or vibration.',
    keyPoints: [
      {
        heading: 'Mass, Power & Volume Budgets',
        detail:
          'Every additional gram reduces peak altitude and every milliwatt shortens battery life. Engineers balance sensor accuracy against strict payload mass and power budgets.',
      },
      {
        heading: 'Sample Conditioning & Exposure',
        detail:
          'Temperature and humidity probes require ram-air radiation shields, barometers connect to flush static ports, and UV radiometers look through quartz windows.',
      },
      {
        heading: 'Recoverable Modular Architecture',
        detail:
          'Standardized mechanical rails and I2C/SPI/UART interfaces allow research teams to swap instruments between missions without redesigning the entire airframe.',
      },
    ],
    calloutTitle: 'Engineering Trade-Offs',
    calloutText:
      'Try Module 7 (Payload Configuration) to toggle sensors and adjust sampling rates—watch how total payload mass, electrical power draw, and downlink bandwidth change in real time.',
    diagramType: 'environmental-payload',
  },
  {
    id: 'atmospheric-sensors',
    title: 'How Do Atmospheric Sensors Work?',
    subtitle: 'Physical transduction principles behind environmental telemetry',
    readingTime: '5 min concept',
    summary:
      'Atmospheric sensors convert physical environmental properties—thermal energy, molecular collisions, moisture absorption, airborne particulates, and ultraviolet photons—into calibrated electrical signals that onboard analog-to-digital converters (ADCs) record as engineering units.',
    keyPoints: [
      {
        heading: 'RTD Temperature Probes',
        detail:
          'Platinum Resistance Temperature Detectors (PT1000) change electrical resistance predictably with temperature, offering linear stability down to -80 °C.',
      },
      {
        heading: 'MEMS Barometric Transducers',
        detail:
          'Micro-machined silicon diaphragms flex under ambient air pressure, altering piezoresistive bridge voltages to resolve pressure drops from 1013 hPa to under 1 hPa.',
      },
      {
        heading: 'Capacitive Hygrometers & Optical Particle Counters',
        detail:
          'Polymer films alter dielectric permittivity as water molecules adsorb, while laser optical chambers measure scattered light pulses from airborne PM2.5 aerosols.',
      },
      {
        heading: 'SiC Ultraviolet Photodiodes',
        detail:
          'Silicon carbide photodiodes respond selectively to UV-A/UV-B wavelengths while rejecting visible sunlight, revealing ozone absorption profiles.',
      },
    ],
    calloutTitle: 'Calibration & Sensor Health',
    calloutText:
      'Before launch, each sensor is calibrated against laboratory reference chambers so onboard firmware can apply offset and slope corrections across wide temperature swings.',
    diagramType: 'atmospheric-sensors',
  },
  {
    id: 'telemetry',
    title: 'What is Telemetry?',
    subtitle: 'Real-time radio transmission of scientific measurements to ground control',
    readingTime: '4 min concept',
    summary:
      'Telemetry (from Greek tele "remote" and metron "measure") is the automated process of sampling sensors onboard a remote vehicle, framing the values into structured digital packets with timestamps and error-checking checksums, and transmitting them over radio waves to a ground receiving station.',
    keyPoints: [
      {
        heading: 'Packet Framing & Checksums',
        detail:
          'Each telemetry packet carries a sequence counter, mission elapsed timestamp, encoded sensor channels, and a CRC checksum so ground software detects corrupted frames.',
      },
      {
        heading: 'RF Link Budget (RSSI & SNR)',
        detail:
          'As slant range increases toward apogee, free-space path loss weakens Received Signal Strength (RSSI). Engineers track Signal-to-Noise Ratio (SNR) to guarantee reliable decoding.',
      },
      {
        heading: 'Downlink + Onboard Redundancy',
        detail:
          'Even if temporary antenna nulls cause brief radio packet loss, onboard non-volatile memory preserves the complete high-rate dataset for recovery.',
      },
    ],
    calloutTitle: 'Explore Live Packets',
    calloutText:
      'Open Module 8 (Telemetry Ground Station) while running a simulation to watch packet counters increment, RSSI dip near 50 km apogee, and live JSON frames stream into the log.',
    diagramType: 'telemetry-link',
  },
  {
    id: 'atmospheric-profiling',
    title: 'What is Atmospheric Profiling?',
    subtitle: 'Mapping vertical physical and chemical layers from surface to stratopause',
    readingTime: '4 min concept',
    summary:
      'Atmospheric profiling measures how temperature, pressure, humidity, aerosols, and solar radiation change vertically with altitude. Rather than measuring weather at a single ground station, vertical profiles reveal atmospheric stability, thermal inversions, and ozone energetics.',
    keyPoints: [
      {
        heading: 'Troposphere (0 – 11 km)',
        detail:
          'Contains nearly all weather, moisture, and boundary-layer aerosols. Temperature drops steadily at roughly -6.5 °C per kilometer (standard environmental lapse rate).',
      },
      {
        heading: 'Tropopause (11 – 20 km)',
        detail:
          'A cold thermal boundary (~ -55 °C) where vertical convection slows and relative humidity falls to near-zero levels.',
      },
      {
        heading: 'Stratosphere & Stratopause (20 – 50 km)',
        detail:
          'Ultraviolet solar radiation absorbed by stratospheric ozone warms the air back toward ~ -2 °C near 50 km, creating a stable temperature inversion.',
      },
    ],
    calloutTitle: 'Interactive Altitude Explorer Below',
    calloutText:
      'Use the interactive altitude slider inside this module to probe ISA temperature, pressure, humidity, and UV intensity at any altitude from 0 to 50 km.',
    diagramType: 'atmospheric-layers',
  },
  {
    id: 'scientific-measurements',
    title: 'How Are Scientific Measurements Collected?',
    subtitle: 'From physical sensing to validated atmospheric research datasets',
    readingTime: '4 min concept',
    summary:
      'Collecting reliable aerospace scientific data requires an end-to-end engineering pipeline: synchronized multi-rate sampling, anti-aliasing filtering, time-altitude alignment, real-time ground monitoring, post-flight anomaly screening, and transparent scientific reporting.',
    keyPoints: [
      {
        heading: '1. Synchronized Multi-Rate Sampling',
        detail:
          'Fast-changing dynamics (acceleration, altitude) are sampled at higher rates (e.g., 2 Hz) while slower environmental channels (air quality) sample at lower intervals to conserve power and bandwidth.',
      },
      {
        heading: '2. Ascent vs. Descent Cross-Validation',
        detail:
          'Comparing upward and downward readings at identical altitudes exposes thermal lag, sensor hysteresis, or transient aerodynamic heating artifacts.',
      },
      {
        heading: '3. AI-Assisted Quality Control & Reporting',
        detail:
          'Statistical algorithms and AI models inspect vertical gradients, flag anomalous excursions with confidence scores, and compile reproducible scientific reports.',
      },
    ],
    calloutTitle: 'Complete Research Loop',
    calloutText:
      'Run a full mission in Module 4, inspect phase differences in Module 5, run Gemini AI analysis in Module 6, and export a formatted publication report in Module 10.',
    diagramType: 'scientific-pipeline',
  },
];

export interface KnowledgeQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const KNOWLEDGE_QUIZ: KnowledgeQuizQuestion[] = [
  {
    id: 'q1',
    question: 'Why does atmospheric temperature begin to rise again above ~20 km in the stratosphere?',
    options: [
      'Friction from surface wind currents increases at 30 km',
      'Stratospheric ozone absorbs incoming ultraviolet solar radiation',
      'Relative humidity reaches 100% and releases latent heat',
      'Barometric pressure doubles between 20 km and 45 km',
    ],
    correctIndex: 1,
    explanation:
      'Ozone molecules in the stratosphere absorb energetic UV-B and UV-C solar radiation, converting it to thermal energy and creating the stratospheric temperature inversion.',
  },
  {
    id: 'q2',
    question: 'What is the approximate standard tropospheric temperature lapse rate used in atmospheric modeling?',
    options: ['-1.2 °C per km', '-6.5 °C per km', '-18.0 °C per km', '+4.0 °C per km'],
    correctIndex: 1,
    explanation:
      'Under the International Standard Atmosphere (ISA), tropospheric temperature decreases at approximately 6.5 °C for every kilometer gained up to the tropopause (~11 km).',
  },
  {
    id: 'q3',
    question: 'Why do sounding rocket missions record data onboard in addition to transmitting real-time RF telemetry?',
    options: [
      'Radio waves cannot travel downward through the troposphere',
      'Onboard storage guarantees complete high-rate data recovery if radio signal fades',
      'Ground stations can only receive temperature and not pressure',
      'Parachutes require microSD cards to deploy',
    ],
    correctIndex: 1,
    explanation:
      'Telemetry provides real-time situational awareness, while redundant onboard storage ensures zero gaps if antenna orientation or slant range causes brief packet drops.',
  },
  {
    id: 'q4',
    question: 'Which altitude corridor do sounding rockets uniquely sample in-situ?',
    options: [
      '0 – 2 km only',
      'Above weather balloon ceilings (~35 km) and below orbital satellite altitudes (~160 km)',
      'Geostationary orbit at 35,786 km',
      'Exclusively inside commercial airliner cruise corridors',
    ],
    correctIndex: 1,
    explanation:
      'Weather balloons typically burst near 30–35 km while satellites cannot maintain orbit below ~160 km due to drag, making sounding rockets ideal for direct middle-atmosphere profiling.',
  },
];
