import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { PlusCircle, Trash, Save, ChevronDown, ListTodo } from 'lucide-react';
import API_BASE_URL from '../apiConfig';

const QuestionManager = () => {
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [questions, setQuestions] = useState([]);
  const [newQuestion, setNewQuestion] = useState({
    text: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correct_option: 'A',
    marks: 1
  });

  useEffect(() => {
    const fetchExams = async () => {
      try {
        const token = localStorage.getItem('token');
        const { data } = await axios.get(`${API_BASE_URL}/api/exams`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setExams(data);
      } catch (err) {
        console.error('Fetch exams failed');
      }
    };
    fetchExams();
  }, []);

  const fetchQuestions = async (examId) => {
    try {
      const token = localStorage.getItem('token');
      const { data } = await axios.get(`${API_BASE_URL}/api/questions/${examId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setQuestions(data);
    } catch (err) {
      console.error('Fetch questions failed');
    }
  };

  const handleExamChange = (e) => {
    const id = e.target.value;
    setSelectedExamId(id);
    if (id) fetchQuestions(id);
    else setQuestions([]);
  };

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    if (!selectedExamId) return alert('Select an exam first');
    
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${API_BASE_URL}/api/questions`, {
        exam_id: selectedExamId,
        question_text: newQuestion.text,
        optionA: newQuestion.optionA,
        optionB: newQuestion.optionB,
        optionC: newQuestion.optionC,
        optionD: newQuestion.optionD,
        correct_option: newQuestion.correct_option,
        marks: newQuestion.marks
      }, { headers: { Authorization: `Bearer ${token}` } });
      
      setNewQuestion({
        text: '',
        optionA: '',
        optionB: '',
        optionC: '',
        optionD: '',
        correct_option: 'A',
        marks: 1
      });
      fetchQuestions(selectedExamId);
    } catch (err) {
      alert('Failed to add question: ' + (err.response?.data || err.message));
    }
  };

  const handleDeleteQuestion = async (id) => {
    if (!window.confirm('Delete this question?')) return;
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API_BASE_URL}/api/questions/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchQuestions(selectedExamId);
    } catch (err) {
      console.error('Delete failed');
    }
  };

  return (
    <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-700">
      <div>
        <h1 className="text-2xl font-bold">Question Bank</h1>
        <p className="text-slate-400 text-sm">Design questions and multiple-choice options for your exams.</p>
      </div>

      <div className="flex items-center space-x-4">
        <label className="text-sm font-semibold text-slate-300">Select Exam:</label>
        <div className="relative">
          <select 
            className="input-field pr-10 appearance-none bg-slate-900 border-slate-700"
            value={selectedExamId}
            onChange={handleExamChange}
          >
            <option value="">-- Choose an Exam --</option>
            {exams.map(e => <option key={e.exam_id} value={e.exam_id}>{e.exam_name}</option>)}
          </select>
          <ChevronDown className="absolute right-3 top-2.5 text-slate-500 pointer-events-none" size={18} />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {/* Question Builder */}
        <div className="glass p-8 rounded-2xl bg-indigo-600/5">
          <div className="flex items-center space-x-3 mb-6">
            <PlusCircle className="text-indigo-500" />
            <h2 className="text-xl font-bold">Add Question</h2>
          </div>

          <form onSubmit={handleAddQuestion} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-2">Question Text</label>
              <textarea 
                className="input-field w-full min-h-[100px]"
                placeholder="Enter your question here..."
                value={newQuestion.text}
                onChange={(e) => setNewQuestion({...newQuestion, text: e.target.value})}
                required
              />
            </div>

            <div className="space-y-4">
              <label className="block text-sm font-medium text-slate-400">Options (Select the correct one)</label>
              
              {['A', 'B', 'C', 'D'].map((letter) => (
                <div key={letter} className="flex items-center space-x-3 group">
                  <input 
                    type="radio" 
                    name="correct_option" 
                    checked={newQuestion.correct_option === letter} 
                    onChange={() => setNewQuestion({...newQuestion, correct_option: letter})}
                    className="w-5 h-5 text-indigo-600 bg-slate-800 border-slate-700 focus:ring-0"
                  />
                  <input 
                    type="text" 
                    className="input-field w-full group-hover:border-slate-600 transition-colors"
                    placeholder={`Option ${letter}`}
                    value={newQuestion[`option${letter}`]}
                    onChange={(e) => setNewQuestion({...newQuestion, [`option${letter}`]: e.target.value})}
                    required
                  />
                </div>
              ))}
            </div>

            <div className="w-1/3">
              <label className="block text-sm font-medium text-slate-400 mb-2">Marks</label>
              <input 
                type="number" 
                className="input-field w-full"
                value={newQuestion.marks}
                onChange={(e) => setNewQuestion({...newQuestion, marks: parseInt(e.target.value)})}
                required
              />
            </div>

            <button type="submit" className="w-full btn-primary py-4 mt-6 flex items-center justify-center space-x-2">
              <Save size={20} />
              <span>Add to Question Bank</span>
            </button>
          </form>
        </div>

        {/* Question List */}
        <div className="space-y-4">
          <div className="flex items-center space-x-3 mb-2">
            <ListTodo className="text-indigo-400" />
            <h2 className="text-xl font-bold">Current Questions ({questions.length})</h2>
          </div>
          
          <div className="space-y-4 max-h-[700px] overflow-y-auto pr-2 custom-scrollbar">
            {questions.length === 0 ? (
              <div className="glass p-12 text-center text-slate-500 rounded-2xl border-dashed">
                Select an exam to view its questions
              </div>
            ) : (
              questions.map((q, idx) => (
                <div key={q.question_id} className="glass p-6 rounded-2xl group transition-all hover:bg-slate-900/50">
                  <div className="flex justify-between items-start mb-4">
                    <span className="text-xs font-bold text-indigo-500 bg-indigo-500/10 px-2 py-0.5 rounded-full">Q{idx+1} ({q.marks} pts)</span>
                    <button onClick={() => handleDeleteQuestion(q.question_id)} className="text-slate-600 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all">
                      <Trash size={18} />
                    </button>
                  </div>
                  <p className="font-medium text-slate-200 mb-4">{q.question_text}</p>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    {['A', 'B', 'C', 'D'].map(letter => (
                      <div key={letter} className={`p-2 rounded-lg border ${q.correct_option === letter ? 'border-emerald-500/50 bg-emerald-500/5 text-emerald-400' : 'border-slate-800 bg-slate-900/50 text-slate-400 text-xs'}`}>
                        <span className="font-bold mr-2">{letter}:</span> {q[`option${letter}`]}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuestionManager;
