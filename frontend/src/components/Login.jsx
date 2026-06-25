import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';

import API_BASE_URL from '../apiConfig';

const Login = ({ setUser }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const endpoint = isAdmin ? '/api/admin/login' : '/api/auth/login';
    const payload = isAdmin ? { username: email, password } : { email, password };

    try {
      const { data } = await axios.post(`${API_BASE_URL}${endpoint}`, payload);
      localStorage.setItem('token', data.token);
      setUser(data.user);
      navigate(isAdmin ? '/admin' : '/');
    } catch (err) {
      setError(err.response?.data || 'Login failed');
    }
  };

  return (
    <div className="flex justify-center items-center min-h-[70vh]">
      <div className="glass p-8 rounded-2xl w-full max-w-md">
        <div className="flex items-center justify-center mb-6">
          <div className="bg-indigo-600 p-3 rounded-xl shadow-lg shadow-indigo-500/30">
            <LogIn size={28} />
          </div>
        </div>
        <h1 className="text-2xl font-bold text-center mb-2">Welcome Back</h1>
        <p className="text-slate-400 text-center mb-8">Sign in to your account to continue</p>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">{isAdmin ? 'Username' : 'Email'}</label>
            <input 
              type={isAdmin ? 'text' : 'email'} 
              className="input-field w-full"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={isAdmin ? 'Enter admin username' : 'Enter your email'}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Password</label>
            <input 
              type="password" 
              className="input-field w-full"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <div className="flex items-center space-x-2 py-2">
            <input 
              type="checkbox" 
              id="admin-mode"
              checked={isAdmin}
              onChange={(e) => setIsAdmin(e.target.checked)}
              className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600"
            />
            <label htmlFor="admin-mode" className="text-sm text-slate-400">Admin Mode</label>
          </div>

          {error && <p className="text-rose-500 text-sm text-center">{error}</p>}

          <button type="submit" className="btn-primary w-full py-3 mt-4">
            Sign In
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;
