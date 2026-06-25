import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { BarChart4, Users, Award, FileText, Search, Download, ChevronLeft, ArrowLeft, CheckCircle, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import API_BASE_URL from '../apiConfig';

const ResultDashboard = () => {
    const [results, setResults] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedExamId, setSelectedExamId] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchResults = async () => {
            try {
                const token = localStorage.getItem('token');
                const { data } = await axios.get(`${API_BASE_URL}/api/results`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setResults(data);
                
                // Handle deep link via query param
                const params = new URLSearchParams(window.location.search);
                const exId = params.get('examId');
                if (exId) {
                    setSelectedExamId(Number(exId));
                }
            } catch (err) {
                console.error('Failed to fetch results', err);
            } finally {
                setLoading(false);
            }
        };
        fetchResults();
    }, []);

    // Group results by exam for the Exams List view
    const examsGrouped = results.reduce((acc, r) => {
        const id = r.exam_id;
        const name = r.exam_name || r.exam_title || `Exam #${id}`;
        if (!acc[id]) {
            acc[id] = { 
                exam_id: id, 
                exam_name: name, 
                submissions: [],
                totalScore: 0
            };
        }
        acc[id].submissions.push(r);
        acc[id].totalScore += Number(r.score);
        return acc;
    }, {});

    const examList = Object.values(examsGrouped).map(exam => ({
        ...exam,
        avgScore: (exam.totalScore / exam.submissions.length).toFixed(1)
    }));

    const handleDownloadCSV = (exam) => {
        const headers = ["Student Name", "Score", "Percentage", "Status", "Date"];
        const rows = exam.submissions.map(s => [
            s.student_name,
            s.score,
            `${s.percentage?.toFixed(1)}%`,
            s.status,
            new Date(s.created_at).toLocaleDateString()
        ]);
        
        let csvContent = "data:text/csv;charset=utf-8," 
            + headers.join(",") + "\n"
            + rows.map(e => e.join(",")).join("\n");
            
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `${exam.exam_name}_results.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
            <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-slate-400 font-medium animate-pulse">Gathering academic records...</p>
        </div>
    );

    const selectedExam = selectedExamId ? examsGrouped[selectedExamId] : null;
    const filteredResults = selectedExam ? selectedExam.submissions.filter(r => 
        (r.student_name || '').toLowerCase().includes(searchTerm.toLowerCase())
    ) : [];

    const filteredExamList = examList.filter(e => 
        e.exam_name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-700">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h1 className="text-4xl font-black text-white tracking-tight flex items-center gap-3">
                        <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-600/20">
                            <BarChart4 size={28} />
                        </div>
                        {selectedExamId ? 'Exam Analysis' : 'Examination Results'}
                    </h1>
                    <p className="text-slate-400 mt-2">
                        {selectedExamId ? `Detailed performance breakdown for ${selectedExam?.exam_name}` : 'Select an exam to view detailed student performances.'}
                    </p>
                </div>
                
                <div className="flex items-center gap-3">
                    <div className="relative group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-indigo-400 transition-colors" size={20} />
                        <input 
                            type="text" 
                            placeholder={selectedExamId ? "Search students..." : "Search exams..."}
                            className="bg-slate-900 border border-slate-800 rounded-2xl pl-12 pr-6 py-3 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 w-full md:w-64 transition-all"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            {selectedExamId ? (
                // DRILL DOWN VIEW: Student Results for Selected Exam
                <div className="space-y-6">
                    <div className="flex items-center justify-between">
                        <button 
                            onClick={() => {
                                setSelectedExamId(null);
                                window.history.pushState({}, '', '/admin/results');
                                setSearchTerm('');
                            }}
                            className="flex items-center space-x-2 text-slate-400 hover:text-white transition-all group"
                        >
                            <div className="p-2 bg-slate-900 rounded-lg group-hover:bg-slate-800">
                                <ChevronLeft size={20} />
                            </div>
                            <span className="font-medium">Back to Exams List</span>
                        </button>
                        
                        <button 
                            onClick={() => handleDownloadCSV(selectedExam)}
                            className="flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-emerald-600/20"
                        >
                            <Download size={18} />
                            <span>Download CSV</span>
                        </button>
                    </div>

                    <div className="glass rounded-[2rem] overflow-hidden border-white/5 shadow-2xl">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-slate-950/50 border-b border-white/5">
                                    <tr>
                                        <th className="px-8 py-5 text-xs font-black uppercase tracking-widest text-slate-500">Student Name</th>
                                        <th className="px-8 py-5 text-xs font-black uppercase tracking-widest text-slate-500">Score</th>
                                        <th className="px-8 py-5 text-xs font-black uppercase tracking-widest text-slate-500">Percentage</th>
                                        <th className="px-8 py-5 text-xs font-black uppercase tracking-widest text-slate-500">Status</th>
                                        <th className="px-8 py-5 text-xs font-black uppercase tracking-widest text-slate-500">Date</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {filteredResults.map((r) => (
                                        <tr key={r.result_id} className="hover:bg-white/[0.02] transition-colors group">
                                            <td className="px-8 py-6 font-bold text-slate-200">
                                                <div className="flex items-center space-x-3">
                                                    <div className="w-10 h-10 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                                                        {(r.student_name || 'U').charAt(0)}
                                                    </div>
                                                    <span>{r.student_name || 'Anonymous'}</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6 text-slate-300 font-mono font-bold">{r.score}</td>
                                            <td className="px-8 py-6">
                                                <div className="flex items-center space-x-3">
                                                    <div className="w-16 bg-slate-800 h-1.5 rounded-full overflow-hidden">
                                                        <div className="bg-gradient-to-r from-indigo-500 to-indigo-400 h-full" style={{ width: `${Math.min(r.percentage, 100)}%` }}></div>
                                                    </div>
                                                    <span className="text-sm font-black text-slate-400">{r.percentage?.toFixed(1)}%</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter border ${
                                                    r.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                                                }`}>
                                                    {r.status === 'Completed' ? <CheckCircle size={10} className="mr-1" /> : <XCircle size={10} className="mr-1" />}
                                                    {r.status}
                                                </div>
                                            </td>
                                            <td className="px-8 py-6 text-sm text-slate-500 font-medium">{new Date(r.created_at).toLocaleDateString()}</td>
                                        </tr>
                                    ))}
                                    {filteredResults.length === 0 && (
                                        <tr>
                                            <td colSpan="5" className="px-8 py-20 text-center text-slate-500">
                                                No results found for this selection.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            ) : (
                // MAIN VIEW: Exam List Grid
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {filteredExamList.length > 0 ? (
                        filteredExamList.map((exam) => (
                            <div 
                                key={exam.exam_id} 
                                onClick={() => {
                                    setSelectedExamId(exam.exam_id);
                                    setSearchTerm('');
                                }}
                                className="glass group p-8 rounded-[2.5rem] hover:border-indigo-500/50 cursor-pointer transition-all hover:-translate-y-2 relative overflow-hidden"
                            >
                                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/10 blur-[60px] -mr-16 -mt-16 group-hover:bg-indigo-600/20 transition-all"></div>
                                
                                <div className="w-16 h-16 bg-slate-900 rounded-3xl flex items-center justify-center mb-6 group-hover:bg-indigo-600 transition-all duration-500">
                                    <BarChart4 size={28} className="text-indigo-500 group-hover:text-white transition-colors" />
                                </div>
                                
                                <h3 className="text-2xl font-black mb-1 text-slate-100 group-hover:text-white transition-colors capitalize">{exam.exam_name}</h3>
                                <p className="text-sm text-slate-500 mb-8 font-medium">Academic Session ID #{exam.exam_id}</p>
                                
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-slate-950/40 p-4 rounded-2xl border border-white/5 shadow-inner">
                                        <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest mb-1">Students</p>
                                        <p className="text-xl font-black text-white">{exam.submissions.length}</p>
                                    </div>
                                    <div className="bg-slate-950/40 p-4 rounded-2xl border border-white/5 shadow-inner">
                                        <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest mb-1">Avg Score</p>
                                        <p className="text-xl font-black text-emerald-400">{exam.avgScore}</p>
                                    </div>
                                </div>
                                
                                <div className="mt-8 flex items-center justify-between">
                                    <span className="text-xs font-black text-indigo-400 uppercase tracking-widest opacity-0 group-hover:opacity-100 translate-x-4 group-hover:translate-x-0 transition-all">Review Submissions</span>
                                    <div className="p-2 rounded-full bg-slate-800 text-slate-400 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-lg">
                                        <ChevronLeft size={20} className="rotate-180" />
                                    </div>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="col-span-full glass p-24 rounded-[3rem] text-center">
                            <BarChart4 size={64} className="mx-auto mb-6 text-slate-800" />
                            <h2 className="text-2xl font-black text-white mb-2">No Records Found</h2>
                            <p className="text-slate-500 max-w-sm mx-auto">Either no exams have been conducted yet, or your search didn't match any titles.</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default ResultDashboard;
