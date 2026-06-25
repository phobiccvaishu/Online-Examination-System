import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Edit, Trash2, Calendar, Clock, X, Award } from 'lucide-react';
import API_BASE_URL from '../apiConfig';

const ExamManager = () => {
  const [exams, setExams] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingExam, setEditingExam] = useState(null);
  const [formData, setFormData] = useState({ 
    exam_name: '', 
    exam_duration: '', 
    total_marks: 100, 
    exam_date: new Date().toLocaleDateString('en-CA') 
  });

  const fetchExams = async () => {
    try {
      const token = localStorage.getItem('token');
      const { data } = await axios.get(`${API_BASE_URL}/api/exams`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setExams(data);
    } catch (err) {
      console.error('Failed to fetch exams', err);
    }
  };

  useEffect(() => {
    fetchExams();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      if (editingExam) {
        await axios.put(`${API_BASE_URL}/api/exams/${editingExam.exam_id}`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        await axios.post(`${API_BASE_URL}/api/exams`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      setShowModal(false);
      setEditingExam(null);
      setFormData({ 
        exam_name: '', 
        exam_duration: '', 
        total_marks: 100, 
        exam_date: new Date().toLocaleDateString('en-CA') 
      });
      fetchExams();
    } catch (err) {
      alert('Operation failed: ' + (err.response?.data || err.message));
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this exam?')) {
      const token = localStorage.getItem('token');
      try {
        await axios.delete(`${API_BASE_URL}/api/exams/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        fetchExams();
      } catch (err) {
        console.error('Delete failed', err);
      }
    }
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-700">
      <div className="flex justify-between items-center">
        <div className="mb-2">
          <h1 className="text-2xl font-bold">Exam Management</h1>
          <p className="text-slate-400 text-sm">Create and schedule new examinations.</p>
        </div>
        <button 
          onClick={() => { 
            setEditingExam(null); 
            setFormData({
              exam_name:'', 
              exam_duration:'', 
              total_marks: 100, 
              exam_date: new Date().toLocaleDateString('en-CA')
            }); 
            setShowModal(true); 
          }}
          className="btn-primary flex items-center space-x-2"
        >
          <Plus size={18} />
          <span>New Exam</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {exams.map((exam) => (
          <div key={exam.exam_id} className="glass p-6 rounded-2xl hover:border-indigo-500/50 transition-all group">
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-xl font-bold text-white group-hover:text-indigo-400 transition-colors">{exam.exam_name}</h2>
              <div className="flex space-x-2">
                <button 
                  onClick={() => window.location.href = `/admin/results?examId=${exam.exam_id}`}
                  className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-emerald-400 group/btn relative"
                  title="View Results"
                >
                  <Award size={16} />
                </button>
                <button 
                  onClick={() => { 
                    setEditingExam(exam); 
                    setFormData({ 
                      exam_name: exam.exam_name, 
                      exam_duration: exam.exam_duration,
                      total_marks: exam.total_marks,
                      exam_date: exam.exam_date ? new Date(exam.exam_date).toLocaleDateString('en-CA') : new Date().toLocaleDateString('en-CA')
                    }); 
                    setShowModal(true); 
                  }}
                  className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-indigo-400"
                >
                  <Edit size={16} />
                </button>
                <button 
                  onClick={() => handleDelete(exam.exam_id)}
                  className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-rose-400"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            
            <div className="space-y-3">
              <div className="flex items-center space-x-3 text-slate-400">
                <Calendar size={16} className="text-indigo-400" />
                <span>Date: {exam.exam_date ? new Date(exam.exam_date).toLocaleDateString() : 'Not set'}</span>
              </div>
              <div className="flex items-center space-x-3 text-slate-400">
                <Clock size={16} />
                <span>Duration: {exam.exam_duration} minutes</span>
              </div>
              <div className="flex items-center space-x-3 text-slate-400">
                <Award size={16} />
                <span>Points: {exam.total_marks}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass w-full max-w-md rounded-2xl p-6 relative">
            <button onClick={() => setShowModal(false)} className="absolute top-4 right-4 text-slate-500 hover:text-white">
              <X size={20} />
            </button>
            <h2 className="text-xl font-bold mb-6">{editingExam ? 'Edit Exam' : 'Create New Exam'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Exam Title</label>
                <input 
                  type="text" 
                  className="input-field w-full"
                  value={formData.exam_name}
                  onChange={(e) => setFormData({...formData, exam_name: e.target.value})}
                  placeholder="e.g., Final Semester Mathematics"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Exam Date</label>
                <input 
                  type="date" 
                  className="input-field w-full"
                  value={formData.exam_date}
                  onChange={(e) => setFormData({...formData, exam_date: e.target.value})}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Duration (min)</label>
                  <input 
                    type="number" 
                    className="input-field w-full"
                    value={formData.exam_duration}
                    onChange={(e) => setFormData({...formData, exam_duration: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Total Marks</label>
                  <input 
                    type="number" 
                    className="input-field w-full"
                    value={formData.total_marks}
                    onChange={(e) => setFormData({...formData, total_marks: e.target.value})}
                    required
                  />
                </div>
              </div>
              <button type="submit" className="w-full btn-primary py-3 mt-4">Save Exam Configuration</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExamManager;
