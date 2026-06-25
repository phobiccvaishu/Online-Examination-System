import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Users, BookOpen, FileQuestion, BarChart4, LogOut, ShieldCheck, ShieldAlert } from 'lucide-react';

const AdminLayout = ({ setUser }) => {
  const navigate = useNavigate();

  const handleLogout = () => {
    setUser(null);
    navigate('/login');
  };

  const navItems = [
    { name: 'Monitoring', path: '/admin/alerts', icon: <ShieldAlert size={20} /> },
    { name: 'Students', path: '/admin/students', icon: <Users size={20} /> },
    { name: 'Exams', path: '/admin/exams', icon: <BookOpen size={20} /> },
    { name: 'Questions', path: '/admin/questions', icon: <FileQuestion size={20} /> },
    { name: 'Results', path: '/admin/results', icon: <BarChart4 size={20} /> },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950">
      {/* Sidebar */}
      <aside className="w-64 border-r border-slate-800 bg-slate-900/50 flex flex-col">
        <div className="p-6 border-b border-slate-800 flex items-center space-x-2">
            <div className="bg-indigo-600 p-2 rounded-lg">
                <ShieldCheck size={20} className="text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight">Admin <span className="text-indigo-500">Panel</span></span>
        </div>

        <nav className="flex-1 p-4 space-y-2 mt-4">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) => 
                `flex items-center space-x-3 px-4 py-3 rounded-xl transition-all ${
                  isActive ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              {item.icon}
              <span className="font-medium">{item.name}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <button 
            onClick={handleLogout}
            className="flex items-center space-x-3 w-full px-4 py-3 text-slate-400 hover:text-rose-400 transition-colors"
          >
            <LogOut size={20} />
            <span className="font-medium">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
