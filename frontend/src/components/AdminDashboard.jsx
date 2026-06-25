import React, { useState, useEffect } from 'react';
import axios from 'axios';
import io from 'socket.io-client';
import { ShieldAlert, User, AlertCircle, Trash2, Send, Camera, MonitorPlay } from 'lucide-react';
import LiveMonitor from './LiveMonitor';
import API_BASE_URL from '../apiConfig';

const AdminDashboard = () => {
  const [alerts, setAlerts] = useState([]);
  const [socket, setSocket] = useState(null);
  const [isLiveMonitorOpen, setIsLiveMonitorOpen] = useState(false);

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        const token = localStorage.getItem('token');
        const { data } = await axios.get(`${API_BASE_URL}/api/admin/alerts`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setAlerts(data);
      } catch (err) {
        console.error('Failed to fetch alerts', err);
      }
    };
    fetchAlerts();

    const newSocket = io(API_BASE_URL);
    setSocket(newSocket);
    newSocket.emit('join_room', { userId: 0, role: 'admin' });

    newSocket.on('new_alert', (alert) => {
      setAlerts(prev => [alert, ...prev]);
    });

    // STALE ALERT CLEANUP: Check every 30 seconds
    const cleanupInterval = setInterval(() => {
      const TWO_MINUTES = 2 * 60 * 1000;
      setAlerts(prev => prev.filter(a => {
        const alertTime = new Date(a.created_at || a.timestamp).getTime();
        const isStale = (Date.now() - alertTime) > TWO_MINUTES;
        return !isStale || (a.status !== 'pending' && a.status !== undefined);
      }));
    }, 30000);

    return () => {
      newSocket.close();
      clearInterval(cleanupInterval);
    };
  }, []);

  const handleAction = async (studentId, action, details, examId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${API_BASE_URL}/api/admin/action`, {
        studentId,
        action,
        details,
        examId
      }, { headers: { Authorization: `Bearer ${token}` } });
      
      // Update local state: Remove all pending alerts for this student immediately
      setAlerts(prev => prev.map(a => 
        (a.student_id === studentId || a.studentId === studentId) 
          ? { ...a, status: 'resolved' } 
          : a
      ));
      
      alert(`Action ${action} sent and student alerts resolved.`);
    } catch (err) {
      console.error('Failed to send action', err);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Admin Monitoring</h1>
          <p className="text-slate-400">Live AI proctoring alerts and intervention panel.</p>
        </div>
        <div className="flex space-x-4">
          <button 
            onClick={() => setIsLiveMonitorOpen(true)}
            className="btn-primary bg-indigo-600 hover:bg-indigo-500 flex items-center space-x-2 px-6"
          >
            <MonitorPlay size={20} />
            <span>Open Live Command Center</span>
          </button>
          <div className="bg-rose-500/10 border border-rose-500/50 px-4 py-2 rounded-xl text-rose-500 font-semibold flex items-center space-x-2">
             <div className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></div>
             <span>{alerts.filter(a => (a.status || 'pending') === 'pending').length} Active Alerts</span>
          </div>
        </div>
      </div>

      {isLiveMonitorOpen && <LiveMonitor onClose={() => setIsLiveMonitorOpen(false)} />}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {(() => {
          const activeAlerts = alerts.filter(a => (a.status || 'pending') === 'pending');
          const groupedAlerts = Object.values(activeAlerts.reduce((acc, alert) => {
            const sId = alert.student_id || alert.studentId;
            if (!acc[sId] || new Date(alert.created_at || alert.timestamp) > new Date(acc[sId].created_at || acc[sId].timestamp)) {
              acc[sId] = alert;
            }
            return acc;
          }, {}));

          if (groupedAlerts.length === 0) {
            return (
              <div className="col-span-full glass p-12 rounded-2xl text-center text-slate-500">
                <ShieldAlert size={48} className="mx-auto mb-4 opacity-20" />
                <p>No active suspicious activities detected.</p>
              </div>
            );
          }

          return groupedAlerts.map((alert, index) => (
            <div key={alert.id || index} className="glass rounded-2xl overflow-hidden flex flex-col md:flex-row">
              <div className="md:w-1/3 bg-slate-900 flex items-center justify-center p-2">
                {alert.snapshot_url || alert.snapshot ? (
                  <img 
                    src={alert.snapshot_url || alert.snapshot} 
                    alt="Cheating Snapshot" 
                    className="w-full h-full object-cover rounded-lg"
                  />
                ) : (
                  <div className="flex flex-col items-center text-slate-600">
                    <Camera size={32} />
                    <span className="text-xs mt-2">No Snapshot</span>
                  </div>
                )}
              </div>
              
              <div className="p-6 md:w-2/3 space-y-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-lg flex items-center space-x-2">
                      <User size={18} className="text-indigo-400" />
                      <span>Student ID: {alert.student_id || alert.studentId}</span>
                    </h3>
                    <p className="text-sm text-slate-400">Exam ID: {alert.exam_id || alert.examId}</p>
                  </div>
                  <span className="text-xs text-rose-500 bg-rose-500/10 px-2 py-1 rounded-full border border-rose-500/30">
                    {alert.alert_type}
                  </span>
                </div>

                <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-800">
                  <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Alert Type</p>
                  <p className="text-sm text-amber-400 font-medium">{alert.alert_type || alert.alertType || 'Suspicious Behavior'}</p>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button 
                    onClick={() => handleAction(alert.student_id || alert.studentId, 'IGNORE', '', alert.exam_id || alert.examId)}
                    className="flex-1 bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold py-2 rounded-lg transition-colors flex items-center justify-center space-x-2"
                  >
                    <span>Ignore</span>
                  </button>
                  <button 
                    onClick={() => handleAction(alert.student_id || alert.studentId, 'WARNING', 'Warning: Suspicious behavior detected. Multiple warnings will lead to disqualification.', alert.exam_id || alert.examId)}
                    className="flex-1 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold py-2 rounded-lg transition-colors flex items-center justify-center space-x-2"
                  >
                    <Send size={14} />
                    <span>Warn</span>
                  </button>
                  <button 
                    onClick={() => handleAction(alert.student_id || alert.studentId, 'CHECK_SURROUNDINGS', '', alert.exam_id || alert.examId)}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold py-2 rounded-lg transition-colors flex items-center justify-center space-x-2"
                  >
                    <Camera size={14} />
                    <span>Surroundings</span>
                  </button>
                  <button 
                    onClick={() => handleAction(alert.student_id || alert.studentId, 'DISQUALIFY', '', alert.exam_id || alert.examId)}
                    className="flex-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold py-2 rounded-lg transition-colors flex items-center justify-center space-x-2"
                  >
                    <Trash2 size={14} />
                    <span>Disqualify</span>
                  </button>
                </div>
              </div>
            </div>
          ));
        })()}
      </div>
    </div>
  );
};

export default AdminDashboard;
