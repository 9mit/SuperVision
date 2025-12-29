import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom'
import StudentPortal from './components/StudentPortal'
import TeacherDashboard from './components/TeacherDashboard'

function App() {
  return (
    <Router>
      <nav style={{ padding: '1rem', backgroundColor: '#f0f2f5', display: 'flex', gap: '20px', justifyContent: 'center' }}>
        <Link to="/" style={{ textDecoration: 'none', color: '#1a73e8', fontWeight: 'bold' }}>Student Portal</Link>
        <Link to="/teacher" style={{ textDecoration: 'none', color: '#1a73e8', fontWeight: 'bold' }}>Teacher Dashboard</Link>
      </nav>
      <Routes>
        <Route path="/" element={<StudentPortal />} />
        <Route path="/teacher" element={<TeacherDashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  )
}

export default App

