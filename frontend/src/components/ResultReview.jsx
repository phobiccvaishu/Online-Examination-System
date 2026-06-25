import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import API_BASE_URL from '../apiConfig';
import { CheckCircle, XCircle, ChevronLeft, Award } from 'lucide-react';

const ResultReview = () => {
  const { examId } = useParams();
  const [reviewData, setReviewData] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem('token');
        const [reviewRes, resultRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/api/exam/review/${examId}`, {
            headers: { Authorization: `Bearer ${token}` }
          }),
          axios.get(`${API_BASE_URL}/api/results/my/${examId}`, {
            headers: { Authorization: `Bearer ${token}` }
          })
        ]);
        setReviewData(reviewRes.data);
        setResult(resultRes.data);
      } catch (err) {
        console.error('Failed to fetch review data', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [examId]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <div className="flex flex-col items-center space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-400 font-medium animate-pulse">Analyzing your performance...</p>
      </div>
    </div>
  );

  if (!result && reviewData.length === 0) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <div className="glass p-12 rounded-3xl text-center max-w-md">
        <Award size={48} className="mx-auto mb-4 text-slate-600 opacity-20" />
        <h2 className="text-xl font-bold mb-2">No Review Found</h2>
        <p className="text-slate-400 mb-6">We couldn't find any submission data for this exam.</p>
        <Link to="/student-dashboard" className="btn-primary inline-flex items-center space-x-2">
          <ChevronLeft size={18} />
          <span>Go to Dashboard</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8 animate-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center justify-between">
        <Link to="/student-dashboard" className="flex items-center space-x-2 text-slate-400 hover:text-white transition-all group">
          <div className="p-2 bg-slate-900 rounded-lg group-hover:bg-slate-800">
            <ChevronLeft size={20} />
          </div>
          <span className="font-medium">Back to Dashboard</span>
        </Link>
        <div className="bg-indigo-500/10 text-indigo-400 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest border border-indigo-500/20">
          Exam Session #{examId}
        </div>
      </div>

      <div className="glass p-8 rounded-3xl border-indigo-500/20 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/20 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-600/10 blur-[100px] -mr-32 -mt-32"></div>
        
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-2">
            <h1 className="text-4xl font-black text-white tracking-tight">{result?.exam_name || 'Evaluation Results'}</h1>
            <p className="text-slate-400 max-w-md">Review every question, check the correct answers, and understand your performance breakdown.</p>
          </div>
          
          <div className="flex items-center space-x-4 bg-slate-950/60 p-5 rounded-2xl border border-white/5 shadow-2xl">
            <div className="h-14 w-14 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-600/20">
              <Award className="text-white" size={28} />
            </div>
            <div>
              <div className="text-3xl font-black text-white leading-tight">
                {result?.score ?? 0} <span className="text-sm font-medium text-slate-500">/ {result?.total_marks ?? '??'}</span>
              </div>
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-400 mt-1">
                {result?.percentage?.toFixed(1) ?? '0.0'}% Final Score
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex items-center space-x-4 px-2">
            <h2 className="text-2xl font-black text-white">Question Analysis</h2>
            <div className="h-px flex-1 bg-slate-800"></div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">{reviewData.length} Items</span>
        </div>

        {reviewData.length === 0 ? (
          <div className="glass p-12 rounded-2xl text-center text-slate-500">
            <p>Individual question data is not currently available for this exam.</p>
          </div>
        ) : (
          reviewData.map((q, index) => {
            const isCorrect = String(q.chosen_option).toUpperCase() === String(q.correct_option).toUpperCase();
            const wasSkipped = !q.chosen_option;
            
            return (
              <div key={q.question_id} className={`glass p-6 rounded-2xl border-l-4 transition-all hover:translate-x-1 duration-300 ${isCorrect ? 'border-emerald-500/50 shadow-emerald-500/5' : wasSkipped ? 'border-amber-500/50 shadow-amber-500/5' : 'border-rose-500/50 shadow-rose-500/5'}`}>
                <div className="flex items-start justify-between mb-6">
                  <div className="space-y-1">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-2 block">Item #{index + 1}</span>
                    <h3 className="text-lg text-slate-100 font-bold leading-relaxed">{q.question_text}</h3>
                  </div>
                  <div className={`p-2 rounded-xl ${isCorrect ? 'bg-emerald-500/10' : wasSkipped ? 'bg-amber-500/10' : 'bg-rose-500/10'}`}>
                    {isCorrect ? (
                      <CheckCircle className="text-emerald-500" size={24} />
                    ) : (
                      <XCircle className={`${wasSkipped ? 'text-amber-500' : 'text-rose-500'}`} size={24} />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {['A', 'B', 'C', 'D'].map((opt) => {
                    const optionLabel = `option${opt}`;
                    const isSelected = String(q.chosen_option).toUpperCase() === opt;
                    const isCorrectOpt = String(q.correct_option).toUpperCase() === opt;
                    
                    let bgClass = 'bg-slate-900/40 border-white/5';
                    let textClass = 'text-slate-400';
                    let ringClass = '';
                    
                    if (isCorrectOpt) {
                      bgClass = 'bg-emerald-500/10 border-emerald-500/30';
                      textClass = 'text-emerald-400 font-bold';
                      ringClass = 'ring-1 ring-emerald-500/20';
                    } else if (isSelected && !isCorrect) {
                      bgClass = 'bg-rose-500/10 border-rose-500/30';
                      textClass = 'text-rose-400 font-bold';
                      ringClass = 'ring-1 ring-rose-500/20';
                    }

                    return (
                      <div key={opt} className={`p-4 rounded-xl border-2 flex items-center justify-between transition-all duration-300 ${bgClass} ${ringClass}`}>
                        <div className="flex items-center space-x-4">
                          <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black transition-colors ${isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-500'}`}>
                            {opt}
                          </span>
                          <span className={`${textClass} text-sm`}>{q[optionLabel]}</span>
                        </div>
                        {isSelected && (
                          <span className="text-[9px] font-black uppercase tracking-widest px-2 py-1 bg-white/5 rounded text-white/40">
                            Selection
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                
                {!isCorrect && q.chosen_option && (
                  <div className="mt-6 p-4 bg-emerald-500/10 rounded-xl border border-emerald-500/20 flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                        <CheckCircle size={14} className="text-white" />
                    </div>
                    <p className="text-sm font-medium text-emerald-400">
                      The correct answer is option <strong className="bg-emerald-500/20 px-2 py-0.5 rounded ml-1">{q.correct_option}</strong>
                    </p>
                  </div>
                )}
                {wasSkipped && (
                   <div className="mt-6 p-4 bg-amber-500/10 rounded-xl border border-amber-500/20 flex items-center gap-3">
                    <AlertCircle size={20} className="text-amber-500 shrink-0" />
                    <p className="text-sm font-medium text-amber-400">You did not provide an answer for this question.</p>
                   </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ResultReview;
