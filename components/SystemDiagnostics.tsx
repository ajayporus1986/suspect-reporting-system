
import React, { useState, useEffect, useRef } from 'react';
import { testAgent } from '../services/testSuite';
import { TestResult } from '../types';

const SystemDiagnostics: React.FC = () => {
    const [isRunning, setIsRunning] = useState(false);
    const [results, setResults] = useState<TestResult[]>([]);
    const [progress, setProgress] = useState(0);
    const [currentTestName, setCurrentTestName] = useState('');
    const logContainerRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom
    useEffect(() => {
        if (logContainerRef.current) {
            logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
        }
    }, [results]);

    const runDiagnostics = async () => {
        setIsRunning(true);
        setResults([]);
        setProgress(0);

        const totalEstimatedTests = 400; // Approximation for progress bar

        await testAgent.runFullDiagnostics((count, result) => {
            setResults(prev => [...prev, result]);
            setCurrentTestName(`[${result.category}] ${result.name}`);
            setProgress(Math.min((count / totalEstimatedTests) * 100, 100));
        });
        
        setIsRunning(false);
        setCurrentTestName('Diagnostics Complete');
        setProgress(100);
    };

    const passedCount = results.filter(r => r.status === 'PASS').length;
    const failCount = results.filter(r => r.status === 'FAIL').length;

    return (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
                        <span className="mr-2">🛡️</span> System Diagnostics Agent
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Enterprise Grade Automation Suite (400+ Tests)</p>
                </div>
                <button 
                    onClick={runDiagnostics} 
                    disabled={isRunning}
                    className={`w-full md:w-auto px-6 py-3 rounded-md font-bold text-white shadow-lg transition-all border border-transparent ${
                        isRunning 
                        ? 'bg-gray-700 cursor-not-allowed' 
                        : 'bg-gradient-to-r from-brand-600 to-blue-600 hover:from-brand-700 hover:to-blue-700 active:scale-95'
                    }`}
                >
                    {isRunning ? (
                        <span className="flex items-center justify-center">
                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Executing...
                        </span>
                    ) : '▶ Run Complete Audit'}
                </button>
            </div>

            {/* Progress Section */}
            <div className="mb-6 space-y-2">
                <div className="flex justify-between text-xs font-mono text-gray-600 dark:text-gray-300">
                    <span>Status: {isRunning ? 'RUNNING' : 'IDLE'}</span>
                    <span>{results.length} / ~400 Tests</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-4 dark:bg-gray-700 overflow-hidden shadow-inner">
                    <div 
                        className={`h-4 rounded-full transition-all duration-100 ease-out flex items-center justify-end pr-2 text-[8px] text-white font-bold ${isRunning ? 'bg-blue-500' : 'bg-green-500'}`} 
                        style={{ width: `${progress}%` }}
                    >
                        {Math.round(progress)}%
                    </div>
                </div>
                <div className="text-xs text-brand-600 font-mono truncate h-4">
                    {isRunning && `>>> ${currentTestName}`}
                </div>
            </div>

            {/* Stats Grid */}
            {results.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800 text-center">
                        <div className="text-3xl font-black text-green-600">{passedCount}</div>
                        <div className="text-xs uppercase font-bold text-green-800 dark:text-green-400 tracking-wider">Passed</div>
                    </div>
                    <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800 text-center">
                        <div className="text-3xl font-black text-orange-600">{failCount}</div>
                        <div className="text-xs uppercase font-bold text-orange-800 dark:text-orange-400 tracking-wider">Failed</div>
                    </div>
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800 text-center">
                        <div className="text-3xl font-black text-blue-600">{results.length}</div>
                        <div className="text-xs uppercase font-bold text-blue-800 dark:text-blue-400 tracking-wider">Total</div>
                    </div>
                    <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800 text-center">
                        <div className="text-3xl font-black text-purple-600">
                            {Math.round((passedCount / Math.max(results.length, 1)) * 100)}%
                        </div>
                        <div className="text-xs uppercase font-bold text-purple-800 dark:text-purple-400 tracking-wider">Health Score</div>
                    </div>
                </div>
            )}

            {/* Console Output */}
            <div 
                ref={logContainerRef}
                className="bg-black rounded-lg p-4 h-96 overflow-y-auto font-mono text-xs shadow-inner border border-gray-700 text-green-400 leading-relaxed"
            >
                {results.length === 0 && !isRunning && (
                    <div className="flex h-full items-center justify-center text-gray-600 flex-col opacity-50">
                        <div className="text-4xl mb-2">⌨️</div>
                        <p>Ready to execute diagnostic sequences...</p>
                    </div>
                )}
                
                {results.map((log, idx) => (
                    <div key={log.id} className={`mb-1 pb-1 border-b border-gray-900 flex items-start hover:bg-gray-900/50 transition-colors ${log.status === 'FAIL' ? 'bg-orange-900/20' : ''}`}>
                        <span className="text-gray-600 mr-2 select-none">{String(idx + 1).padStart(3, '0')}</span>
                        <span className="text-gray-500 mr-2 w-20">[{new Date(log.timestamp).toLocaleTimeString([], {hour12: false, hour:'2-digit', minute:'2-digit', second:'2-digit'})}]</span>
                        
                        <span className={`font-bold mr-2 w-24 uppercase ${
                            log.category === 'Security' ? 'text-yellow-500' :
                            log.category === 'IAM' ? 'text-purple-400' :
                            log.category === 'Forensics' ? 'text-cyan-400' :
                            'text-blue-400'
                        }`}>[{log.category}]</span>
                        
                        <span className="flex-1 break-words mr-4">{log.name}</span>
                        
                        <span className={`font-bold w-12 text-right ${log.status === 'PASS' ? 'text-green-500' : 'text-orange-500 animate-pulse'}`}>
                            {log.status}
                        </span>
                        
                        {log.status === 'FAIL' && (
                            <span className="ml-2 text-orange-400 text-[10px] border border-orange-800 px-1 rounded bg-orange-900/40">
                                {log.message}
                            </span>
                        )}
                    </div>
                ))}
                
                {isRunning && (
                    <div className="text-brand-400 animate-pulse mt-2 border-t border-dashed border-gray-700 pt-2">
                        _ Agent processing next sequence...
                    </div>
                )}
            </div>
        </div>
    );
};

export default SystemDiagnostics;
