import React, { useState, useEffect } from 'react';
import { FileText, Info, Save, Check, Copy, ListRestart, HelpCircle } from 'lucide-react';
import { calcFabricRegular, calcFabricPvc } from '../lib/calc';
import { CalculationHistoryItem } from '../types';

interface FabricCalculatorProps {
  onSaveHistory: (item: Omit<CalculationHistoryItem, 'id' | 'timestamp'>) => void;
  initialData?: {
    materialType?: 'regular' | 'pvc';
    widthInches?: string;
    pieceLength?: string;
    pieceWidth?: string;
    rawText?: string;
  };
}

export const FabricCalculator: React.FC<FabricCalculatorProps> = ({
  onSaveHistory,
  initialData,
}) => {
  const [materialType, setMaterialType] = useState<'regular' | 'pvc'>('regular');
  const [widthInches, setWidthInches] = useState('60'); // Default standard width is 60 inches
  const [pieceLength, setPieceLength] = useState('');
  const [pieceWidth, setPieceWidth] = useState('');
  const [isTwill, setIsTwill] = useState(false);

  const [copied, setCopied] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [note, setNote] = useState('');

  // Batch Mode states
  const [calcMode, setCalcMode] = useState<'single' | 'batch'>('single');
  const [batchText, setBatchText] = useState<string>('');

  // Sync initialData if routed by SmartRouter
  useEffect(() => {
    if (initialData) {
      if (initialData.materialType) setMaterialType(initialData.materialType);
      if (initialData.widthInches) setWidthInches(initialData.widthInches);
      if (initialData.pieceLength) setPieceLength(initialData.pieceLength);
      if (initialData.pieceWidth) setPieceWidth(initialData.pieceWidth);
      setIsSaved(false);
    }
  }, [initialData]);

  // Reset save state on change
  useEffect(() => {
    setIsSaved(false);
  }, [materialType, widthInches, pieceLength, pieceWidth, isTwill]);

  // Calculations
  const isLengthValid = !isNaN(parseFloat(pieceLength)) && parseFloat(pieceLength) > 0;
  const isWidthValid = !isNaN(parseFloat(pieceWidth)) && parseFloat(pieceWidth) > 0;
  const isWidthInchesValid = !isNaN(parseFloat(widthInches)) && parseFloat(widthInches) > 0;

  let warning = '';
  let resultY = '0.0000';
  let reportText = '';
  let detailSummary = '';
  let formulaStr = '';
  let paramsStr = '';

  const L_cm = parseFloat(pieceLength);
  const W_cm = parseFloat(pieceWidth);
  const width_in = parseFloat(widthInches);

  if (!pieceLength || !pieceWidth) {
    warning = '请输入裁片的长宽尺寸参数';
  } else if (materialType === 'regular' && !isTwill && !widthInches) {
    warning = '请输入常规布料的幅宽寸数';
  } else if (!isLengthValid || !isWidthValid || (materialType === 'regular' && !isTwill && !isWidthInchesValid)) {
    warning = '请输入合法的正数物理参数';
  } else {
    if (materialType === 'regular') {
      const res = calcFabricRegular(L_cm, W_cm, width_in, isTwill);
      if (res.ok === false) {
        warning = res.reason;
      } else {
        resultY = res.yards.toFixed(4);
        if (isTwill) {
          formulaStr = '用量(Y) = (裁片长度 / 91.44) / Math.floor(100 / 裁片宽度)';
          paramsStr = `(${L_cm} / 91.44) / Math.floor(100 / ${W_cm}) = ${resultY} Y`;
          detailSummary = `斜纹布料 / 固定幅宽 100CM / 排 ${res.daoCount}刀 / 规格码数 ${resultY} Y`;
        } else {
          formulaStr = '用量(Y) = (裁片长度 / 91.44) / Math.floor((宽幅 * 2.54) / 裁片宽度)';
          paramsStr = `(${L_cm} / 91.44) / Math.floor((${width_in} * 2.54) / ${W_cm}) = (${(L_cm / 91.44).toFixed(4)} Y) / ${res.daoCount} 刀`;
          detailSummary = `常规布料 / 幅宽 ${width_in}寸 / 排 ${res.daoCount}刀 / 规格码数 ${resultY} Y`;
        }
      }
    } else {
      // PVC夹网布
      const res = calcFabricPvc(L_cm);
      if (res.ok === false) {
        warning = res.reason;
      } else {
        resultY = res.yards.toFixed(4);
        formulaStr = '订码数(Y) = (Math.floor(60 / (裁片长度 / 91.44)) * (裁片长度 / 91.44)) + 1 (尾部损耗+1)';
        paramsStr = `(Math.floor(60 / (${L_cm} / 91.44)) * (${L_cm} / 91.44)) + 1 = (${res.maxStrips} 条 * ${res.singleYard.toFixed(4)} Y) + 1 Y`;
        detailSummary = `PVC夹网布 / 单条 ${res.singleYard.toFixed(3)} Y / 每卷切 ${res.maxStrips}条 / 最终订购码数 ${resultY} Y`;
      }
    }
  }

  // Set reportText based on results
  if (!warning) {
    const matName = isTwill ? '斜纹布料' : (materialType === 'regular' ? '常规布料' : 'PVC夹网布');
    reportText = `物料类型：${matName}\n核心参数：裁片 ${pieceLength}x${pieceWidth} CM\n计算结果：最终用量为 ${resultY} Y`;
  }

  const handleCopyReport = () => {
    if (!reportText) return;
    navigator.clipboard.writeText(reportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveToHistory = () => {
    if (warning || !reportText) return;
    const matName = isTwill ? '斜纹布料' : (materialType === 'regular' ? '常规布料' : 'PVC夹网布');
    onSaveHistory({
      type: 'fabric',
      materialName: matName,
      inputDescription: isTwill
        ? `裁片规格: ${pieceLength}×${pieceWidth} CM，斜纹固定幅宽100CM`
        : `裁片规格: ${pieceLength}×${pieceWidth} CM ${materialType === 'regular' ? `(宽幅 ${widthInches}寸)` : ''}`,
      formulaUsed: formulaStr,
      result: `${resultY} Y`,
      details: {
        materialType,
        pieceLength: parseFloat(pieceLength),
        pieceWidth: parseFloat(pieceWidth),
        widthInches: (materialType === 'regular' && !isTwill) ? parseFloat(widthInches) : 0,
        resultY,
        isTwill: isTwill ? 1 : 0,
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
      const lStr = parts[0] || '';
      const wStr = parts[1] || '';

      const l = parseFloat(lStr);
      const w = parseFloat(wStr);

      const isL = !isNaN(l) && l > 0;
      const isW = !isNaN(w) && w > 0;

      if (!lStr || !wStr) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: '参数不足，需提供 [裁片长, 裁片宽]',
        };
      }

      if (!isL || !isW) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: '裁片长度与宽度必须为正数',
        };
      }

      // Determine material type & width
      let mType: 'regular' | 'pvc' = materialType;
      let widthInVal = parseFloat(widthInches) || 60;
      let customNote = '';
      let isLineTwill = false;

      const extraParts = parts.slice(2);
      let foundWidth = false;
      let foundType = false;
      let notesCollected: string[] = [];

      extraParts.forEach(p => {
        const lowerP = p.toLowerCase();
        if (lowerP === 'pvc' || lowerP.includes('pvc') || lowerP.includes('夹网')) {
          mType = 'pvc';
          foundType = true;
        } else if (lowerP === 'regular' || lowerP.includes('regular') || lowerP.includes('常规') || lowerP.includes('常规布') || lowerP.includes('牛津') || lowerP.includes('网布')) {
          mType = 'regular';
          foundType = true;
        } else if (lowerP === 'twill' || lowerP.includes('twill') || lowerP === '斜纹' || lowerP.includes('斜纹')) {
          isLineTwill = true;
        } else if (!foundWidth && !isNaN(parseFloat(p)) && parseFloat(p) > 0) {
          widthInVal = parseFloat(p);
          foundWidth = true;
        } else if (p) {
          notesCollected.push(p);
        }
      });

      const finalNote = notesCollected.join(', ');

      let calculatedY = '0.0000';
      let calcFormula = '';
      let errorMsg = '';
      let textSummary = '';

      if (mType === 'regular') {
        const res = calcFabricRegular(l, w, widthInVal, isLineTwill);
        if (res.ok === false) {
          errorMsg = res.reason;
        } else {
          calculatedY = res.yards.toFixed(4);
          if (isLineTwill) {
            calcFormula = `(${l} / 91.44) / Math.floor(100 / ${w})`;
            textSummary = `斜纹布料 / 固定幅宽 100CM / 排 ${res.daoCount}刀 / ${calculatedY} Y`;
          } else {
            calcFormula = `(${l} / 91.44) / Math.floor((${widthInVal} * 2.54) / ${w})`;
            textSummary = `常规布料 / 幅宽 ${widthInVal}寸 / 排 ${res.daoCount}刀 / ${calculatedY} Y`;
          }
        }
      } else {
        const res = calcFabricPvc(l);
        if (res.ok === false) {
          errorMsg = res.reason;
        } else {
          calculatedY = res.yards.toFixed(4);
          calcFormula = `(Math.floor(60 / (${l} / 91.44)) * (${l} / 91.44)) + 1`;
          textSummary = `PVC夹网布 / 单条 ${res.singleYard.toFixed(3)} Y / 卷切 ${res.maxStrips}条 / ${calculatedY} Y`;
        }
      }

      if (errorMsg) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: errorMsg,
        };
      }

      return {
        lineNo: idx + 1,
        raw: trimmed,
        isValid: true,
        length: l,
        width: w,
        widthIn: widthInVal,
        mType,
        isTwill: isLineTwill,
        resultY: calculatedY,
        note: finalNote || '批量行',
        formula: calcFormula,
        summary: textSummary,
      };
    });

    return parsedList.filter((item): item is NonNullable<typeof item> => item !== null);
  };

  const batchItems = parseBatchLines();
  const validBatchItems = batchItems.filter(item => item.isValid);

  const handleSaveBatchToHistory = () => {
    if (validBatchItems.length === 0) return;
    validBatchItems.forEach((item) => {
      const matName = item.isTwill ? '斜纹布料' : (item.mType === 'regular' ? '常规布料' : 'PVC夹网布');
      onSaveHistory({
        type: 'fabric',
        materialName: matName,
        inputDescription: item.isTwill
          ? `【批量】裁片: ${item.length}×${item.width} CM，斜纹固定幅宽100CM`
          : `【批量】裁片: ${item.length}×${item.width} CM ${item.mType === 'regular' ? `(宽幅 ${item.widthIn}寸)` : '(PVC夹网)'}`,
        formulaUsed: item.formula,
        result: `${item.resultY} Y`,
        details: {
          materialType: item.mType,
          pieceLength: item.length,
          pieceWidth: item.width,
          widthInches: (item.mType === 'regular' && !item.isTwill) ? item.widthIn : 0,
          resultY: item.resultY,
          isTwill: item.isTwill ? 1 : 0,
        },
        note: item.note,
      });
    });
    setBatchText('');
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  const loadPreset = (preset: {
    type: 'regular' | 'pvc';
    widthInches: string;
    length: string;
    width: string;
  }) => {
    setMaterialType(preset.type);
    setWidthInches(preset.widthInches);
    setPieceLength(preset.length);
    setPieceWidth(preset.width);
    setIsTwill(false);
  };

  return (
    <div id="fabric-calculator" className="bg-white/40 border border-editorial-dark/15 rounded-none overflow-hidden transition-all duration-300">
      {/* Title block */}
      <div className="bg-editorial-dark text-editorial-bg px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">🧥</span>
          <div>
            <h3 className="font-serif font-medium text-base leading-tight text-editorial-bg">模块3：布料耗用核算</h3>
            <p className="text-[10px] uppercase tracking-widest text-editorial-bg/70 mt-0.5">工规级牛津布/网布/PVC排刀用量专家换算</p>
          </div>
        </div>
        <span className="text-[10px] font-mono tracking-wider bg-white/10 text-editorial-bg px-2 py-0.5 rounded-none uppercase">
          FABRIC_CALC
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
          {/* Left Inputs column */}
          <div className="lg:col-span-5 space-y-4">
            {/* Material selection */}
            <div>
              <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                1. 布料材质类型
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMaterialType('regular')}
                  className={`py-2 px-3 text-xs font-bold uppercase tracking-wider rounded-none border transition-all ${
                    materialType === 'regular'
                      ? 'bg-editorial-dark text-editorial-bg border-editorial-dark'
                      : 'bg-white/50 text-editorial-dark border-editorial-dark/20 hover:bg-[#EBEBE8]/50'
                  }`}
                >
                  常规布料 (牛津/网布)
                </button>
                <button
                  type="button"
                  onClick={() => setMaterialType('pvc')}
                  className={`py-2 px-3 text-xs font-bold uppercase tracking-wider rounded-none border transition-all ${
                    materialType === 'pvc'
                      ? 'bg-editorial-dark text-editorial-bg border-editorial-dark'
                      : 'bg-white/50 text-editorial-dark border-editorial-dark/20 hover:bg-[#EBEBE8]/50'
                  }`}
                >
                  PVC 夹网布
                </button>
              </div>
            </div>

            {/* Width in Inches (Only regular) */}
            {materialType === 'regular' && (
              <div className={isTwill ? 'opacity-50' : ''}>
                <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex justify-between">
                  <span>2. 布料宽幅 (Inches)</span>
                  <span className="text-[9px] font-normal text-editorial-muted/80">1寸 = 2.54 CM</span>
                </label>
                <input
                  id="fabric-width-inches"
                  type="text"
                  disabled={isTwill}
                  value={widthInches}
                  onChange={(e) => setWidthInches(e.target.value)}
                  placeholder={isTwill ? "斜纹已固定 100 CM 幅宽" : "请输入布料宽幅（单位：寸），如 58, 60..."}
                  className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                />
              </div>
            )}

            {materialType === 'regular' && (
              <label
                htmlFor="fabric-twill"
                className="flex items-start gap-2.5 cursor-pointer select-none bg-white/40 border border-editorial-dark/15 px-3 py-2.5"
              >
                <input
                  id="fabric-twill"
                  type="checkbox"
                  checked={isTwill}
                  onChange={(e) => setIsTwill(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-editorial-dark cursor-pointer"
                />
                <span className="text-xs text-editorial-dark leading-snug">
                  斜纹布料
                  <span className="text-editorial-muted">
                    {' '}（固定按 100CM 幅宽排刀，忽略上方宽幅输入）
                  </span>
                </span>
              </label>
            )}

            {/* Piece dimensions */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                  {materialType === 'regular' ? '3. 裁片长度 (CM)' : '2. 裁片长度 (CM)'}
                </label>
                <input
                  id="fabric-piece-length"
                  type="text"
                  value={pieceLength}
                  onChange={(e) => setPieceLength(e.target.value)}
                  placeholder="长度 (CM)"
                  className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                  {materialType === 'regular' ? '4. 裁片宽度 (CM)' : '3. 裁片宽度 (CM)'}
                </label>
                <input
                  id="fabric-piece-width"
                  type="text"
                  value={pieceWidth}
                  onChange={(e) => setPieceWidth(e.target.value)}
                  placeholder="宽度 (CM)"
                  className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                />
              </div>
            </div>

            {/* Quick presets */}
            <div>
              <span className="text-[10px] uppercase font-bold tracking-widest text-editorial-muted block mb-1">常规打版裁片预设:</span>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => loadPreset({ type: 'regular', widthInches: '60', length: '45', width: '30' })}
                  className="text-xs bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                >
                  🎒 牛津布裁片 (60寸, 45x30 CM)
                </button>
                <button
                  type="button"
                  onClick={() => loadPreset({ type: 'pvc', widthInches: '', length: '120', width: '80' })}
                  className="text-xs bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                >
                  ⛺ PVC夹网布条 (120x80 CM)
                </button>
              </div>
            </div>

            {/* Note Input */}
            <div>
              <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex items-center justify-between">
                <span>{materialType === 'regular' ? '5.' : '4.'} 生产备注说明 (可选)</span>
                <span className="text-[9px] text-editorial-muted font-normal">记录现场规格或订单号</span>
              </label>
              <input
                id="fabric-input-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例：牛津纺主料裁片 / C班组裁剪..."
                className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-xs text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all"
              />
            </div>
          </div>

          {/* Right Results column */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
            {warning ? (
              <div className="bg-[#EBEBE8]/30 rounded-none border border-editorial-dark/10 p-6 flex flex-col items-center justify-center text-center h-full min-h-[220px]">
                <div className="w-12 h-12 bg-[#EBEBE8]/80 border border-editorial-dark/15 rounded-full flex items-center justify-center text-editorial-dark mb-3">
                  <Info className="w-5 h-5" />
                </div>
                <h4 className="text-xs uppercase tracking-widest font-bold text-editorial-dark mb-1">等待物料参数输入</h4>
                <p className="text-xs text-editorial-muted max-w-xs leading-relaxed font-serif">
                  {warning}。输入裁片长度和裁剪排刀数据，系统将基于精细公式瞬间自动折合算出码数耗量。
                </p>
              </div>
            ) : (
              <div className="space-y-4 h-full flex flex-col justify-between">
                {/* Report display */}
                <div className="bg-editorial-dark text-editorial-bg rounded-none p-5 space-y-4 border border-editorial-dark">
                  <div className="flex justify-between items-center border-b border-editorial-bg/10 pb-2.5">
                    <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-editorial-bg/60 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      布料裁切测算报告
                    </span>
                    <span className="text-[10px] font-mono text-editorial-bg bg-white/10 px-2 py-0.5 rounded-none">
                      FABRIC_MATCH_OK
                    </span>
                  </div>

                  {/* Formula details */}
                  <div className="space-y-3">
                    <div className="text-xs">
                      <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block mb-1">
                        {materialType === 'regular' ? '裁切排刀公式:' : 'PVC卷装整备公式:'}
                      </span>
                      <code className="block bg-black/30 text-editorial-bg/90 px-3 py-1.5 rounded-none text-xs font-mono break-all whitespace-pre-wrap">
                        {formulaStr}
                      </code>
                    </div>
                    <div className="text-xs">
                      <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block mb-1">参数带入:</span>
                      <code className="block bg-black/15 text-editorial-bg/80 px-3 py-1.5 rounded-none text-[11px] font-mono break-all whitespace-pre-wrap">
                        {paramsStr}
                      </code>
                    </div>

                    {/* Math stats details */}
                    <div className="text-[11px] border-t border-white/5 pt-2 text-editorial-bg/70 font-mono">
                      系统研判：{detailSummary}
                    </div>

                    {/* Big outcome */}
                    <div className="pt-2 border-t border-white/5">
                      <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block">最终采购/用料预算:</span>
                      <div className="flex items-baseline mt-1">
                        <span className="text-5xl md:text-6xl font-normal font-serif text-editorial-bg tracking-tight">
                          {resultY}
                        </span>
                        <span className="text-lg font-normal tracking-widest text-editorial-bg/60 ml-2 font-serif uppercase">码 / Yards</span>
                      </div>
                      <p className="text-[10px] text-editorial-bg/40 mt-1 font-serif italic">
                        * 严格匹配制造业工规，已自动保留至小数点后 4 位。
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
                    id="fabric-report-box"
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
                  <span className="font-semibold text-editorial-dark">格式: 长度,宽度,宽幅,类型,备注</span>
                </div>
              </div>
              <textarea
                id="fabric-batch-textarea"
                rows={10}
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
                placeholder="45, 30&#10;55, 35, 58, regular, 规格一&#10;45, 17, twill, 斜纹布料&#10;120, 80, pvc, 网兜夹网布"
                className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark font-mono focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all"
              />
              <p className="text-[10px] text-editorial-muted mt-1.5 leading-relaxed">
                * 材质支持 <strong>regular / 常规</strong>、<strong>pvc / 夹网</strong> 或 <strong>twill / 斜纹</strong>。
                若未指定，幅宽默认为 <span className="font-mono">{widthInches}寸</span>，材质默认为 <strong>{materialType === 'regular' ? '常规布' : 'PVC夹网'}</strong>。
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
                    批量解析器状态预览
                  </span>
                  <span className="text-[10px] font-mono text-editorial-bg bg-white/10 px-2 py-0.5 rounded-none">
                    BATCH_PARSER_v1.0
                  </span>
                </div>

                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1 font-mono text-xs">
                  {batchItems.length === 0 ? (
                    <div className="text-center py-12 text-editorial-bg/40 leading-relaxed font-serif">
                      <HelpCircle className="w-8 h-8 mx-auto opacity-30 mb-2" />
                      在左侧多行文本框中输入物料规格参数<br />
                      即可在此实时显示系统逐行研判与工规换算状态。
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
                            <div>结果: <strong className="text-white text-xs">{item.resultY} Y</strong> ({item.summary})</div>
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
                * 批量模式将严格针对每一行中的尺寸运行国家级裁切损耗与排刀计算。
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
