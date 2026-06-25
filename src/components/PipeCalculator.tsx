import React, { useState, useEffect } from 'react';
import { FileText, Info, Save, Check, Copy, ListRestart, HelpCircle } from 'lucide-react';
import { calcPipe } from '../lib/calc';
import { CalculationHistoryItem } from '../types';

interface PipeCalculatorProps {
  onSaveHistory: (item: Omit<CalculationHistoryItem, 'id' | 'timestamp'>) => void;
  initialData?: {
    needLength?: string;
    isLaser?: boolean;
    rawText?: string;
  };
}

export const PipeCalculator: React.FC<PipeCalculatorProps> = ({
  onSaveHistory,
  initialData,
}) => {
  const [needLength, setNeedLength] = useState('');
  const [isLaser, setIsLaser] = useState<boolean>(true); // Default to Laser Cutting

  const [copied, setCopied] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [note, setNote] = useState('');

  // Batch Mode states
  const [calcMode, setCalcMode] = useState<'single' | 'batch'>('single');
  const [batchText, setBatchText] = useState<string>('');

  // Sync initialData if routed by SmartRouter
  useEffect(() => {
    if (initialData) {
      if (initialData.needLength) setNeedLength(initialData.needLength);
      if (initialData.isLaser !== undefined) setIsLaser(initialData.isLaser);
      setIsSaved(false);
    }
  }, [initialData]);

  // Reset save state on change
  useEffect(() => {
    setIsSaved(false);
  }, [needLength, isLaser]);

  // Calculations
  const isLengthValid = !isNaN(parseFloat(needLength)) && parseFloat(needLength) > 0;
  const L_req = parseFloat(needLength);

  let warning = '';
  let reportText = '';
  let detailSummary = '';
  let finalN = 0;
  let finalSafeLength = 0;
  let cutLoss = isLaser ? 2 : 3;
  let endLoss = 0;
  let initialN = 0;
  let isRecalculated = false;

  if (!needLength) {
    warning = '请输入单管需求长度 (MM)';
  } else if (!isLengthValid) {
    warning = '请输入合法的单管长度数值';
  } else {
    const res = calcPipe(L_req, isLaser);
    if (res.ok === false) {
      warning = res.reason;
    } else {
      finalN = res.finalN;
      finalSafeLength = res.finalSafeLength;
      initialN = res.initialN;
      cutLoss = res.cutLoss;
      endLoss = res.endLoss;
      isRecalculated = res.isRecalculated;
    }
  }

  const singleActualLength = L_req + cutLoss;
  const initialTotalLength = singleActualLength * initialN + endLoss;

  // Set report text if valid
  if (!warning && finalN > 0) {
    const cutType = isLaser ? '激光切割' : '普通切割';
    reportText = `物料类型：铁管 (${cutType})\n切割方案：单根 ${needLength} MM，单根原管可切 ${finalN} 根\n计算结果：原管实际采购长度为 ${finalSafeLength} MM`;
    detailSummary = `铁管 / ${cutType} (刀损 ${cutLoss}mm, 端损 ${endLoss}mm) / 预切 ${initialN} 根 -> ${isRecalculated ? `超长触发安全自检(N-1) -> 最终可切 ${finalN} 根` : `符合安全阀值 -> 可切 ${finalN} 根`} / 最终安全原管总长 ${finalSafeLength} MM`;
  }

  const handleCopyReport = () => {
    if (!reportText) return;
    navigator.clipboard.writeText(reportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveToHistory = () => {
    if (warning || !reportText) return;
    const cutType = isLaser ? '激光切' : '普通切';
    onSaveHistory({
      type: 'pipe',
      materialName: `铁管 (${cutType})`,
      inputDescription: `单管需求: ${needLength} MM (可切 ${finalN} 根)`,
      formulaUsed: `安全采购长度 = (${L_req} + ${cutLoss}) * ${finalN} + ${endLoss} (单根上限6000MM限位)`,
      result: `${finalSafeLength} MM`,
      details: {
        needLength: L_req,
        isLaser: isLaser ? 1 : 0,
        finalN,
        finalSafeLength,
      },
      note: note.trim() || undefined,
    });
    setNote('');
    setIsSaved(true);
  };

  // Batch Parser Engine
  const parseBatchLines = () => {
    const lines = batchText.split('\n');
    const parsedList = lines.map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return null;

      const parts = trimmed.split(/[,\uff0c\t]+/).map(s => s.trim());
      const lenStr = parts[0] || '';
      const typeStr = parts[1] || '';
      const lineNote = parts[2] || '';

      const l_req = parseFloat(lenStr);
      const isLenValid = !isNaN(l_req) && l_req > 0;

      if (!lenStr) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: '缺少单管需求长度',
        };
      }

      if (!isLenValid) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: '单管需求长度必须为正数',
        };
      }

      if (l_req > 6000) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: '需求长度超 6000 MM 原材上限',
        };
      }

      // Determine isLaser
      let laser = isLaser;
      if (typeStr) {
        const lowerType = typeStr.toLowerCase();
        if (lowerType === 'laser' || lowerType === '1' || lowerType === 'true' || lowerType.includes('激光')) {
          laser = true;
        } else if (lowerType === 'normal' || lowerType === '0' || lowerType === 'false' || lowerType.includes('普通') || lowerType.includes('砂轮') || lowerType.includes('机械')) {
          laser = false;
        }
      }

      const res = calcPipe(l_req, laser);
      if (res.ok === false) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: res.reason,
        };
      }

      const cutTypeLabel = laser ? '激光切' : '普通切';

      return {
        lineNo: idx + 1,
        raw: trimmed,
        isValid: true,
        needLength: l_req,
        isLaser: laser,
        finalN: res.finalN,
        finalSafeLength: res.finalSafeLength,
        cutLoss: res.cutLoss,
        endLoss: res.endLoss,
        recalculated: res.isRecalculated,
        note: lineNote || `${cutTypeLabel}`,
        formula: `(${l_req} + ${res.cutLoss}) * ${res.finalN} + ${res.endLoss}`,
      };
    });

    return parsedList.filter((item): item is NonNullable<typeof item> => item !== null);
  };

  const batchItems = parseBatchLines();
  const validBatchItems = batchItems.filter(item => item.isValid);

  const handleSaveBatchToHistory = () => {
    if (validBatchItems.length === 0) return;
    validBatchItems.forEach((item) => {
      const cutType = item.isLaser ? '激光切' : '普通切';
      onSaveHistory({
        type: 'pipe',
        materialName: `铁管 (${cutType})`,
        inputDescription: `【批量】单管需求: ${item.needLength} MM (可切 ${item.finalN} 根)`,
        formulaUsed: `安全采购长度 = ${item.formula} (超长自检: ${item.recalculated ? '是' : '否'})`,
        result: `${item.finalSafeLength} MM`,
        details: {
          needLength: item.needLength,
          isLaser: item.isLaser ? 1 : 0,
          finalN: item.finalN,
          finalSafeLength: item.finalSafeLength,
        },
        note: item.note,
      });
    });
    setBatchText('');
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  const loadPreset = (length: string, laser: boolean) => {
    setNeedLength(length);
    setIsLaser(laser);
  };

  return (
    <div id="pipe-calculator" className="bg-white/40 border border-editorial-dark/15 rounded-none overflow-hidden transition-all duration-300">
      {/* Title Block */}
      <div className="bg-editorial-dark text-editorial-bg px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">🚰</span>
          <div>
            <h3 className="font-serif font-medium text-base leading-tight text-editorial-bg">模块4：铁管耗用核算</h3>
            <p className="text-[10px] uppercase tracking-widest text-editorial-bg/70 mt-0.5">工规级钢管/铁管高精密分切与防超长采购自检引擎</p>
          </div>
        </div>
        <span className="text-[10px] font-mono tracking-wider bg-white/10 text-editorial-bg px-2 py-0.5 rounded-none uppercase">
          STEEL_PIPE_CALC
        </span>
      </div>

      {/* Mode Selector */}
      <div className="border-b border-editorial-dark/10 bg-[#EBEBE8]/30 px-6 py-2 flex gap-4">
        <button
          type="button"
          onClick={() => setCalcMode('single')}
          className={`text-xs font-bold uppercase tracking-wider py-1 border-b-2 transition-all cursor-pointer ${
            calcMode === 'single'
              ? 'border-editorial-dark text-editorial-dark'
              : 'border-transparent text-editorial-muted hover:text-editorial-dark'
          }`}
        >
          单组核算模式
        </button>
        <button
          type="button"
          onClick={() => setCalcMode('batch')}
          className={`text-xs font-bold uppercase tracking-wider py-1 border-b-2 transition-all cursor-pointer flex items-center gap-1 ${
            calcMode === 'batch'
              ? 'border-editorial-dark text-editorial-dark'
              : 'border-transparent text-editorial-muted hover:text-editorial-dark'
          }`}
        >
          <ListRestart className="w-3.5 h-3.5" /> 批量导入模式
        </button>
      </div>

      {calcMode === 'single' ? (
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Input Fields */}
          <div className="lg:col-span-5 space-y-4">
            {/* Need length input */}
            <div>
              <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex justify-between">
                <span>1. 单管需求长度 (MM)</span>
                <span className="text-[9px] font-normal text-editorial-muted/80">标准原管上限: 6000 MM</span>
              </label>
              <div className="relative">
                <input
                  id="pipe-need-length"
                  type="text"
                  value={needLength}
                  onChange={(e) => setNeedLength(e.target.value)}
                  placeholder="请输入成品单段铁管所需长度，如 800..."
                  className="block w-full px-3 py-2.5 pr-12 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-editorial-muted text-xs font-mono">
                  MM
                </div>
              </div>
            </div>

            {/* Cutting selection */}
            <div>
              <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                2. 切割加工工艺
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsLaser(true)}
                  className={`py-2 px-3 text-xs font-bold uppercase tracking-wider rounded-none border transition-all ${
                    isLaser
                      ? 'bg-editorial-dark text-editorial-bg border-editorial-dark'
                      : 'bg-white/50 text-editorial-dark border-editorial-dark/20 hover:bg-[#EBEBE8]/50'
                  }`}
                >
                  激光切割 (刀损2mm)
                </button>
                <button
                  type="button"
                  onClick={() => setIsLaser(false)}
                  className={`py-2 px-3 text-xs font-bold uppercase tracking-wider rounded-none border transition-all ${
                    !isLaser
                      ? 'bg-editorial-dark text-editorial-bg border-editorial-dark'
                      : 'bg-white/50 text-editorial-dark border-editorial-dark/20 hover:bg-[#EBEBE8]/50'
                  }`}
                >
                  砂轮/普通切 (刀损3mm)
                </button>
              </div>
            </div>

            {/* Quick presets */}
            <div>
              <span className="text-[10px] uppercase font-bold tracking-widest text-editorial-muted block mb-1">常用管件排规预设:</span>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => loadPreset('550', true)}
                  className="text-xs bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-mono transition-colors cursor-pointer"
                >
                  椅支撑横杆 (550MM, 激光)
                </button>
                <button
                  type="button"
                  onClick={() => loadPreset('1200', false)}
                  className="text-xs bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-mono transition-colors cursor-pointer"
                >
                  帐篷立杆 (1200MM, 普通)
                </button>
                <button
                  type="button"
                  onClick={() => loadPreset('2200', true)}
                  className="text-xs bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-mono transition-colors cursor-pointer"
                >
                  展架主管 (2200MM, 激光)
                </button>
              </div>
            </div>

            {/* Note Input */}
            <div>
              <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex items-center justify-between">
                <span>3. 生产备注说明 (可选)</span>
                <span className="text-[9px] text-editorial-muted font-normal">记录现场规格或订单号</span>
              </label>
              <input
                id="pipe-input-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例：展架加厚支撑铁管 / D班组激光切割..."
                className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-xs text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all"
              />
            </div>

            {/* Pipe segmentation visualizer */}
            {!warning && finalN > 0 && (
              <div className="bg-[#EBEBE8]/40 border border-editorial-dark/10 p-3 rounded-none">
                <span className="text-[10px] text-editorial-muted mb-2 block uppercase tracking-widest font-bold">
                  6000 MM 原管裁切排布示意图
                </span>
                <div className="flex h-5 bg-white border border-editorial-dark/15 rounded-none overflow-hidden relative text-[9px] font-mono text-center text-editorial-dark/70">
                  {/* Left End clamp loss */}
                  <div
                    className="bg-red-500/10 border-r border-red-500/20 h-full flex items-center justify-center"
                    style={{ width: `${(endLoss / 2 / 6000) * 100}%` }}
                    title={`左端损耗 ${endLoss / 2}mm`}
                  >
                    ✂️
                  </div>

                  {/* Main Cut pieces */}
                  {Array.from({ length: finalN }).map((_, idx) => (
                    <React.Fragment key={idx}>
                      {/* The piece */}
                      <div
                        className="bg-editorial-dark/5 border-r border-editorial-dark/20 h-full flex items-center justify-center font-bold"
                        style={{ width: `${(L_req / 6000) * 100}%` }}
                      >
                        {idx + 1}
                      </div>
                      {/* The cutting blade loss */}
                      {idx < finalN - 1 && (
                        <div
                          className="bg-amber-500/15 h-full"
                          style={{ width: `${(cutLoss / 6000) * 100}%` }}
                          title={`刀口损耗 ${cutLoss}mm`}
                        />
                      )}
                    </React.Fragment>
                  ))}

                  {/* Right End clamp loss */}
                  <div
                    className="bg-red-500/10 border-l border-red-500/20 h-full flex items-center justify-center ml-auto"
                    style={{ width: `${(endLoss / 2 / 6000) * 100}%` }}
                    title={`右端损耗 ${endLoss / 2}mm`}
                  >
                    ✂️
                  </div>

                  {/* Remaining Waste portion */}
                  {6000 - finalSafeLength > 0 && (
                    <div
                      className="bg-neutral-200/50 h-full flex items-center justify-center border-l border-editorial-dark/10"
                      style={{ width: `${((6000 - finalSafeLength) / 6000) * 100}%` }}
                      title={`余料废料 ${(6000 - finalSafeLength).toFixed(0)}mm`}
                    >
                      余
                    </div>
                  )}
                </div>
                <div className="flex justify-between text-[9px] text-editorial-muted font-mono mt-1">
                  <span>0</span>
                  <span>单管可产 {finalN} 节 ({L_req}mm/节)</span>
                  <span>6000 MM</span>
                </div>
              </div>
            )}
          </div>

          {/* Right Calculation Reports */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
            {warning ? (
              <div className="bg-[#EBEBE8]/30 rounded-none border border-editorial-dark/10 p-6 flex flex-col items-center justify-center text-center h-full min-h-[220px]">
                <div className="w-12 h-12 bg-[#EBEBE8]/80 border border-editorial-dark/15 rounded-full flex items-center justify-center text-editorial-dark mb-3">
                  <Info className="w-5 h-5" />
                </div>
                <h4 className="text-xs uppercase tracking-widest font-bold text-editorial-dark mb-1">等待铁管规格输入</h4>
                <p className="text-xs text-editorial-muted max-w-xs leading-relaxed font-serif">
                  {warning}。设定成品管材尺寸和精切工艺后，系统将进行排料运算并触发采购安全线拦截超长件。
                </p>
              </div>
            ) : (
              <div className="space-y-4 h-full flex flex-col justify-between">
                {/* Output Report Panel */}
                <div className="bg-editorial-dark text-editorial-bg rounded-none p-5 space-y-4 border border-editorial-dark">
                  <div className="flex justify-between items-center border-b border-editorial-bg/10 pb-2.5">
                    <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-editorial-bg/60 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      管件裁切安全核算报告
                    </span>
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded-none ${
                      isRecalculated 
                        ? 'text-amber-300 bg-amber-500/15 border border-amber-500/20' 
                        : 'text-editorial-bg bg-white/10'
                    }`}>
                      {isRecalculated ? 'OVERLENGTH_SAFE_REDUX' : 'PIPE_MATCH_OK'}
                    </span>
                  </div>

                  {/* Formula details */}
                  <div className="space-y-3">
                    <div className="text-xs">
                      <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block mb-1">切割总长计算:</span>
                      <code className="block bg-black/30 text-editorial-bg/90 px-3 py-1.5 rounded-none text-xs font-mono break-all whitespace-pre-wrap">
                        切割单段实际长 = 单管成品需求 ({L_req}mm) + 刀损 ({cutLoss}mm) = {singleActualLength}mm
                      </code>
                    </div>
                    <div className="text-xs">
                      <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block mb-1">初步采购方案与超长自检:</span>
                      <code className="block bg-black/15 text-editorial-bg/80 px-3 py-1.5 rounded-none text-[11px] font-mono break-all whitespace-pre-wrap">
                        初步核算: 6000 / {singleActualLength} = {initialN} 根 (初始采购总长: {initialTotalLength}mm)<br />
                        {isRecalculated ? (
                          <span className="text-amber-300 font-bold">⚠️ 检测到初步长度 ({initialTotalLength}mm) &gt; 6000mm。触发超长规避机制，N 修正为 {finalN} 根。</span>
                        ) : (
                          <span>✓ 初步核算总长 ({initialTotalLength}mm) ≤ 6000mm，完全符合安全采购裕度限制。</span>
                        )}
                      </code>
                    </div>

                    {/* Math stats details */}
                    <div className="text-[11px] border-t border-white/5 pt-2 text-editorial-bg/70 font-mono">
                      系统研判：{detailSummary}
                    </div>

                    {/* Big outcome */}
                    <div className="pt-2 border-t border-white/5">
                      <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block">原管推荐采购长度:</span>
                      <div className="flex items-baseline mt-1">
                        <span className="text-5xl md:text-6xl font-normal font-serif text-editorial-bg tracking-tight">
                          {finalSafeLength}
                        </span>
                        <span className="text-lg font-normal tracking-widest text-editorial-bg/60 ml-2 font-serif uppercase">毫米 / MM</span>
                      </div>
                      <p className="text-[10px] text-editorial-bg/40 mt-1 font-serif italic">
                        * 推荐采购长 = (单成品长 + 刀损) * {finalN} 根 + 双头装夹卡扣端损 ({endLoss}mm).
                      </p>
                    </div>
                  </div>
                </div>

                {/* Copy / Action panel */}
                <div className="relative">
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10">
                    <button
                      type="button"
                      onClick={handleSaveToHistory}
                      className="p-1.5 bg-white/10 text-editorial-bg/80 hover:text-editorial-bg hover:bg-white/20 border border-white/10 rounded-none transition-all cursor-pointer"
                      title="保存到我的历史记录"
                    >
                      {isSaved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyReport}
                      className="inline-flex items-center gap-1 text-[11px] bg-white text-editorial-dark hover:bg-white/90 px-2.5 py-1.5 rounded-none transition-all border border-transparent cursor-pointer font-medium"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          已复制
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          复制核算报告
                        </>
                      )}
                    </button>
                  </div>
                  <textarea
                    id="pipe-report-box"
                    readOnly
                    value={reportText}
                    className="w-full h-32 px-4 py-3 bg-editorial-dark text-editorial-bg rounded-none text-xs font-mono focus:outline-none resize-none leading-relaxed border border-editorial-dark border-t-0"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Input text area */}
          <div className="lg:col-span-5 space-y-4">
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted">
                  输入批量数据 (每行一组参数)
                </label>
                <div className="flex gap-1.5 text-[10px] text-editorial-muted">
                  <span className="font-semibold text-editorial-dark">格式: 需求长度,工艺类型,生产备注</span>
                </div>
              </div>
              <textarea
                id="pipe-batch-textarea"
                rows={10}
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
                placeholder="550, laser, 椅支撑横杆&#10;1200, normal, 帐篷立杆&#10;2200, laser, 展架主管"
                className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark font-mono focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all"
              />
              <p className="text-[10px] text-editorial-muted mt-1.5 leading-relaxed">
                * 工艺类型支持 <strong>laser / 激光</strong> 或 <strong>normal / 砂轮</strong>。
                若未指定，默认采用当前设定的 <strong>{isLaser ? '激光切' : '普通切'}</strong> 加工方式。
              </p>
            </div>

            <button
              type="button"
              onClick={handleSaveBatchToHistory}
              disabled={validBatchItems.length === 0}
              className={`w-full py-2.5 px-4 text-xs font-bold uppercase tracking-widest transition-all rounded-none border flex items-center justify-center gap-1.5 cursor-pointer ${
                validBatchItems.length > 0
                  ? 'bg-editorial-dark text-editorial-bg border-editorial-dark hover:bg-opacity-90 shadow-sm'
                  : 'bg-white/40 text-editorial-dark/40 border-editorial-dark/10 cursor-not-allowed'
              }`}
            >
              <Save className="w-4 h-4" />
              逐行测算并合并保存到历史记录 ({validBatchItems.length} 组有效)
            </button>
          </div>

          {/* Right Column: Parsed Previews */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-editorial-dark text-editorial-bg rounded-none p-4 border border-editorial-dark h-full min-h-[300px] flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center border-b border-editorial-bg/15 pb-2 mb-3">
                  <span className="text-[10px] uppercase font-bold tracking-[0.15em] text-editorial-bg/60 flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" />
                    管材批量解析器预览
                  </span>
                  <span className="text-[10px] font-mono text-editorial-bg bg-white/10 px-2 py-0.5 rounded-none">
                    PIPE_BATCH_v1.0
                  </span>
                </div>

                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1 font-mono text-xs">
                  {batchItems.length === 0 ? (
                    <div className="text-center py-12 text-editorial-bg/40 leading-relaxed font-serif">
                      <HelpCircle className="w-8 h-8 mx-auto opacity-30 mb-2" />
                      在左侧多行文本框中输入管材加工参数<br />
                      系统即可自动校验并执行高精度分切排布计算。
                    </div>
                  ) : (
                    batchItems.map((item, index) => (
                      <div
                        key={index}
                        className={`p-2 border ${
                          item.isValid
                            ? 'bg-black/20 border-white/10 text-editorial-bg'
                            : 'bg-rose-950/20 border-rose-900/30 text-rose-200'
                        }`}
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-[10px] text-editorial-bg/50">
                            行 {item.lineNo}: {item.raw}
                          </span>
                          <span
                            className={`text-[9px] px-1 font-bold ${
                              item.isValid ? 'bg-emerald-800 text-white' : 'bg-rose-800 text-white'
                            }`}
                          >
                            {item.isValid ? '有效' : '错误'}
                          </span>
                        </div>
                        {item.isValid ? (
                          <div className="mt-1 space-y-0.5 text-[11px] text-editorial-bg/85">
                            <div>计算式: <span className="text-editorial-bg/60">{item.formula}</span></div>
                            <div>结果: 单管可切 <strong className="text-white text-xs">{item.finalN} 根</strong>，采购原管长 <strong className="text-white text-xs">{item.finalSafeLength} MM</strong></div>
                            <div className="text-editorial-bg/50 text-[10px]">
                              工艺: {item.isLaser ? '激光切' : '普通切'} {item.recalculated && <span className="text-amber-300 font-bold ml-1">⚠️ 超长修正</span>}
                            </div>
                            {item.note && <div className="text-editorial-bg/50 italic text-[10px]">备注: {item.note}</div>}
                          </div>
                        ) : (
                          <div className="mt-1 text-rose-300 text-[11px]">
                            ❌ 异常: {item.error}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="border-t border-white/10 pt-3 mt-4 text-[10px] text-editorial-bg/40 font-serif leading-relaxed">
                * 批量模式将严格针对每一行中的尺寸运行激光或机械双头装夹定位损耗防超长修正。
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
