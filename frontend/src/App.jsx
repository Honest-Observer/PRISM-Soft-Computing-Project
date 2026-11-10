import React, { useState, useEffect } from 'react';
import {
  Compass, ShieldCheck, Activity, Brain, Sliders,
  HelpCircle, RefreshCw, Car
} from 'lucide-react';
import {
  fetchSystemStatus, stageCall, stagePresetScenario,
  removeCall, resetBoard, runPhase1, runPhase2,
  runPhase3, executeAllPipeline
} from './api';

import Tab1DispatchWorkbench from './components/Tab1DispatchWorkbench';
import Tab2WhiteBoxInspector from './components/Tab2WhiteBoxInspector';
import Tab3VivaBenchmarkLab from './components/Tab3VivaBenchmarkLab';
import TheoryModal from './components/TheoryModal';

export default function App() {
  const [activeTab, setActiveTab] = useState('tab1'); // 'tab1' | 'tab2' | 'tab3'
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isExecuting, setIsExecuting] = useState(false);
  const [selectedCallId, setSelectedCallId] = useState(null);
  const [gaResult, setGaResult] = useState(null);
  const [trafficMultiplier, setTrafficMultiplier] = useState(1.0);
  const [isTheoryOpen, setIsTheoryOpen] = useState(false);
  const [theorySection, setTheorySection] = useState('overview');

  const loadStatus = async () => {
    try {
      const data = await fetchSystemStatus();
      setStatusData(data);
      if (!selectedCallId && data.staged_calls?.length > 0) {
        setSelectedCallId(data.staged_calls[0].call_id);
      }
    } catch (err) {
      console.error('Failed to load system status:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleStageCall = async (callInput) => {
    try {
      const res = await stageCall(callInput);
      await loadStatus();
      setSelectedCallId(res.call.call_id);
    } catch (err) {
      alert(`Error staging call: ${err.message}`);
    }
  };

  const handleStagePreset = async (scenario) => {
    try {
      const res = await stagePresetScenario(scenario);
      setGaResult(null);
      await loadStatus();
      if (res.calls && res.calls.length > 0) {
        setSelectedCallId(res.calls[0].call_id);
      } else {
        setSelectedCallId(null);
      }
    } catch (err) {
      alert(`Error loading preset: ${err.message}`);
    }
  };

  const handleDeleteCall = async (callId) => {
    try {
      await removeCall(callId);
      await loadStatus();
      if (selectedCallId === callId) {
        setSelectedCallId(null);
      }
    } catch (err) {
      alert(`Error deleting call: ${err.message}`);
    }
  };

  const handleResetBoard = async () => {
    try {
      await resetBoard();
      setGaResult(null);
      setSelectedCallId(null);
      await loadStatus();
    } catch (err) {
      alert(`Error resetting board: ${err.message}`);
    }
  };

  const handleRunPhase1 = async () => {
    setIsExecuting(true);
    try {
      await runPhase1();
      await loadStatus();
    } catch (err) {
      alert(`Phase 1 Error: ${err.message}`);
    } finally {
      setIsExecuting(false);
    }
  };

  const handleRunPhase2 = async () => {
    setIsExecuting(true);
    try {
      await runPhase2();
      await loadStatus();
    } catch (err) {
      alert(`Phase 2 Error: ${err.message}`);
    } finally {
      setIsExecuting(false);
    }
  };

  const handleRunPhase3 = async (customParams = {}) => {
    setIsExecuting(true);
    try {
      const params = {
        traffic_multiplier: trafficMultiplier,
        ...customParams,
      };
      const res = await runPhase3(params);
      setGaResult(res.ga_result);
      await loadStatus();
    } catch (err) {
      alert(`Phase 3 Error: ${err.message}`);
    } finally {
      setIsExecuting(false);
    }
  };

  const handleExecuteAll = async (customParams = {}) => {
    setIsExecuting(true);
    try {
      const params = {
        traffic_multiplier: trafficMultiplier,
        ...customParams,
      };
      const res = await executeAllPipeline(params);
      setGaResult(res.ga_result);
      await loadStatus();
    } catch (err) {
      alert(`Pipeline Error: ${err.message}`);
    } finally {
      setIsExecuting(false);
    }
  };

  const handleSelectCallForInspector = (callId) => {
    setSelectedCallId(callId);
    setActiveTab('tab2');
  };

  const handleOpenTheory = (section = 'overview') => {
    setTheorySection(section);
    setIsTheoryOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 flex flex-col font-sans">
      
      {/* ─── TOP NAVIGATION HEADER ─── */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40 shadow-sm">
        <div className="max-w-[1720px] mx-auto px-5 py-3 flex flex-wrap items-center justify-between gap-4">
          
          {/* Logo & Identity */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white font-black text-lg tracking-wider shadow">
              P
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight">PRISM-SC</h1>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30">
                  Soft Computing Dispatch
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Pre-Hospital Rough-Fuzzy Inference & Spatial Metaheuristic Command System
              </p>
            </div>
          </div>

          {/* Dataset Status Badge & Traffic Multiplier */}
          <div className="flex items-center gap-3 text-xs">
            {/* Dataset Badge */}
            <div className="px-3 py-1 rounded-md bg-slate-800 border border-slate-700 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="text-slate-300">
                {statusData?.dataset_source || 'Loading Dataset...'} ({statusData?.dataset_records || 1267} Records)
              </span>
            </div>

            {/* Traffic Multiplier */}
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-800 border border-slate-700">
              <Car className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-400 text-[11px]">Traffic:</span>
              <select
                value={trafficMultiplier}
                onChange={(e) => setTrafficMultiplier(parseFloat(e.target.value))}
                className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
              >
                <option value="1.0" className="bg-slate-900">Normal Flow (1.0x)</option>
                <option value="1.6" className="bg-slate-900">Evening Rush (1.6x)</option>
                <option value="2.4" className="bg-slate-900">Monsoon Gridlock (2.4x)</option>
              </select>
            </div>

            {/* Theory Modal Trigger */}
            <button
              onClick={() => handleOpenTheory('overview')}
              className="px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5 transition shadow"
            >
              <HelpCircle className="w-3.5 h-3.5" /> Formula & Theory
            </button>
          </div>

        </div>

        {/* 3 Top Workspace Tabs */}
        <div className="max-w-[1720px] mx-auto px-5 flex gap-1 border-t border-slate-800/80 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('tab1')}
            className={`py-2.5 px-4 border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'tab1'
                ? 'border-blue-400 text-white bg-slate-800/60'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Compass className="w-4 h-4" /> Tab 1: Live 911 Dispatch Workbench
          </button>
          <button
            onClick={() => setActiveTab('tab2')}
            className={`py-2.5 px-4 border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'tab2'
                ? 'border-blue-400 text-white bg-slate-800/60'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sliders className="w-4 h-4" /> Tab 2: Soft Computing White-Box Inspector
          </button>
          <button
            onClick={() => setActiveTab('tab3')}
            className={`py-2.5 px-4 border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'tab3'
                ? 'border-blue-400 text-white bg-slate-800/60'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Brain className="w-4 h-4" /> Tab 3: Viva Defense & Benchmark Lab
          </button>
        </div>
      </header>

      {/* ─── MAIN CONTENT ─── */}
      <main className="flex-1 max-w-[1720px] w-full mx-auto p-5">
        {loading ? (
          <div className="flex items-center justify-center py-24 text-slate-500 text-sm">
            <RefreshCw className="w-6 h-6 animate-spin mr-3 text-blue-600" />
            Initializing Soft Computing Kernel...
          </div>
        ) : (
          <>
            {activeTab === 'tab1' && (
              <Tab1DispatchWorkbench
                statusData={statusData}
                onRefreshStatus={loadStatus}
                onSelectCallForInspector={handleSelectCallForInspector}
                onStageCall={handleStageCall}
                onStagePreset={handleStagePreset}
                onResetBoard={handleResetBoard}
                onDeleteCall={handleDeleteCall}
                onRunPhase1={handleRunPhase1}
                onRunPhase2={handleRunPhase2}
                onRunPhase3={handleRunPhase3}
                onExecuteAll={handleExecuteAll}
                isExecuting={isExecuting}
              />
            )}

            {activeTab === 'tab2' && (
              <Tab2WhiteBoxInspector
                statusData={statusData}
                selectedCallId={selectedCallId}
                onSelectCallId={setSelectedCallId}
                onOpenTheory={handleOpenTheory}
                onRerunGA={handleRunPhase3}
                gaResult={gaResult}
              />
            )}

            {activeTab === 'tab3' && (
              <Tab3VivaBenchmarkLab onOpenTheory={handleOpenTheory} />
            )}
          </>
        )}
      </main>

      {/* ─── ON-DEMAND THEORY MODAL ─── */}
      <TheoryModal
        isOpen={isTheoryOpen}
        onClose={() => setIsTheoryOpen(false)}
        initialSection={theorySection}
      />

    </div>
  );
}

