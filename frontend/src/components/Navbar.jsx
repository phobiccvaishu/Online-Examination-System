import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, ShieldCheck, LogOut, User } from 'lucide-react';

const Navbar = ({ user, setUser }) => {
  const navigate = useNavigate();

  const handleLogout = () => {
    setUser(null);
    navigate('/login');
  };

  return (
    <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4 flex justify-between items-center">
        <Link to="/" className="flex items-center space-x-2">
          <div className="bg-indigo-600 p-2 rounded-lg">
            <ShieldCheck size={24} className="text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight">AI Proctor <span className="text-indigo-500">Exam</span></span>
        </Link>

        {user && (
          <div className="flex items-center space-x-6">
            <div className="flex items-center space-x-2 text-slate-300">
              <User size={18} className="text-slate-500" />
              <span className="text-sm font-medium">{user.role === 'admin' ? 'Administrator' : `Student ID: ${user.id}`}</span>
            </div>
            
            <button 
              onClick={handleLogout}
              className="flex items-center space-x-2 text-slate-400 hover:text-rose-400 transition-colors"
            >
              <LogOut size={18} />
              <span className="text-sm font-medium">Logout</span>
            </button>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
