import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { UserPlus, Edit, Trash2, Search, X } from 'lucide-react';
import API_BASE_URL from '../apiConfig';

const StudentManager = () => {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });

  const fetchStudents = async () => {
    try {
      const token = localStorage.getItem('token');
      const { data } = await axios.get(`${API_BASE_URL}/api/students`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStudents(data);
    } catch (err) {
      console.error('Failed to fetch students', err);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      if (editingStudent) {
        await axios.put(`${API_BASE_URL}/api/students/${editingStudent.student_id}`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        await axios.post(`${API_BASE_URL}/api/students`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      setShowModal(false);
      setEditingStudent(null);
      setFormData({ name: '', email: '', password: '' });
      fetchStudents();
    } catch (err) {
      alert('Operation failed: ' + (err.response?.data || err.message));
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this student?')) {
      const token = localStorage.getItem('token');
      try {
        await axios.delete(`${API_BASE_URL}/api/students/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        fetchStudents();
      } catch (err) {
        console.error('Delete failed', err);
      }
    }
  };

  const filteredStudents = students.filter(s => 
    (s.name?.toLowerCase() || '').includes(search.toLowerCase()) || 
    (s.email?.toLowerCase() || '').includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-700">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Student Management</h1>
          <p className="text-slate-400 text-sm">Create, update, and manage student accounts.</p>
        </div>
        <button 
          onClick={() => { setEditingStudent(null); setFormData({name:'', email:'', password:''}); setShowModal(true); }}
          className="btn-primary flex items-center space-x-2"
        >
          <UserPlus size={18} />
          <span>Add Student</span>
        </button>
      </div>

      <div className="glass rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 bg-slate-900/30 flex items-center">
          <Search size={20} className="text-slate-500 mr-2" />
          <input 
            type="text" 
            placeholder="Search students by name or email..." 
            className="bg-transparent border-none focus:ring-0 w-full text-slate-200"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/20 text-slate-400 text-xs uppercase tracking-wider">
              <th className="px-6 py-4">ID</th>
              <th className="px-6 py-4">Name</th>
              <th className="px-6 py-4">Email</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {filteredStudents.map((s) => (
              <tr key={s.student_id} className="hover:bg-slate-900/40 transition-colors">
                <td className="px-6 py-4 font-mono text-sm text-indigo-400">#{s.student_id}</td>
                <td className="px-6 py-4 font-semibold">{s.name}</td>
                <td className="px-6 py-4 text-slate-400">{s.email}</td>
                <td className="px-6 py-4 text-right space-x-2">
                  <button 
                    onClick={() => { setEditingStudent(s); setFormData({name: s.name, email: s.email, password: ''}); setShowModal(true); }}
                    className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-indigo-400 transition-all"
                  >
                    <Edit size={16} />
                  </button>
                  <button 
                    onClick={() => handleDelete(s.student_id)}
                    className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-rose-400 transition-all"
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass w-full max-w-md rounded-2xl p-6 relative animate-in zoom-in-95 duration-200">
            <button 
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 text-slate-500 hover:text-white"
            >
              <X size={20} />
            </button>
            
            <h2 className="text-xl font-bold mb-6">{editingStudent ? 'Edit Student' : 'Add New Student'}</h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Full Name</label>
                <input 
                  type="text" 
                  className="input-field w-full"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Email Address</label>
                <input 
                  type="email" 
                  className="input-field w-full"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  {editingStudent ? 'New Password (leave blank to keep)' : 'Password'}
                </label>
                <input 
                  type="password" 
                  className="input-field w-full"
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                  required={!editingStudent}
                />
              </div>
              
              <div className="flex space-x-3 pt-4">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-2 border border-slate-700 rounded-xl hover:bg-slate-800 transition-all">Cancel</button>
                <button type="submit" className="flex-1 btn-primary">Save Student</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentManager;
