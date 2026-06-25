import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Play, ClipboardCheck, Clock } from 'lucide-react';
import axios from 'axios';
import API_BASE_URL from '../apiConfig';

const StudentDashboard = () => {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchExams = async () => {
      try {
        const token = localStorage.getItem('token');
        const { data } = await axios.get(`${API_BASE_URL}/api/exams`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setExams(data);
      } catch (err) {
        console.error('Fetch exams failed', err);
      } finally {
        setLoading(false);
      }
    };
    fetchExams();
  }, []);

  const today = new Date().toLocaleDateString('en-CA');

  // Active = Not Taken
  const activeExams = exams.filter(e => !e.already_taken);

  // Previous = Taken (Any date)
  const previousExams = exams.filter(e => !!e.already_taken);

  if (loading) return <div className="p-10 text-center text-slate-400">Loading exams...</div>;

  return (
    <div className="space-y-12 animate-in fade-in duration-700">
      <div className="flex flex-col space-y-2">
        <h1 className="text-3xl font-bold">Student Dashboard</h1>
        <p className="text-slate-400">Welcome to the Online Examination System with AI Proctoring.</p>
      </div>

      {/* ACTIVE EXAMS SECTION */}
      <section className="space-y-6">
        <div className="flex items-center space-x-2 text-indigo-400">
          <Play size={20} className="animate-pulse" />
          <h2 className="text-xl font-bold uppercase tracking-wider">Available Examinations</h2>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activeExams.length === 0 ? (
            <div className="col-span-full glass p-12 text-center text-slate-500 border-dashed">
              No available exams at the moment.
            </div>
          ) : (
            activeExams.map((exam) => (
              <div key={exam.exam_id} className="glass p-6 rounded-2xl hover:border-indigo-500/50 transition-all group relative overflow-hidden">
                <div className="absolute top-0 right-0 p-3 bg-indigo-500/10 text-indigo-400 text-xs font-bold rounded-bl-xl">ID: {exam.exam_id}</div>
                <div className="h-12 w-12 bg-indigo-600/20 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <ClipboardCheck className="text-indigo-500" />
                </div>
                <h3 className="text-xl font-semibold mb-2">{exam.exam_name}</h3>
                <div className="flex items-center space-x-4 text-slate-400 text-sm mb-6">
                  <div className="flex items-center space-x-1">
                    <Clock size={14} />
                    <span>{exam.exam_duration} min</span>
                  </div>
                </div>
                
                <Link 
                  to={`/exam/${exam.exam_id}`} 
                  className="btn-primary w-full flex items-center justify-center space-x-2 py-3"
                >
                  <Play size={18} />
                  <span>Start Examination</span>
                </Link>
              </div>
            ))
          )}
        </div>
      </section>

      {/* PREVIOUS EXAMS SECTION */}
      <section className="space-y-6 pt-4">
        <div className="flex items-center space-x-2 text-slate-400">
          <Clock size={20} />
          <h2 className="text-xl font-bold uppercase tracking-wider">Previous Examinations</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {previousExams.length === 0 ? (
            <div className="col-span-full glass p-12 text-center text-slate-600">
              Your completed exams will appear here.
            </div>
          ) : (
            previousExams.map((exam) => (
              <div key={exam.exam_id} className="glass p-6 rounded-2xl bg-slate-900/40 opacity-90">
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-lg font-semibold text-slate-300">{exam.exam_name}</h3>
                  <div className={`text-xs px-2 py-1 rounded font-bold border ${exam.is_disqualified ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'}`}>
                    {exam.is_disqualified ? 'DISQUALIFIED' : 'COMPLETED'}
                  </div>
                </div>
                
                <div className="mb-6 text-sm text-slate-500">
                  {exam.is_disqualified ? 'Violation occurred on:' : 'Attempted on:'} {new Date(exam.exam_date).toLocaleDateString()}
                </div>

                <Link 
                  to={`/review/${exam.exam_id}`} 
                  className="w-full flex items-center justify-center space-x-2 py-3 rounded-xl border border-slate-700 hover:bg-slate-800 transition-all text-slate-300"
                >
                  <ClipboardCheck size={18} />
                  <span>Review Feedback</span>
                </Link>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

export default StudentDashboard;
