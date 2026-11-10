import React, { useState, useEffect } from 'react';
import { BookOpen, Car } from 'lucide-react';
import logo from './img/logo.png';
import {
  fetchSystemStatus, stageCall, stagePresetScenario,
  removeCall, resetBoard, runPhase1, runPhase2,
  runPhase3, executeAllPipeline,
} from './api';

import Tab1DispatchWorkbench from './components/Tab1DispatchWorkbench';
import Tab2WhiteBoxInspector from './components/Tab2WhiteBoxInspector';
import TheoryModal from './components/TheoryModal';
import { Button, LoadingBlock, Notice } from './components/ui';

const WORKSPACES = [
  { id: 'tab1', label: 'Live 911 Dispatch Workbench' },
  { id: 'tab2', label: 'Soft Computing White-Box Inspector' },
];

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
  const [notice, setNotice] = useState(null); // { message, retry? }

  const reportError = (prefix, err) => setNotice({ message: `${prefix}: ${err.message}` });

  const loadStatus = async () => {
    try {
      const data = await fetchSystemStatus();
      setStatusData(data);
      setNotice(null);
      if (!selectedCallId && data.staged_calls?.length > 0) {
        setSelectedCallId(data.staged_calls[0].call_id);
      }
    } catch (err) {
      console.error('Failed to load system status:', err);
      setNotice({
        message: 'Could not load system status. Check that the backend is running.',
        retry: true,
      });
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
      reportError('Error staging call', err);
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
      reportError('Error loading preset', err);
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
      reportError('Error deleting call', err);
    }
  };

  const handleResetBoard = async () => {
    try {
      await resetBoard();
      setGaResult(null);
      setSelectedCallId(null);
      await loadStatus();
    } catch (err) {
      reportError('Error resetting board', err);
    }
  };

  const handleRunPhase1 = async () => {
    setIsExecuting(true);
    try {
      await runPhase1();
      await loadStatus();
    } catch (err) {
      reportError('Phase 1 Error', err);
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
      reportError('Phase 2 Error', err);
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
      reportError('Phase 3 Error', err);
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
      reportError('Pipeline Error', err);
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
    <div className="flex min-h-screen flex-col">
      {/* ─── Header ─── */}
      <header className="sticky top-0 z-40 border-b border-line bg-white shadow-[0_4px_16px_-10px_rgba(53,96,200,0.35)]">
        <div className="h-1 bg-gradient-to-r from-accent via-violet to-teal" aria-hidden="true" />
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 pt-3 sm:px-6">
      <div className="flex items-center gap-4">
        {/* Logo */}
        <a href="#" className="flex-shrink-0">
          <img 
            src={logo} 
            alt="PRISM Logo" 
            className="h-10 w-auto object-contain"
          />
        </a>

        {/* Vertical Separator */}
        <div className="h-8 w-px bg-slate-300"></div>

        {/* 2-Line Subtitle */}
        <div className="text-xs font-medium text-slate-600 leading-tight">
          <div>Pre-Hospital Rough-Fuzzy Inference</div>
          <div>&amp; Spatial Metaheuristic Command System</div>
        </div>
      </div>
    

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">

            <label className="flex items-center gap-2 text-[13px] text-muted">
              <Car className="h-4 w-4" aria-hidden="true" />
              <span>Traffic</span>
              <select
                value={trafficMultiplier}
                onChange={(e) => setTrafficMultiplier(parseFloat(e.target.value))}
                className="field h-8 w-auto py-0 pr-7 text-[13px]"
              >
                <option value="1">Normal flow (1.0x)</option>
                <option value="1.6">Evening rush (1.6x)</option>
                <option value="2.4">Monsoon gridlock (2.4x)</option>
              </select>
            </label>

            <Button size="sm" icon={BookOpen} onClick={() => handleOpenTheory('overview')}>
              Formulas &amp; theory
            </Button>
          </div>
        </div>

        <nav
          className="mx-auto mt-2 flex max-w-[1680px] gap-1 overflow-x-auto px-4 sm:px-6"
          role="tablist"
          aria-label="Workspaces"
        >
          {WORKSPACES.map((ws) => {
            const active = activeTab === ws.id;
            return (
              <button
                key={ws.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(ws.id)}
                className={`-mb-px whitespace-nowrap rounded-t-lg border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-transparent text-muted hover:bg-canvas hover:text-ink'
                }`}
              >
                {ws.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* ─── Content ─── */}
      <main className="mx-auto w-full max-w-[1680px] flex-1 space-y-4 px-4 py-5 sm:px-6">
        {notice && (
          <Notice
            tone="crit"
            onDismiss={() => setNotice(null)}
            action={notice.retry ? { label: 'Retry', onClick: loadStatus } : undefined}
          >
            {notice.message}
          </Notice>
        )}

        {loading ? (
          <LoadingBlock>Connecting to the dispatch service…</LoadingBlock>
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
                isExecuting={isExecuting}
              />
            )}
          </>
        )}
      </main>

      <TheoryModal
        isOpen={isTheoryOpen}
        onClose={() => setIsTheoryOpen(false)}
        initialSection={theorySection}
      />
    </div>
  );
}