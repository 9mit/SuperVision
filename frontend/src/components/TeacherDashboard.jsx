import React, { useEffect, useState, useRef, useMemo } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler
} from 'chart.js'
import './TeacherDashboard.css'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler)

const WS_URL = 'ws://localhost:8000/ws/teacher'

const COLORS = {
  focused: '#4caf50',
  confused: '#ff9800',
  alert: '#f44336',
  neutral: '#9e9e9e'
}

const LABELS = {
  focused: 'Focused/Neutral',
  confused: 'Confused',
  alert: 'Proctor Alert',
  neutral: 'Neutral'
}

const LEVEL_MAP = {
  neutral: 0,
  focused: 1,
  confused: 2,
  alert: 3
}

const MetricCard = ({ title, metrics }) => (
  <div className="dashboard-card">
    <h2>{title}</h2>
    {metrics.map((m, i) => (
      <div key={i} className="metric">
        <span className="metric-label">{m.label}:</span>
        <span className="metric-value" style={m.style}>
          {m.value}
        </span>
      </div>
    ))}
  </div>
)

const TeacherDashboard = () => {
  const wsRef = useRef(null)
  const [connection, setConnection] = useState('disconnected')
  const [status, setStatus] = useState({
    engagement: 'neutral',
    emotion: '-',
    alert: false
  })
  const [history, setHistory] = useState([])
  const [alertCount, setAlertCount] = useState(0)

  useEffect(() => {
    const connect = () => {
      wsRef.current = new WebSocket(WS_URL)

      wsRef.current.onopen = () => setConnection('connected')

      wsRef.current.onmessage = (e) => {
        const { type, data } = JSON.parse(e.data)
        if (type === 'update') {
          setStatus({
            engagement: data.engagement_level || 'neutral',
            emotion: data.emotion || '-',
            alert: data.alert || false
          })

          if (data.history) setHistory(data.history)
          if (data.alert) setAlertCount(c => c + 1)
        }
      }

      wsRef.current.onerror = () => setConnection('error')

      wsRef.current.onclose = () => {
        setConnection('disconnected')
        setTimeout(connect, 3000)
      }
    }

    connect()
    return () => wsRef.current?.close()
  }, [])

  const chartData = useMemo(() => ({
    labels: history.map(h => new Date(h.timestamp).toLocaleTimeString()),
    datasets: [{
      label: 'Engagement Level',
      data: history.map(h => LEVEL_MAP[h.level] || 0),
      borderColor: COLORS[status.engagement] || COLORS.neutral,
      backgroundColor: (COLORS[status.engagement] || COLORS.neutral) + '20',
      tension: 0.4,
      fill: true,
      pointRadius: 2,
      pointHoverRadius: 4
    }]
  }), [history, status.engagement])

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: {
        beginAtZero: true,
        max: 3,
        ticks: {
          stepSize: 1,
          callback: v => ['', 'Focused', 'Confused', 'Alert'][v] || ''
        }
      }
    },
    plugins: {
      legend: { display: true, position: 'top' },
      title: { display: true, text: 'Engagement Timeline' }
    }
  }

  return (
    <div className="teacher-dashboard">
      <div className="dashboard-header">
        <div className="header-content">
          <h1>Teacher Dashboard</h1>
          <div className="header-status">
            <div
              className="status-indicator"
              style={{ backgroundColor: COLORS[status.engagement] || COLORS.neutral }}
            />
            <span className="status-text">
              {LABELS[status.engagement] || LABELS.neutral}
            </span>
            <span className={`connection-badge ${connection}`}>
              {connection === 'connected' ? 'Connected' : 'Disconnected'}
            </span>
          </div>
        </div>
      </div>

      {status.alert && (
        <div className="alert-panel critical">
          <strong>⚠️ Alert:</strong> Proctoring issue detected
        </div>
      )}

      <div className="dashboard-grid">
        <MetricCard
          title="Current Status"
          metrics={[
            {
              label: 'Engagement Level',
              value: LABELS[status.engagement],
              style: { color: COLORS[status.engagement] }
            },
            { label: 'Emotion', value: status.emotion },
            { label: 'Active Alerts', value: alertCount }
          ]}
        />

        <MetricCard
          title="Proctoring Status"
          metrics={[
            {
              label: 'Face Detection',
              value: status.engagement !== 'alert' ? 'Active' : 'Issue Detected'
            },
            {
              label: 'Gaze Tracking',
              value: status.alert ? 'Looking Away' : 'Normal'
            },
            {
              label: 'Session Status',
              value: connection === 'connected' ? 'Active' : 'Inactive'
            }
          ]}
        />
      </div>

      <div className="chart-container">
        <Line data={chartData} options={chartOptions} />
      </div>
    </div>
  )
}

export default TeacherDashboard
