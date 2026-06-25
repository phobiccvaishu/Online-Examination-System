import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import io from 'socket.io-client';
import API_BASE_URL from '../apiConfig';
import { Camera, AlertTriangle, CheckCircle, Clock, ShieldAlert, Play } from 'lucide-react';

const ExamSession = ({ user }) => {
  const { examId } = useParams();
  const navigate = useNavigate();
  const [questions, setQuestions] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(3600);
  const [warning, setWarning] = useState('');
  const [isFlagged, setIsFlagged] = useState(false);
  const [socket, setSocket] = useState(null);
  const [aiServiceEnabled, setAiServiceEnabled] = useState(true);
  const aiFailureCount = useRef(0);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const heartbeatIntervalRef = useRef(null);
  const aiIntervalRef = useRef(null);

  const [showHandAlert, setShowHandAlert] = useState(false);
  const [hasStartedExam, setHasStartedExam] = useState(false);
  const [isFullScreenActive, setIsFullScreenActive] = useState(false);
  const [latestAiMetrics, setLatestAiMetrics] = useState(null);
  const handAlertTimer = useRef(null);
  const tabSwitchCount = useRef(0);
  const lookAwayCounter = useRef(0);
  const [isCheckingSurroundings, setIsCheckingSurroundings] = useState(false);
  const surroundingsTimerRef = useRef(null);
  const [surroundingsWarning, setSurroundingsWarning] = useState('');

  // Audio Detection Refs
  const audioContext = useRef(null);
  const analyser = useRef(null);
  const microphone = useRef(null);
  const audioDataArray = useRef(null);
  const audioDetectionInterval = useRef(null);

  // Timer Logic
  useEffect(() => {
    if (questions.length === 0) return;
    
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          // Auto submit logic could go here
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [questions]);

  // Initialize Socket.io
  useEffect(() => {
    const newSocket = io(API_BASE_URL);
    setSocket(newSocket);
    newSocket.emit('join_room', { userId: user.id, role: 'student' });

    // SECURITY: Tab Switching & Fullscreen Prevention
    const handleIntegrityViolation = () => {
      tabSwitchCount.current += 1;
      if (tabSwitchCount.current >= 3) {
        alert('SECURITY VIOLATION: You have been disqualified for repeated integrity violations (tab switching or exiting fullscreen).');
        handleDisqualification('INTEGRITY_VIOLATION_LIMIT_REACHED');
      } else {
        alert(`SECURITY ALERT: Integrity violation detected! This is warning ${tabSwitchCount.current}/2. You must restart the exam from Question 1.`);
        // Force enter fullscreen back if possible
        enterFullScreen();
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden && hasStartedExam) {
        handleIntegrityViolation();
      }
    };

    const handleWindowBlur = () => {
      if (tabSwitchCount.current < 3 && hasStartedExam) {
         setWarning("WINDOW FOCUS LOST! Return to the exam immediately.");
         setTimeout(() => setWarning(''), 3000);
      }
    };

    const handleFullscreenChange = () => {
      const isFull = !!document.fullscreenElement;
      setIsFullScreenActive(isFull);
      if (!isFull && !isFlagged && hasStartedExam) {
        setWarning("SECURITY ALERT: Fullscreen exited! Your answers have been wiped.");
        setAnswers({}); // WIPE ANSWERS
        setCurrentQuestion(0);
        handleIntegrityViolation();
      }
    };

    const handleKeydown = (e) => {
      if (e.key === 'Escape' && hasStartedExam) {
        e.preventDefault();
        setWarning("ESCAPE KEY DISABLED: You cannot exit this exam.");
        setTimeout(() => setWarning(''), 3000);
      }
    };

    const enterFullScreen = () => {
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen()
          .then(() => setIsFullScreenActive(true))
          .catch(err => console.warn(`Fullscreen error: ${err.message}`));
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('keydown', handleKeydown);
    window.addEventListener('blur', handleWindowBlur);

    const startSurroundingsCheck = () => {
      setIsCheckingSurroundings(true);
      let step = 0;
      setSurroundingsWarning('Please show your surroundings to the camera (1/3)');
      
      surroundingsTimerRef.current = setInterval(() => {
        step++;
        if (step === 1) {
          setSurroundingsWarning('Rotate your camera to show the room (2/3)');
        } else if (step === 2) {
          setSurroundingsWarning('Ensure your workspace is clear (3/3)');
        } else if (step >= 3) {
          clearInterval(surroundingsTimerRef.current);
          setIsCheckingSurroundings(false);
          handleDisqualification('FAILED_SURROUNDINGS_CHECK');
        }
      }, 15000); // 15 seconds gap
    };

    newSocket.on('admin_command', (data) => {
      console.log('Admin command received:', data);
      if (data.action === 'WARNING') {
        setWarning(`ADMIN WARNING: ${data.details}`);
        alert(`ADMIN WARNING: ${data.details}`);
        setTimeout(() => setWarning(''), 10000);
      } else if (data.action === 'CHECK_SURROUNDINGS') {
        alert('ADMIN COMMAND: Please show your surroundings to the camera.');
        startSurroundingsCheck();
      } else if (data.action === 'DISQUALIFY') {
        alert('You have been disqualified by the admin.');
        if (document.fullscreenElement) document.exitFullscreen();
        navigate('/');
      }
    });

    return () => {
      newSocket.close();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('keydown', handleKeydown);
      window.removeEventListener('blur', handleWindowBlur);
      if (surroundingsTimerRef.current) clearInterval(surroundingsTimerRef.current);
    };
  }, [user, navigate, isFlagged, hasStartedExam]);

  const completeSurroundingsCheck = () => {
    clearInterval(surroundingsTimerRef.current);
    setIsCheckingSurroundings(false);
    setSurroundingsWarning('');
    alert('Surroundings check verified. Please continue your exam.');
  };

  // Fetch Questions & Exam Info
  useEffect(() => {
    const fetchExamData = async () => {
      try {
        const token = localStorage.getItem('token');
        const headers = { Authorization: `Bearer ${token}` };
        
        // Fetch Exam Metadata (for duration)
        const examRes = await axios.get(`${API_BASE_URL}/api/exams/${examId}`, { headers });
        if (examRes.data && examRes.data.exam_duration) {
          setTimeLeft(examRes.data.exam_duration * 60); // Convert minutes to seconds
        }

        // Fetch Questions
        const { data } = await axios.get(`${API_BASE_URL}/api/questions/${examId}`, { headers });
        if (data.length === 0) {
            setQuestions([
                { question_id: 1, question_text: "What is the complexity of binary search?", optionA: "O(n)", optionB: "O(log n)", optionC: "O(n^2)", optionD: "O(1)", correct_option: "B" },
                { question_id: 2, question_text: "Which protocol is used for real-time web communication?", optionA: "HTTP", optionB: "FTP", optionC: "WebSockets", optionD: "SMTP", correct_option: "C" }
            ]);
        } else {
            setQuestions(data);
        }
      } catch (err) {
        console.error('Failed to fetch exam data', err);
      }
    };
    fetchExamData();
  }, [examId]);

  // Webcam & Audio Logic: Enforcement
  useEffect(() => {
    const startMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (videoRef.current) videoRef.current.srcObject = stream;
        
        // Initialize Audio Analysis
        setupAudioAnalysis(stream);
      } catch (err) {
        console.error("Media access error:", err);
        alert("CRITICAL ERROR: Camera and Microphone access is REQUIRED for this examination.");
        navigate('/');
      }
    };

    const setupAudioAnalysis = (stream) => {
      audioContext.current = new (window.AudioContext || window.webkitAudioContext)();
      analyser.current = audioContext.current.createAnalyser();
      microphone.current = audioContext.current.createMediaStreamSource(stream);
      microphone.current.connect(analyser.current);
      
      analyser.current.fftSize = 256;
      const bufferLength = analyser.current.frequencyBinCount;
      audioDataArray.current = new Uint8Array(bufferLength);

      let voiceCounter = 0;
      audioDetectionInterval.current = setInterval(() => {
        analyser.current.getByteFrequencyData(audioDataArray.current);
        
        // Calculate average volume
        let values = 0;
        for (let i = 0; i < audioDataArray.current.length; i++) {
          values += audioDataArray.current[i];
        }
        const average = values / audioDataArray.current.length;

        // Simple Human Voice Frequency Range (approx 85Hz to 255Hz)
        // In our 256 fftSize, bins 1-5 roughly cover this
        let voiceEnergy = 0;
        for (let i = 1; i <= 5; i++) {
          voiceEnergy += audioDataArray.current[i];
        }
        const avgVoiceEnergy = voiceEnergy / 5;

        if (average > 25 && avgVoiceEnergy > 30) { // Lowered thresholds for higher sensitivity
          voiceCounter++;
          if (voiceCounter > 6) { // Reduced duration (~1.8 seconds)
            reportAlert('AUDIO_VIOLATION', 'Suspicious human voice or noise detected.');
            setWarning("NOISE DETECTED! Maintain absolute silence.");
            setTimeout(() => setWarning(''), 3000);
            voiceCounter = 0;
          }
        } else {
          voiceCounter = Math.max(0, voiceCounter - 1);
        }
      }, 300);
    };

    startMedia();

    return () => {
      if (audioDetectionInterval.current) clearInterval(audioDetectionInterval.current);
      if (audioContext.current) audioContext.current.close();
    };
  }, [navigate]);

  // 1. HEARTBEAT: Dedicated Signal for Admin Live Monitor (REAL-TIME 1s)
  useEffect(() => {
    heartbeatIntervalRef.current = setInterval(() => {
      if (videoRef.current && canvasRef.current && socket) {
        const canvas = canvasRef.current;
        const video = videoRef.current;
        const context = canvas.getContext('2d');
        
        // Draw at full canvas resolution to avoid corrupting the AI feed
        context.drawImage(video, 0, 0, 640, 480); 
        const imageData = canvas.toDataURL('image/jpeg', 0.4); 

        socket.emit('proctor_signal', {
          userId: user.id,
          userName: user.name,
          examId: examId,
          type: 'HEARTBEAT',
          detail: 'Student Active',
          snapshot: imageData,
          aiMetrics: latestAiMetrics, // INCLUDE LATEST AI STATS
          timestamp: new Date()
        });
      }
    }, 1000); 

    return () => clearInterval(heartbeatIntervalRef.current);
  }, [socket, user, examId]);

  // 2. AI ANALYSIS: Decoupled Logic
  useEffect(() => {
    if (!aiServiceEnabled) return;

    aiIntervalRef.current = setInterval(async () => {
      if (videoRef.current && canvasRef.current) {
        const context = canvasRef.current.getContext('2d');
        // Increase resolution for better AI detection
        context.drawImage(videoRef.current, 0, 0, 640, 480);
        const imageData = canvasRef.current.toDataURL('image/jpeg', 0.8);

        try {
          // Redirect through backend proxy (Port 5000) to bypass Port 8000 firewall issues
          const { data } = await axios.post(`${API_BASE_URL}/api/proxy/analyze`, { image: imageData }, { 
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
            timeout: 5000 
          });
          processProctoringMetrics(data);
          aiFailureCount.current = 0;
          setAiServiceEnabled(true);
        } catch (err) {
          console.warn('AI Analysis service unavailable', err.message);
          aiFailureCount.current += 1;
          if (aiFailureCount.current >= 2) {
            setWarning("CRITICAL: AI PROCTORING DISCONNECTED! Attempting to reconnect...");
          }
        }
      }
    }, 3000); 

    return () => clearInterval(aiIntervalRef.current);
  }, [aiServiceEnabled, examId]);

  const processProctoringMetrics = async (data) => {
    setLatestAiMetrics(data); // STORE FOR HEARTBEAT
    
    // NEW: Alert if no face is detected
    if (data.face_count === 0) {
      await reportAlert('NO_FACE_DETECTED', "Student is not visible in the camera frame.");
    }

    const token = localStorage.getItem('token');

    // NEW: Look away logic (4 seconds)
    if (data.details.includes('LOOKING_SIDE') || data.details.includes('LOOKING_DOWN')) {
      lookAwayCounter.current += 1;
      if (lookAwayCounter.current >= 2) { // 2 intervals of 3 seconds = >4s
         await reportAlert('LOOKING_AWAY', "Student has been looking away for more than 4 seconds.");
         setWarning("SECURITY ALERT: Please look at the screen.");
      }
    } else {
      lookAwayCounter.current = 0;
    }

    // 1. Handle Looking Down + Hands Hidden (3 second timer)
    if (data.details.includes('EYES_DOWN_HANDS_HIDDEN')) {
      if (!showHandAlert) {
        setShowHandAlert(true);
        setWarning("HANDS NOT VISIBLE! Please raise your hands and show them in the camera NOW.");
        
        // Start 3 second countdown
        handAlertTimer.current = setTimeout(async () => {
           // If we reach here, student failed to show hands
           setWarning("SECURITY VIOLATION: Failed to verify hands. Admin notified.");
           await reportAlert('HANDS_VERIFICATION_FAILED', "Student failed to show hands within 3 seconds of looking down.");
        }, 3000);
      }
    } else if (data.hands_visible && showHandAlert) {
      // Student complied! Clear alert
      setShowHandAlert(false);
      setWarning("");
      if (handAlertTimer.current) clearTimeout(handAlertTimer.current);
    }

    // 2. Handle Multi-person or Forbidden Objects
    if (data.details.includes('MULTIPLE_FACES_DETECTED')) {
      await reportAlert('MULTI_PERSON_DETECTED', "Someone else was seen in the camera frame.");
    }
    
    if (data.detected_objects.length > 0) {
      setWarning(`FORBIDDEN OBJECT DETECTED: ${data.detected_objects.join(', ')}! Please remove it immediately.`);
      setTimeout(() => setWarning(''), 5000);
      await reportAlert('FORBIDDEN_OBJECT_DETECTED', `Forbidden item detected: ${data.detected_objects.join(', ')}`);
    }

    // Log suspicious behavior generally
    if (data.suspicious) {
      await axios.post(`${API_BASE_URL}/api/ai/behavior-log`, {
        examId,
        eventType: data.details.join(','),
        confidence: 0.9,
        details: JSON.stringify(data)
      }, { headers: { Authorization: `Bearer ${token}` } });
    }
  };

  const reportAlert = async (type, detail) => {
    const token = localStorage.getItem('token');
    const snapshot = canvasRef.current.toDataURL('image/jpeg');
    
    await axios.post(`${API_BASE_URL}/api/ai/alert`, {
      examId,
      alertType: type,
      snapshot
    }, { headers: { Authorization: `Bearer ${token}` } });

    if (socket) {
      socket.emit('proctor_signal', {
        userId: user.id,
        userName: user.name,
        examId: examId,
        type,
        detail,
        snapshot,
        timestamp: new Date()
      });
    }
  };

  const handleDisqualification = async (reason) => {
    const token = localStorage.getItem('token');
    await reportAlert('DISQUALIFIED', `Student disqualified: ${reason}`);
    navigate('/');
  };

  const handleAnswerChange = (optionLetter) => {
    setAnswers({ ...answers, [questions[currentQuestion].question_id]: optionLetter });
  };

  const handleSubmit = async () => {
    if (questions.length === 0) {
      alert('Error: No active questions found for this exam. Contact administrator.');
      return;
    }

    if (window.confirm('Are you sure you want to submit?')) {
      const token = localStorage.getItem('token');
      try {
        await axios.post(`${API_BASE_URL}/api/exam/submit`, {
          examId,
          answers 
        }, { headers: { Authorization: `Bearer ${token}` } });

        alert(`Exam submitted successfully!`);
        navigate('/');
      } catch (err) {
        alert('Submission failed: ' + (err.response?.data || err.message));
      }
    }
  };

  const startExamFlow = () => {
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen()
        .then(() => {
          setHasStartedExam(true);
          setIsFullScreenActive(true);
        })
        .catch(err => {
          alert("CRITICAL: You must allow fullscreen to take this exam. Please try again.");
        });
    }
  };

  return (
    <div className="relative min-h-[85vh]">
      {/* SECURE OVERLAY: Start/Resume Exam */}
      {(!hasStartedExam || !isFullScreenActive) && (
        <div className="fixed inset-0 z-[100] bg-slate-950 flex items-center justify-center p-6 text-center backdrop-blur-md">
          <div className="max-w-md w-full space-y-8 animate-in zoom-in duration-500">
            <div className="h-24 w-24 bg-indigo-600/20 rounded-3xl flex items-center justify-center mx-auto mb-6">
              <ShieldAlert size={48} className="text-indigo-500" />
            </div>
            <div className="space-y-4">
              <h1 className="text-4xl font-black tracking-tight">SECURE MODE</h1>
              <p className="text-slate-400 leading-relaxed">
                This examination requires a secure, full-screen environment. 
                Tab switching and window resizing are strictly prohibited.
              </p>
            </div>
            
            <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-400 text-sm font-medium">
              Click the button below to {hasStartedExam ? 'RESUME' : 'START'} and lock your browser.
            </div>

            <button 
              onClick={startExamFlow}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 rounded-2xl shadow-xl shadow-indigo-500/20 transition-all active:scale-95 flex items-center justify-center space-x-3"
            >
              <Play size={20} />
              <span>{hasStartedExam ? 'RESUME EXAMINATION' : 'ENTER SECURE MODE'}</span>
            </button>

            <p className="text-[10px] text-slate-600 uppercase tracking-widest font-bold">
              AI Proctoring Engine v2.5 Stable
            </p>
          </div>
        </div>
      )}

      <div className={`grid grid-cols-1 lg:grid-cols-4 gap-8 ${(!hasStartedExam || !isFullScreenActive) ? 'blur-2xl pointer-events-none' : ''}`}>
        <div className="lg:col-span-3 space-y-6">
          <div className="glass p-6 rounded-2xl">
            <div className="flex justify-between items-center mb-8 border-b border-slate-800 pb-4">
              <h2 className="text-xl font-bold">Question {currentQuestion + 1} of {questions.length}</h2>
              <div className="flex items-center space-x-2 text-indigo-400">
                <Clock size={20} />
                <span className="font-mono text-lg">{Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}</span>
              </div>
            </div>

            {questions.length > 0 && (
              <div className="space-y-8">
                <p className="text-xl text-slate-200">{questions[currentQuestion].question_text}</p>
                
                <div className="grid grid-cols-1 gap-4">
                  {['A', 'B', 'C', 'D'].map((letter) => (
                    <button
                      key={letter}
                      onClick={() => handleAnswerChange(letter)}
                      className={`p-4 rounded-xl text-left border-2 transition-all ${
                        answers[questions[currentQuestion].question_id] === letter
                          ? 'border-indigo-500 bg-indigo-500/10 shadow-lg shadow-indigo-500/5'
                          : 'border-slate-800 hover:border-slate-700 bg-slate-900/50'
                      }`}
                    >
                      <div className="flex items-center space-x-4">
                          <div className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center font-bold ${answers[questions[currentQuestion].question_id] === letter ? 'border-indigo-500 bg-indigo-500 text-white' : 'border-slate-700 text-slate-500'}`}>
                              {letter}
                          </div>
                          <span className="text-slate-200">{questions[currentQuestion][`option${letter}`]}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-between mt-10">
              <button 
                disabled={currentQuestion === 0}
                onClick={() => setCurrentQuestion(q => q - 1)}
                className="px-6 py-2 rounded-lg border border-slate-700 disabled:opacity-30"
              >
                Previous
              </button>
              
              {currentQuestion === questions.length - 1 ? (
                <button 
                  onClick={handleSubmit}
                  className="btn-primary px-10"
                >
                  Submit Exam
                </button>
              ) : (
                <button 
                  onClick={() => setCurrentQuestion(q => q + 1)}
                  className="btn-primary px-10"
                >
                  Next Question
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Monitoring Section */}
        <div className={isCheckingSurroundings ? "fixed inset-0 z-[120] bg-slate-950 flex flex-col items-center justify-center p-6" : "lg:col-span-1 space-y-6"}>
          <div className={`glass p-4 rounded-2xl bg-slate-900/60 overflow-hidden relative ${isCheckingSurroundings ? 'w-full max-w-3xl aspect-video mb-8 border-4 border-rose-500/50 shadow-2xl shadow-rose-500/20' : ''}`}>
            <div className="flex items-center space-x-2 mb-4 text-sm font-semibold text-slate-400">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
              <span>{isCheckingSurroundings ? 'SURROUNDINGS VERIFICATION' : 'LIVE PROCTORING ACTIVE'}</span>
            </div>
            
            <video 
              ref={videoRef} 
              autoPlay 
              muted 
              className="w-full h-full object-contain rounded-xl transform scale-x-[-1]"
            />
            <canvas ref={canvasRef} width="640" height="480" className="hidden" />

            {warning && !isCheckingSurroundings && (
              <div className="absolute inset-x-4 top-20 bg-rose-600 p-4 rounded-xl shadow-2xl animate-bounce flex items-start space-x-3 text-sm">
                <AlertTriangle className="flex-shrink-0 mt-0.5" />
                <span>{warning}</span>
              </div>
            )}
          </div>

          {isCheckingSurroundings && (
            <div className="text-center space-y-6 w-full max-w-3xl animate-in slide-in-from-bottom-4">
               <h2 className="text-2xl md:text-3xl font-black text-rose-500 animate-pulse">{surroundingsWarning}</h2>
               <p className="text-slate-400">The admin is reviewing your live feed. Please pan your camera around your workspace.</p>
               <button 
                 onClick={completeSurroundingsCheck}
                 className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-4 px-8 rounded-2xl shadow-xl shadow-emerald-500/20 w-full text-lg transition-all active:scale-95 flex items-center justify-center space-x-3"
               >
                 <CheckCircle size={24} />
                 <span>I HAVE SHOWN MY SURROUNDINGS</span>
               </button>
            </div>
          )}

          {!isCheckingSurroundings && (
            <div className="glass p-6 rounded-2xl bg-indigo-900/10 border-indigo-500/20">
              <h3 className="font-bold mb-4 flex items-center space-x-2">
                <ShieldAlert size={18} className="text-indigo-400" />
                <span>Integrity Status</span>
              </h3>
              <ul className="space-y-3 text-sm">
                <li className="flex justify-between">
                  <span className="text-slate-400">Gaze Tracking</span>
                  <span className={aiServiceEnabled ? "text-emerald-500" : "text-amber-500 italic"}>
                    {aiServiceEnabled ? "Active" : "Paused (Service Unavailable)"}
                  </span>
                </li>
                <li className="flex justify-between">
                  <span className="text-slate-400">Face Recognition</span>
                  <span className={aiServiceEnabled ? "text-emerald-500" : "text-amber-500 italic"}>
                    {aiServiceEnabled ? "Verified" : "Paused"}
                  </span>
                </li>
                <li className="flex justify-between">
                  <span className="text-slate-400">Network Quality</span>
                  <span className="text-emerald-500">Stable</span>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExamSession;
