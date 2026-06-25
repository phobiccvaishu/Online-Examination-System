import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import { ShieldAlert, User, Activity, BellRing, MonitorPlay, XCircle } from 'lucide-react';
import axios from 'axios';
import API_BASE_URL from '../apiConfig';

const LiveMonitor = ({ onClose }) => {
  const [activeStudents, setActiveStudents] = useState({});
  const [socket, setSocket] = useState(null);
  const [checkingSurroundings, setCheckingSurroundings] = useState({});
  const audioRef = useRef(new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3')); // Simple notification beep

  useEffect(() => {
    const newSocket = io(API_BASE_URL);
    setSocket(newSocket);
    newSocket.emit('join_room', { userId: 0, role: 'admin' });

    newSocket.on('proctor_signal', (data) => {
      console.log('Received proctor signal:', data);
      
      setActiveStudents(prev => {
        const student = prev[data.userId] || { id: data.userId, name: data.userName, alertState: false, history: [] };
        
        // Only trigger "Alert State" (red border/sound) for non-heartbeat signals
        const isAlert = data.type !== 'HEARTBEAT';
        
        const updatedStudent = {
          ...student,
          snapshot: data.snapshot || student.snapshot,
          type: (data.type === 'HEARTBEAT' && student.alertState) ? student.type : data.type,
          detail: (data.type === 'HEARTBEAT' && student.alertState) ? student.detail : data.detail,
          timestamp: data.timestamp,
          // NEW: Trigger alert if AI metrics say suspicious, even in heartbeat
          alertState: (isAlert || data.aiMetrics?.suspicious) ? true : student.alertState,
          aiMetrics: data.aiMetrics || student.aiMetrics, 
          lastSignal: Date.now()
        };
        
        // If it becomes an alert from a heartbeat's AI metrics, ensure type/detail reflect it if empty
        if (data.type === 'HEARTBEAT' && updatedStudent.alertState && !isAlert && updatedStudent.type === 'HEARTBEAT') {
             updatedStudent.type = 'AI_SUSPICIOUS_BEHAVIOR';
             updatedStudent.detail = data.aiMetrics?.details?.join(', ') || 'Suspicious behavior detected by AI';
        }

        // Play alert sound if it's a security violation
        if (data.type !== 'HEARTBEAT') {
          audioRef.current.play().catch(e => console.warn("Audio play blocked", e));
        }

        return { ...prev, [data.userId]: updatedStudent };
      });
    });

    // STALE STUDENT DETECTION: Remove students who haven't sent a signal for 15 seconds
    const staleCleanup = setInterval(() => {
        setActiveStudents(prev => {
            const now = Date.now();
            const filtered = {};
            let changed = false;
            Object.keys(prev).forEach(id => {
                if (prev[id].lastSignal && now - prev[id].lastSignal < 15000) {
                    filtered[id] = prev[id];
                } else {
                    changed = true;
                }
            });
            return changed ? filtered : prev;
        });
    }, 5000);

    return () => {
        newSocket.close();
        clearInterval(staleCleanup);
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
      
      // Update local state: Reset alert state for this student
      setActiveStudents(prev => {
        if (!prev[studentId]) return prev;
        return {
          ...prev,
          [studentId]: { ...prev[studentId], alertState: false }
        };
      });
    } catch (err) {
      console.error('Failed to send admin action', err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-xl p-8 flex flex-col animate-in zoom-in duration-300">
      <div className="flex justify-between items-center mb-10 pb-6 border-b border-white/5">
        <div className="flex items-center space-x-4">
          <div className="p-3 bg-indigo-500/20 rounded-2xl text-indigo-400">
            <MonitorPlay size={32} />
          </div>
          <div>
            <h2 className="text-3xl font-black tracking-tight">LIVE COMMAND CENTER</h2>
            <div className="flex items-center space-x-2 text-emerald-400 text-sm font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>{Object.keys(activeStudents).length} STUDENTS ACTIVE</span>
            </div>
          </div>
        </div>
        <button 
          onClick={onClose}
          className="p-4 hover:bg-white/5 rounded-full transition-colors text-slate-400 hover:text-white"
        >
          <XCircle size={32} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pr-4 custom-scrollbar">
        {Object.keys(activeStudents).length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center opacity-30 space-y-6">
            <Activity size={80} className="animate-pulse" />
            <p className="text-2xl font-medium">Waiting for student connection signals...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
            {Object.values(activeStudents).map((student) => (
              <div 
                key={student.id} 
                className={`relative group bg-slate-900/50 rounded-3xl border transition-all duration-500 overflow-hidden ${
                  checkingSurroundings[student.id]
                    ? 'col-span-full md:col-span-2 lg:col-span-2 xl:col-span-2 border-indigo-500 ring-4 ring-indigo-500/50 shadow-[0_0_50px_rgba(99,102,241,0.5)] z-10 transform scale-[1.02]'
                    : student.alertState 
                    ? 'border-rose-500 ring-4 ring-rose-500/20 shadow-[0_0_30px_rgba(244,63,94,0.3)] animate-pulse' 
                    : 'border-white/10 hover:border-white/20'
                }`}
              >
                {/* Video Snapshot */}
                <div className="aspect-[4/3] bg-black relative">
                  {student.snapshot ? (
                    <img src={student.snapshot} className="w-full h-full object-contain" alt="Student Feed" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-700">
                      <User size={64} />
                    </div>
                  )}
                  
                  {student.alertState && (
                    <div className="absolute top-4 right-4 bg-rose-600 p-2 rounded-lg shadow-xl animate-bounce">
                      <BellRing size={20} className="text-white" />
                    </div>
                  )}

                  <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black/90 to-transparent">
                     <p className="font-bold text-white truncate">{student.name}</p>
                     <p className="text-xs text-slate-400">ID: {student.id}</p>
                  </div>
                </div>

                {/* Status Panel */}
                <div className="p-5 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-black text-slate-500 uppercase tracking-widest">Current Status</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${checkingSurroundings[student.id] ? 'bg-indigo-500/10 text-indigo-500 border-indigo-500/30' : student.alertState ? 'bg-rose-500/10 text-rose-500 border-rose-500/30' : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'}`}>
                      {checkingSurroundings[student.id] ? 'CHECKING SURROUNDINGS' : student.alertState ? 'ALERT ACTIVE' : 'SECURE'}
                    </span>
                  </div>

                  <div className={`p-3 rounded-xl min-h-[60px] flex items-center transition-colors ${student.alertState ? 'bg-rose-500/10 border border-rose-500/20' : 'bg-slate-950/50 border border-white/5'}`}>
                    {student.type ? (
                      <div className="flex items-start space-x-2">
                        <ShieldAlert size={14} className={student.alertState ? 'text-rose-500 mt-0.5' : 'text-slate-500 mt-0.5'} />
                        <div>
                          <p className={`text-xs font-bold leading-tight ${student.alertState ? 'text-rose-400' : 'text-slate-300'}`}>{student.type}</p>
                          <p className="text-[10px] text-slate-500 mt-1 line-clamp-2">{student.detail}</p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-600 italic">No activity signals yet...</p>
                    )}
                  </div>

                  {/* REAL-TIME AI INDICATORS */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className={`p-2 rounded-xl border flex flex-col items-center justify-center space-y-1 ${student.aiMetrics?.face_count > 0 ? 'bg-indigo-500/5 border-indigo-500/20' : 'bg-slate-900 border-white/5 opacity-50'}`}>
                      <span className="text-[8px] font-bold text-slate-500 uppercase">Gaze</span>
                      <span className={`text-[10px] font-black ${student.aiMetrics?.details?.includes('LOOKING_DOWN') ? 'text-amber-500' : 'text-emerald-500'}`}>
                        {student.aiMetrics?.face_count > 0 ? (student.aiMetrics.details.includes('LOOKING_DOWN') ? 'DOWN' : 'CENTER') : 'N/A'}
                      </span>
                    </div>
                    <div className={`p-2 rounded-xl border flex flex-col items-center justify-center space-y-1 ${student.aiMetrics?.hands_visible ? 'bg-indigo-500/5 border-indigo-500/20' : 'bg-rose-500/5 border-rose-500/20'}`}>
                      <span className="text-[8px] font-bold text-slate-500 uppercase">Hands</span>
                      <span className={`text-[10px] font-black ${student.aiMetrics?.hands_visible ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {student.aiMetrics?.hands_visible ? 'VISIBLE' : 'HIDDEN'}
                      </span>
                    </div>
                  </div>

                  {/* ACTION BUTTONS */}
                  <div className="flex gap-2 pt-2 border-t border-white/5 mt-2">
                    <button 
                      onClick={() => handleAction(student.id, 'WARNING', 'Please focus on the screen.', student.examId)}
                      className="flex-1 bg-amber-600/20 hover:bg-amber-600 text-amber-500 hover:text-white text-[8px] font-black py-2 rounded-lg transition-all uppercase tracking-tighter"
                    >
                      Warn
                    </button>
                    <button 
                      onClick={() => {
                        handleAction(student.id, 'CHECK_SURROUNDINGS', 'Show surroundings', student.examId);
                        setCheckingSurroundings(prev => ({...prev, [student.id]: true}));
                        setTimeout(() => setCheckingSurroundings(prev => ({...prev, [student.id]: false})), 15000);
                      }}
                      className="flex-1 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-500 hover:text-white text-[8px] font-black py-2 rounded-lg transition-all uppercase tracking-tighter"
                    >
                      Cam
                    </button>
                    <button 
                      onClick={() => handleAction(student.id, 'DISQUALIFY', 'Violation', student.examId)}
                      className="flex-1 bg-rose-600/20 hover:bg-rose-600 text-rose-500 hover:text-white text-[8px] font-black py-2 rounded-lg transition-all uppercase tracking-tighter"
                    >
                      DQ
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default LiveMonitor;
