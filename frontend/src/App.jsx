import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './components/Login.jsx';
import StudentDashboard from './components/StudentDashboard.jsx';
import ExamSession from './components/ExamSession.jsx';
import AdminDashboard from './components/AdminDashboard.jsx';
import Navbar from './components/Navbar.jsx';
import AdminLayout from './components/AdminLayout.jsx';
import StudentManager from './components/StudentManager.jsx';
import ExamManager from './components/ExamManager.jsx';
import QuestionManager from './components/QuestionManager.jsx';
import ResultDashboard from './components/ResultDashboard.jsx';
import ResultReview from './components/ResultReview.jsx';

function App() {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));

  useEffect(() => {
    if (user) {
      localStorage.setItem('user', JSON.stringify(user));
    } else {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
    }
  }, [user]);

  const PrivateRoute = ({ children, role }) => {
    if (!user) return <Navigate to="/login" />;
    if (role && user.role !== role) return <Navigate to="/" />;
    return children;
  };

  return (
    <Router>
      <div className="min-h-screen bg-slate-950 text-slate-50">
        <Navbar user={user} setUser={setUser} />
        <main className="container mx-auto px-4 py-8">
          <Routes>
            <Route path="/login" element={<Login setUser={setUser} />} />
            
            <Route 
              path="/" 
              element={
                <PrivateRoute role="student">
                  <StudentDashboard />
                </PrivateRoute>
              } 
            />

            <Route 
              path="/student-dashboard" 
              element={
                <PrivateRoute role="student">
                  <StudentDashboard />
                </PrivateRoute>
              } 
            />
            
            <Route 
              path="/review/:examId" 
              element={
                <PrivateRoute role="student">
                  <ResultReview />
                </PrivateRoute>
              } 
            />

            <Route 
              path="/exam/:examId" 
              element={
                <PrivateRoute role="student">
                  <ExamSession user={user} />
                </PrivateRoute>
              } 
            />

            <Route path="/admin" element={
              <PrivateRoute role="admin">
                <AdminLayout setUser={setUser} />
              </PrivateRoute>
            }>
              <Route index element={<Navigate to="/admin/alerts" />} />
              <Route path="alerts" element={<AdminDashboard />} />
              <Route path="students" element={<StudentManager />} />
              <Route path="exams" element={<ExamManager />} />
              <Route path="questions" element={<QuestionManager />} />
              <Route path="results" element={<ResultDashboard />} />
            </Route>
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
