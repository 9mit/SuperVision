import React, { useCallback, useEffect, useRef, useState } from 'react'
import './StudentPortal.css'

const WEBSOCKET_URL = 'ws://localhost:8000/ws/student'
const STREAM_INTERVAL = 100
const IMAGE_QUALITY = 0.7

const StatusIndicator = ({ label, value, color }) => (
  <div className="status-item">
    <span className="status-label">{label}:</span>
    <span className="status-value" style={{ color: color || 'inherit' }}>
      {value}
    </span>
  </div>
)

const StudentPortal = () => {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const wsRef = useRef(null)
  const streamIntervalRef = useRef(null)

  const [isStreaming, setIsStreaming] = useState(false)
  const [connectionState, setConnectionState] = useState('disconnected')
  const [metrics, setMetrics] = useState({
    emotion: '-',
    faceDetected: false,
    engagementLevel: 'waiting'
  })

  const getStatusColor = useCallback((level) => {
    const colors = {
      focused: '#4caf50',
      confused: '#ff9800',
      alert: '#f44336',
      neutral: '#9e9e9e',
      waiting: '#9e9e9e'
    }
    return colors[level] || colors.neutral
  }, [])

  const captureFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || wsRef.current?.readyState !== WebSocket.OPEN) return

    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')

    if (video.videoWidth === 0 || video.videoHeight === 0) return

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    ctx.drawImage(video, 0, 0)

    const frame = canvas.toDataURL('image/jpeg', IMAGE_QUALITY).split(',')[1]
    wsRef.current.send(JSON.stringify({ type: 'frame', data: frame }))
  }, [])

  const startStreaming = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' }
      })

      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }

      wsRef.current = new WebSocket(WEBSOCKET_URL)

      wsRef.current.onopen = () => {
        setConnectionState('connected')
        setIsStreaming(true)
        streamIntervalRef.current = setInterval(captureFrame, STREAM_INTERVAL)
      }

      wsRef.current.onmessage = (event) => {
        const { type, data } = JSON.parse(event.data)
        if (type === 'status') {
          setMetrics({
            emotion: data.emotion || '-',
            faceDetected: data.face_detected || false,
            engagementLevel: data.engagement_level || 'neutral'
          })
        }
      }

      wsRef.current.onerror = () => setConnectionState('error')

      wsRef.current.onclose = () => {
        setConnectionState('disconnected')
        setIsStreaming(false)
        if (streamIntervalRef.current) clearInterval(streamIntervalRef.current)
      }

    } catch (err) {
      console.error(err)
      alert('Camera access denied or unavailable')
    }
  }, [captureFrame])

  const stopStreaming = useCallback(() => {
    setIsStreaming(false)
    if (streamIntervalRef.current) {
      clearInterval(streamIntervalRef.current)
      streamIntervalRef.current = null
    }

    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(track => track.stop())
      videoRef.current.srcObject = null
    }

    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    setConnectionState('disconnected')
  }, [])

  useEffect(() => () => stopStreaming(), [stopStreaming])

  return (
    <div className="student-portal">
      <div className="portal-container">
        <h1>Student Portal</h1>

        <div className={`connection-status ${connectionState}`}>
          {connectionState === 'connected' ? '✓ Connected' :
            connectionState === 'error' ? '✗ Connection Error' :
              '○ Disconnected'}
        </div>

        <div className="video-container">
          <video ref={videoRef} autoPlay playsInline muted className="video-element" />
          <canvas ref={canvasRef} style={{ display: 'none' }} />
        </div>

        <div className="controls">
          <button
            onClick={startStreaming}
            disabled={isStreaming}
            className="btn btn-primary"
          >
            Start Streaming
          </button>
          <button
            onClick={stopStreaming}
            disabled={!isStreaming}
            className="btn btn-secondary"
          >
            Stop Streaming
          </button>
        </div>

        <div className="status-panel">
          <StatusIndicator
            label="Status"
            value={metrics.engagementLevel.toUpperCase()}
            color={getStatusColor(metrics.engagementLevel)}
          />
          <StatusIndicator label="Emotion" value={metrics.emotion} />
          <StatusIndicator label="Face Detected" value={metrics.faceDetected ? 'Yes' : 'No'} />
        </div>
      </div>
    </div>
  )
}

export default StudentPortal
