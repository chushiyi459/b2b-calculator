import React, { useState, useEffect } from 'react';
import { Copy, FileText, Check, ListRestart, HelpCircle, Save, Info } from 'lucide-react';
import { WIRE_DICTIONARY } from '../constants';
import { CalculationHistoryItem } from '../types';
import { calculateWireUsage } from '../lib/calc';

interface WireCalculatorProps {
  initialMeters?: string;
  initialModelId?: string;
  onSaveHistory: (item: Omit<CalculationHistoryItem, 'id' | 'timestamp'>) => void;
}

export const WireCalculator: React.FC<WireCalculatorProps> = ({
  initialMeters = '',
  initialModelId = '',
  onSaveHistory,
}) => {
  const [sewingMeters, setSewingMeters] = useState<string>('');
  const [selectedWireId, setSelectedWireId] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [note, setNote] = useState<string>('');

  // Batch Mode states
  const [calcMode, setCalcMode] = useState<'single' | 'batch'>('single');
  const [batchText, setBatchText] = useState<string>('');

  // Sync with smart router parses
  useEffect(() => {
    if (initialMeters) {
      setSewingMeters(initialMeters);
    }
  }, [initialMeters]);

  useEffect(() => {
    if (initialModelId) {
      setSelectedWireId(initialModelId);
    } else if (!selectedWireId && WIRE_DICTIONARY.length > 0) {
      setSelectedWireId(WIRE_DICTIONARY[0].id);
    }
  }, [initialModelId]);

  // Find selected wire specs
  const selectedWire = WIRE_DICTIONARY.find((w) => w.id === selectedWireId);
  const L = selectedWire ? selectedWire.length : 0;

  // Calculation parameters
  const metersNum = parseFloat(sewingMeters);
  const isValidMeters = !isNaN(metersNum) && metersNum > 0;

  // Compute total usage
  let resultPcs = '';
  let formulaStr = '';
  if (isValidMeters && L > 0) {
    const calcRes = calculateWireUsage(metersNum, L);
    if (calcRes.ok) {
      resultPcs = calcRes.value.toFixed(4);
      formulaStr = calcRes.formula;
    }
  }

  // Warning validation message
  const getValidationWarning = () => {
    if (!sewingMeters) {
      return '请提供车缝米数';
    }
    if (isNaN(metersNum) || metersNum <= 0) {
      return '请输入有效的车缝米数值（需大于0）';
    }
    if (!selectedWireId) {
      return '请选择线材规格';
    }
    return null;
  };

  const warning = getValidationWarning();

  // Create formatted report text
  const reportText = selectedWire && isValidMeters
    ? `物料类型：线材\n选用规格：${selectedWire.name} (单卷长度: ${L} M)\n车缝长度：${sewingMeters} M\n计算结果：${resultPcs} PCS（保留4位小数）`
    : '';

  const handleCopyReport = () => {
    if (!reportText) return;
    navigator.clipboard.writeText(reportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveToHistory = () => {
    if (!selectedWire || !isValidMeters) return;
    onSaveHistory({
      type: 'wire',
      materialName: selectedWire.name,
      inputDescription: `车缝 ${sewingMeters} M | 规格: ${selectedWire.name}`,
      formulaUsed: `(${sewingMeters} * 2 * 1.75) / ${L}`,
      result: `${resultPcs} PCS`,
      details: {
        '线材名称': selectedWire.name,
        '单卷卷长 (L)': `${L} M`,
        '车缝米数': `${sewingMeters} M`,
        '双线损耗率': '1.75',
      },
      note: note.trim() || undefined,
    });
    setNote('');
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  // Batch Parser Engine
  const parseBatchLines = () => {
    const lines = batchText.split('\n');
    const parsedList = lines.map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return null;

      const parts = trimmed.split(/[,\uff0c\t]+/).map(s => s.trim());
      const metersStr = parts[0];
      const modelStr = parts[1] || '';
      const lineNote = parts[2] || '';

      const meters = parseFloat(metersStr);
      const isMetersValid = !isNaN(meters) && meters > 0;

      let targetWire = selectedWire;
      if (modelStr) {
        const found = WIRE_DICTIONARY.find(
          w => w.id.toLowerCase() === modelStr.toLowerCase() || w.name.toLowerCase() === modelStr.toLowerCase()
        );
        if (found) {
          targetWire = found;
        }
      }

      if (!metersStr) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: '输入行无数据',
        };
      }

      if (!isMetersValid) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: `米数 "${metersStr}" 格式错误`,
        };
      }

      if (!targetWire) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: modelStr ? `未匹配到线材规格: "${modelStr}"` : '未选择当前规格',
        };
      }

      const lVal = targetWire.length;
      const calcRes = calculateWireUsage(meters, lVal);
      if (calcRes.ok === false) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: calcRes.error || '计算失败',
        };
      }
      const resultPcsVal = calcRes.value.toFixed(4);

      return {
        lineNo: idx + 1,
        raw: trimmed,
        isValid: true,
        meters,
        wire: targetWire,
        resultPcs: resultPcsVal,
        note: lineNote,
        formula: calcRes.formula,
      };
    });

    return parsedList.filter((item): item is NonNullable<typeof item> => item !== null);
  };

  const batchItems = parseBatchLines();
  const validBatchItems = batchItems.filter(item => item.isValid);

  const handleSaveBatchToHistory = () => {
    if (validBatchItems.length === 0) return;
    validBatchItems.forEach((item) => {
      onSaveHistory({
        type: 'wire',
        materialName: item.wire.name,
        inputDescription: `【批量】车缝 ${item.meters} M | 规格: ${item.wire.name}`,
        formulaUsed: item.formula,
        result: `${item.resultPcs} PCS`,
        details: {
          '线材名称': item.wire.name,
          '单卷卷长 (L)': `${item.wire.length} M`,
          '车缝米数': `${item.meters} M`,
          '双线损耗率': '1.75',
        },
        note: item.note.trim() || '批量导入行',
      });
    });
    setBatchText('');
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  return (
    <div className="bg-white/40 border border-editorial-dark/15 rounded-none overflow-hidden transition-all duration-300">
      {/* Module Title Accent */}
      <div className="bg-editorial-dark text-editorial-bg px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">🧵</span>
          <div>
            <h3 className="font-serif font-medium text-base leading-tight text-editorial-bg">模块1：线材用量计算</h3>
            <p className="text-[10px] uppercase tracking-widest text-editorial-bg/70 mt-0.5">工业级针织缝线消耗精密换算引擎</p>
          </div>
        </div>
        <span className="text-[10px] font-mono tracking-wider bg-white/10 text-editorial-bg px-2 py-0.5 rounded-none uppercase">
          THREAD_CALC
        </span>
      </div>

      <div className="p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Inputs Panel */}
          <div className="lg:col-span-5 space-y-4">
            {/* Mode Switcher */}
            <div className="flex border-b border-editorial-dark/15 pb-1">
              <button
                type="button"
                onClick={() => setCalcMode('single')}
                className={`flex-1 pb-2 text-xs font-bold tracking-wider uppercase text-center cursor-pointer transition-all ${
                  calcMode === 'single'
                    ? 'border-b-2 border-editorial-dark text-editorial-dark'
                    : 'text-editorial-muted hover:text-editorial-dark'
                }`}
              >
                单件常规核算
              </button>
              <button
                type="button"
                onClick={() => setCalcMode('batch')}
                className={`flex-1 pb-2 text-xs font-bold tracking-wider uppercase text-center cursor-pointer transition-all ${
                  calcMode === 'batch'
                    ? 'border-b-2 border-editorial-dark text-editorial-dark'
                    : 'text-editorial-muted hover:text-editorial-dark'
                }`}
              >
                批量导入模式
              </button>
            </div>

            {calcMode === 'single' ? (
              <div className="space-y-4 animate-fadeIn">
                {/* Wire select */}
                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex items-center justify-between">
                    <span>1. 线材名称/型号规格</span>
                    <span className="text-[9px] font-normal text-editorial-muted/80">检索全局数据字典</span>
                  </label>
                  <select
                    id="wire-select-model"
                    value={selectedWireId}
                    onChange={(e) => setSelectedWireId(e.target.value)}
                    className="block w-full px-3 py-2.5 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all"
                  >
                    <option value="">-- 请选择线材型号 --</option>
                    {WIRE_DICTIONARY.map((wire) => (
                      <option key={wire.id} value={wire.id}>
                        {wire.name} (单卷: {wire.length} 米)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sew distance */}
                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex items-center justify-between">
                    <span>2. 车缝米数 (M)</span>
                    <span className="text-[9px] text-editorial-dark font-normal">支持直接填入</span>
                  </label>
                  <div className="relative">
                    <input
                      id="wire-input-meters"
                      type="number"
                      value={sewingMeters}
                      onChange={(e) => setSewingMeters(e.target.value)}
                      placeholder="请输入车缝所需米数..."
                      className="block w-full px-3 py-2.5 pr-10 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-editorial-muted text-xs font-medium">
                      米/M
                    </div>
                  </div>
                </div>

                {/* Quick sewing selections */}
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-editorial-muted block mb-1">常用米数快捷录入:</span>
                  <div className="flex flex-wrap gap-1">
                    {['10', '50', '100', '500', '1000'].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setSewingMeters(val)}
                        className="text-xs bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2.5 py-0.5 rounded-none font-mono transition-colors cursor-pointer"
                      >
                        {val}M
                      </button>
                    ))}
                  </div>
                </div>

                {/* Note Input */}
                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex items-center justify-between">
                    <span>3. 生产备注说明 (可选)</span>
                    <span className="text-[9px] text-editorial-muted font-normal">记录现场规格或订单号</span>
                  </label>
                  <input
                    id="wire-input-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="例：红色防风服拉链用线 / A班组生产..."
                    className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-xs text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all"
                  />
                </div>

                {/* Thread Spec Specs details */}
                {selectedWire && (
                  <div className="bg-[#EBEBE8]/50 rounded-none p-3 border border-editorial-dark/10 text-xs text-editorial-dark space-y-1 font-mono">
                    <div className="flex justify-between">
                      <span className="text-editorial-muted font-medium">标准单卷长度 (L):</span>
                      <span className="font-bold">{selectedWire.length.toFixed(2)} M</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-editorial-muted font-medium">双线安全系数:</span>
                      <span>2.00</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-editorial-muted font-medium">线材损耗倍率:</span>
                      <span>1.75 (工规标定)</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4 animate-fadeIn">
                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1 flex items-center justify-between">
                    <span>多行规格参数批量输入区</span>
                    <span className="text-[9px] text-emerald-600 font-bold">支持回车多行输入</span>
                  </label>
                  <textarea
                    value={batchText}
                    onChange={(e) => setBatchText(e.target.value)}
                    placeholder={`输入格式，每行一组参数（逗号或空格隔开）：
车缝米数,线材型号ID(选填),备注(选填)

例如：
150
250, 203#SP线
500, 10#尼龙线, 后背大身缝合
75, 402#SP线, 口袋打枣用`}
                    className="w-full h-64 p-3 bg-white/60 border border-editorial-dark/20 rounded-none text-xs font-mono focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all leading-relaxed"
                  />
                </div>

                <div className="bg-[#EBEBE8]/40 border border-editorial-dark/10 p-3 text-[11px] space-y-1 text-editorial-muted font-serif">
                  <span className="font-bold text-editorial-dark uppercase tracking-widest text-[9px] block mb-1">💡 批量输入规范说明：</span>
                  <p>1. 仅写米数时，线材规格默认采用上方下拉框中选中的：<strong className="text-editorial-dark">{selectedWire?.name || '未选'}</strong>。</p>
                  <p>2. 可写完整型号，如 <code className="bg-black/5 px-1 rounded text-editorial-dark font-mono font-bold">203#SP线</code>、<code className="bg-black/5 px-1 rounded text-editorial-dark font-mono font-bold">10#尼龙线</code> 或简写形式。</p>
                </div>
              </div>
            )}
          </div>

          {/* Results Panel */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
            {calcMode === 'single' ? (
              warning ? (
                <div className="bg-[#EBEBE8]/30 rounded-none border border-editorial-dark/10 p-6 flex flex-col items-center justify-center text-center h-full min-h-[220px]">
                  <div className="w-12 h-12 bg-[#EBEBE8]/80 border border-editorial-dark/15 rounded-full flex items-center justify-center text-editorial-dark mb-3">
                    <Info className="w-5 h-5" />
                  </div>
                  <h4 className="text-xs uppercase tracking-widest font-bold text-editorial-dark mb-1">等待物料参数输入</h4>
                  <p className="text-xs text-editorial-muted max-w-xs leading-relaxed font-serif">
                    {warning}。输入完成后，智能计算专家将立即执行公式进行精确测算。
                  </p>
                </div>
              ) : (
                <div className="space-y-4 h-full flex flex-col justify-between">
                  {/* Visual calculation display - DARK ELEGANT OVERLAY style */}
                  <div className="bg-editorial-dark text-editorial-bg rounded-none p-5 space-y-4 border border-editorial-dark">
                    <div className="flex justify-between items-center border-b border-editorial-bg/10 pb-2.5">
                      <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-editorial-bg/60 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        实时测算报告
                      </span>
                      <span className="text-[10px] font-mono text-editorial-bg bg-white/10 px-2 py-0.5 rounded-none">
                        MATCH_READY
                      </span>
                    </div>

                    {/* Math Step Showcase */}
                    <div className="space-y-3">
                      <div className="text-xs">
                        <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block mb-1">计算公式:</span>
                        <code className="block bg-black/30 text-editorial-bg/90 px-3 py-1.5 rounded-none text-xs font-mono">
                          总用量(PCS) = (车缝米数 * 2 * 1.75) / L
                        </code>
                      </div>

                      <div className="text-xs">
                        <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block mb-1">公式参数带入:</span>
                        <code className="block bg-black/15 text-editorial-bg/80 px-3 py-1.5 rounded-none text-[11px] font-mono whitespace-pre-wrap">
                          ({sewingMeters} * 2 * 1.75) / {L}
                        </code>
                      </div>

                      {/* Massive final score */}
                      <div className="pt-2">
                        <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block">计算结果:</span>
                        <div className="flex items-baseline mt-1">
                          <span className="text-5xl md:text-6xl font-normal font-serif text-editorial-bg tracking-tight">
                            {resultPcs}
                          </span>
                          <span className="text-lg font-normal tracking-widest text-editorial-bg/60 ml-2 font-serif uppercase">PCS</span>
                        </div>
                        <p className="text-[10px] text-editorial-bg/40 mt-1 font-serif italic">
                          * 严格遵守四舍五入要求，已精确保留至 4 位小数。
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Report Copy Textarea (Strictly formatted per constraints) */}
                  <div className="relative">
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10">
                      <button
                        type="button"
                        onClick={handleSaveToHistory}
                        className="p-1.5 bg-white/10 text-editorial-bg/80 hover:text-editorial-bg hover:bg-white/20 border border-white/10 rounded-none transition-all cursor-pointer"
                        title="保存计算到历史"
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
                            <Check className="w-3.5 h-3.5 text-emerald-600" /> 已复制
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> 复制规范报告
                          </>
                        )}
                      </button>
                    </div>

                    <textarea
                      id="wire-report-box"
                      readOnly
                      value={reportText}
                      className="w-full h-32 px-4 py-3 bg-editorial-dark text-editorial-bg rounded-none text-xs font-mono focus:outline-none resize-none leading-relaxed border border-editorial-dark border-t-0"
                    />
                  </div>
                </div>
              )
            ) : (
              /* Batch Results Render Panel */
              <div className="space-y-4 h-full flex flex-col justify-between">
                <div className="border border-editorial-dark/15 bg-white/60 p-4 space-y-3 flex-1 overflow-auto max-h-[360px] lg:max-h-none">
                  <div className="flex justify-between items-center border-b border-editorial-dark/10 pb-2">
                    <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-editorial-dark/70 flex items-center gap-1.5">
                      <ListRestart className="w-3.5 h-3.5" />
                      批量运算实时分析表
                    </span>
                    <span className="text-[9px] font-mono text-editorial-bg bg-editorial-dark px-1.5 py-0.5 rounded-none">
                      ROWS: {batchItems.length}
                    </span>
                  </div>

                  {batchItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center text-center py-12 text-editorial-muted">
                      <HelpCircle className="w-8 h-8 text-editorial-dark/15 mb-2" />
                      <p className="text-xs font-serif">左侧文本框未检测到有效数据行</p>
                      <p className="text-[10px] mt-1">请输入符合规范的米数、线材规格进行多行并行测算。</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs font-mono border-collapse">
                        <thead>
                          <tr className="border-b border-editorial-dark/10 text-editorial-muted text-[10px] uppercase font-bold">
                            <th className="py-2 pr-2">行号</th>
                            <th className="py-2 px-2">输入米数</th>
                            <th className="py-2 px-2">匹配线材</th>
                            <th className="py-2 px-2 text-right">运算结果</th>
                            <th className="py-2 pl-2 text-right">状态</th>
                          </tr>
                        </thead>
                        <tbody>
                          {batchItems.map((item, index) => (
                            <tr
                              key={index}
                              className={`border-b border-editorial-dark/5 text-[11px] ${
                                item.isValid ? 'hover:bg-editorial-dark/5' : 'bg-red-50/50'
                              }`}
                            >
                              <td className="py-2 pr-2 font-bold text-editorial-muted">#{item.lineNo}</td>
                              <td className="py-2 px-2">
                                {item.isValid ? `${item.meters} M` : <span className="text-red-500 font-bold">{item.raw || '空'}</span>}
                              </td>
                              <td className="py-2 px-2 truncate max-w-[120px]" title={item.wire?.name}>
                                {item.isValid ? item.wire?.name : '-'}
                              </td>
                              <td className="py-2 px-2 text-right font-bold text-editorial-dark">
                                {item.isValid ? `${item.resultPcs} PCS` : '-'}
                              </td>
                              <td className="py-2 pl-2 text-right">
                                {item.isValid ? (
                                  <span className="inline-flex items-center text-[10px] text-emerald-600 font-bold">
                                    <Check className="w-3 h-3 mr-0.5" /> 正常
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-red-500 font-sans" title={item.error}>
                                    ⚠️ {item.error}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleSaveBatchToHistory}
                    disabled={validBatchItems.length === 0}
                    className="w-full text-xs font-bold text-editorial-bg bg-editorial-dark hover:bg-editorial-dark/90 py-3 rounded-none transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider font-mono disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isSaved ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" /> 已成功批量存入历史
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" /> 确认合并运算，并将 {validBatchItems.length} 条存入历史
                      </>
                    )}
                  </button>
                  {validBatchItems.length > 0 && (
                    <p className="text-[10px] text-editorial-muted text-center font-serif leading-none">
                      * 将立即自动逐行执行精密公式，将所有合格结果保存至右侧历史记录看板中。
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
