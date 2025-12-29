# Super Vision - Real-Time Student Monitoring System

A full-stack web application that empowers teachers with real-time "Super Vision" to monitor student engagement and ensure academic integrity during online sessions.

## 🚀 Features

### Student Portal (React)
- **Live Video Capture**: Real-time webcam streaming
- **Minimal UI**: Lightweight interface with minimal distractions
- **Status Feedback**: Real-time engagement and emotion status

### Teacher Dashboard (React)
- **Real-time Monitoring**: WebSocket-based live updates
- **Color-coded Status Indicators**:
  - 🟢 **Green**: Focused/Neutral
  - 🟡 **Yellow**: Confused
  - 🔴 **Red**: Proctor Alert
- **Engagement Timeline**: Chart.js visualization showing engagement levels over time
- **Proctoring Status**: Face detection, gaze tracking, and integrity monitoring

### AI/ML Engine (Python)
- **Gaze Tracking**: Detects if student looks away (Left/Right/Up/Down) for >4 seconds
- **Person Detection**: Flags no face or multiple faces
- **Emotion Detection**: Classifies into three states:
  - **Focused/Neutral**: Normal engagement
  - **Happy/Excited**: Positive engagement
  - **Confused**: Detected through brow furrowing, lack of smile, and head tilt

## 📋 Prerequisites

- Python 3.8 or higher
- Node.js 16 or higher
- npm or yarn

## 🛠️ Installation

### Backend Setup

1. Navigate to the project root:
```bash
pip install -r requirements.txt
```

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
npm install
```

## 🚀 Running the Application

You must run the backend and frontend in separate terminals.

**Terminal 1 - Backend:**
```bash
cd backend
python main.py
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

## 🌐 Access the Application

Once both services are running:

- **Student Portal**: http://localhost:3000/
- **Teacher Dashboard**: http://localhost:3000/teacher
- **Backend API**: http://localhost:8000

## 🏗️ Architecture

The system follows a decoupled Client-Server architecture designed for real-time performance.

```mermaid
graph TD
    User[Student] -->|Webcam Feed| FE[React Frontend]
    FE -->|WebSocket Stream| BE[FastAPI Backend]
    BE -->|Frame Processing| AL[MediaPipe AI/ML Engine]
    AL -->|Inference Status| BE
    BE -->|Live Telemetry| DB[Teacher Dashboard]
    DB -->|Visualization| Teacher[Instructor]
```

### Core Components
1.  **Frontend (Vite + React)**: Handles video capture and efficient frame encoding. Uses `useCallback` and `useMemo` hooks to minimize re-render cycles during high-frequency updates.
2.  **Backend (FastAPI)**: Asynchronous server capable of handling multiple WebSocket connections efficiently.
3.  **AI Pipeline (MediaPipe)**: Runs purely on the CPU for accessibility. Optimizes detection by refining face landmarks (468 points) to calculate gaze vectors and emotion probabilities.

## 🧠 AI/ML Detection Details

### Confusion Detection (Priority)
The system prioritizes confusion detection using:
- **Brow Furrowing**: Measures eyebrow movement patterns
- **Lack of Smile**: Monitors mouth corner positions
- **Head Tilt**: Tracks head orientation relative to face center

A confusion score is calculated, and if 2+ indicators are present, the state is classified as "Confused".

### Gaze Tracking
- Tracks horizontal and vertical gaze direction
- Alerts if student looks away for more than 4 seconds
- Monitors eye position relative to face center, using 3D Vector Math on face landmarks.

### Person Detection
- Detects presence/absence of face
- Flags multiple faces (potential cheating indicator)
- Maintains face detection history

## 📁 Project Structure

```
supervision/
├── backend/
│   └── main.py              # FastAPI backend with CV pipeline
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── StudentPortal.jsx
│   │   │   ├── StudentPortal.css
│   │   │   ├── TeacherDashboard.jsx
│   │   │   └── TeacherDashboard.css
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.js
├── requirements.txt         # Python dependencies
└── README.md               # This file
```

## 🔧 Technology Stack

- **Frontend**: React 18, Vite, React Router, Chart.js
- **Backend**: FastAPI, Python
- **Computer Vision**: MediaPipe, OpenCV
- **Real-time Communication**: WebSockets
- **Visualization**: Chart.js, react-chartjs-2

## 📝 Notes

- The system processes frames at ~10 FPS for optimal performance
- Engagement history is maintained for the last 2 minutes (120 data points)
- Gaze away threshold is set to 4 seconds
- Confusion detection uses a multi-factor approach for accuracy
- WebSocket connections auto-reconnect on disconnect

## 🐛 Troubleshooting

- **Webcam not working**: Check browser permissions for camera access
- **Connection errors**: Ensure backend is running on port 8000
- **Port conflicts**: Change ports in `backend/main.py` (line 210) and `frontend/vite.config.js` (line 7)
- **Module not found**: Run `pip install -r requirements.txt` and `npm install` in frontend directory
