# Smart Railway Gate Automation System
### With AI-Based Traffic Violation Detection & Ambulance Emergency Route Assistance

An interactive IoT & Edge-AI smart railway infrastructure monitoring platform built with **React**, **Tailwind CSS**, and **Vite**, designed to integrate with an **ESP32 microcontroller** and a 4-sensor railway crossing setup.

## Features
- **Demo Mode vs. Live Hardware Mode**: Strictly separates simulated demonstration telemetry from real ESP32 WebSocket/API readings.
- **Live System Monitoring Dashboard**: Real-time component health cards for ESP32, Sensors 1–4, Gate Motor, Buzzer, AI Camera, and Ambulance GPS, plus a timestamped event log.
- **11-Step Automatic Gate Simulation**: Interactive step-by-step visualization with Play, Pause, Restart, Reset, and speed controls.
- **Configurable 4-Sensor Track Array**: Editable sensor names, locations, and trigger logic with manual state testing.
- **AI Camera Violation Detection**: Simulated closed-gate biker/vehicle violation capture and ANPR logging workflow.
- **Ambulance Priority – Smart Emergency Route Assistance**: Interactive crossing map, GPS route checker (`CHECK MY ROUTE`), Route A/B/C comparison, and Google Maps navigation launch.

## Quick Start (Local & Vercel Deployment)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run locally:
   ```bash
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   ```
