import React, { useState, useEffect } from 'react';
import { Copy, FileText, Check, Info, Save, ListRestart, HelpCircle } from 'lucide-react';
import { calculateBagWeight } from '../lib/calc';
import { CalculationHistoryItem, PEBagInput } from '../types';

interface BagCalculatorProps {
  initialWidth?: string;
  initialLength?: string;
  initialThickness?: string;
  onSaveHistory: (item: Omit<CalculationHistoryItem, 'id' | 'timestamp'>) => void;
}

export const BagCalculator: React.FC<BagCalculatorProps> = ({
  initialWidth = '',
  initialLength = '',
  initialThickness = '',
  onSaveHistory,
}) => {
  const [inputs, setInputs] = useState<PEBagInput>({
    width: '',
    length: '',
    thickness: '',
  });
  const [copied, setCopied] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [note, setNote] = useState<string>('');

  // Batch Mode states
  const [calcMode, setCalcMode] = useState<'single' | 'batch'>('single');
  const [batchText, setBatchText] = useState<string>('');

  // Sync inputs with parsed values from smart router
  useEffect(() => {
    if (initialWidth || initialLength || initialThickness) {
      setInputs({
        width: initialWidth || inputs.width,
        length: initialLength || inputs.length,
        thickness: initialThickness || inputs.thickness,
      });
    }
  }, [initialWidth, initialLength, initialThickness]);

  const handleInputChange = (field: keyof PEBagInput, value: string) => {
    setInputs((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const wNum = parseFloat(inputs.width);
  const lNum = parseFloat(inputs.length);
  const tNum = parseFloat(inputs.thickness);

  const isWValid = !isNaN(wNum) && wNum > 0;
  const isLValid = !isNaN(lNum) && lNum > 0;
  const isTValid = !isNaN(tNum) && tNum > 0;

  const allValid = isWValid && isLValid && isTValid;

  // Calculate PE bag single weight
  let singleWeight = '';
  if (allValid) {
    const calcRes = calculateBagWeight(wNum, lNum, tNum);
    if (calcRes.ok) {
      singleWeight = calcRes.value.toFixed(3);
    }
  }

  // Generate specific error messages based on missing fields
  const getMissingFieldsMessage = () => {
    const missing: string[] = [];
    if (!inputs.width) missing.push('开口宽');
    if (!inputs.length) missing.push('长度');
    if (!inputs.thickness) missing.push('厚度');

    if (missing.length > 0) {
      return `请提供${missing.join('、')}`;
    }

    // Invalid numeric inputs
    const invalid: string[] = [];
    if (inputs.width && !isWValid) invalid.push('开口宽需大于0');
    if (inputs.length && !isLValid) invalid.push('长度需大于0');
    if (inputs.thickness && !isTValid) invalid.push('厚度需大于0');

    if (invalid.length > 0) {
      return `参数校验失败: ${invalid.join(', ')}`;
    }

    return null;
  };

  const warning = getMissingFieldsMessage();

  // Create formatted output text strictly matching Output Constraints
  const reportText = allValid
    ? `物料类型：PE胶袋\n胶袋规格：${inputs.width}CM开口 * ${inputs.length}CM * ${inputs.thickness}MM\n计算结果：单只重量 = ${singleWeight} G（保留3位小数）`
    : '';

  const handleCopyReport = () => {
    if (!reportText) return;
    navigator.clipboard.writeText(reportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveToHistory = () => {
    if (!allValid) return;
    onSaveHistory({
      type: 'bag',
      materialName: `PE胶袋 ${inputs.width}x${inputs.length}x${inputs.thickness}`,
      inputDescription: `规格: ${inputs.width}x${inputs.length}x${inputs.thickness} (开口宽x长x厚)`,
      formulaUsed: `(${inputs.width} * ${inputs.length} * ${inputs.thickness}) * 0.184`,
      result: `单只重量 = ${singleWeight} G`,
      details: {
        '开口宽': `${inputs.width} CM`,
        '长度': `${inputs.length} CM`,
        '厚度': `${inputs.thickness} MM`,
        'PE聚乙烯密度常数': '0.184',
      },
      note: note.trim() || undefined,
    });
    setNote('');
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  // Compute visual bag mock aspect ratio to show live preview box
  const aspect = isWValid && isLValid ? Math.min(Math.max((wNum / lNum) * 100, 30), 100) : 60;

  // Batch Parser Engine
  const parseBatchLines = () => {
    const lines = batchText.split('\n');
    const parsedList = lines.map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return null;

      const parts = trimmed.split(/[,\uff0c\t]+/).map(s => s.trim());
      const wStr = parts[0] || '';
      const lStr = parts[1] || '';
      const tStr = parts[2] || '';
      const lineNote = parts[3] || '';

      const w = parseFloat(wStr);
      const l = parseFloat(lStr);
      const t = parseFloat(tStr);

      const isW = !isNaN(w) && w > 0;
      const isL = !isNaN(l) && l > 0;
      const isT = !isNaN(t) && t > 0;

      if (!wStr || !lStr || !tStr) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: '参数不足，需提供 [宽, 长, 厚]',
        };
      }

      if (!isW || !isL || !isT) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: '输入参数必须为大于0的正数',
        };
      }

      const calcRes = calculateBagWeight(w, l, t);
      if (calcRes.ok === false) {
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: false,
          error: calcRes.error || '计算失败',
        };
      }
      const sWeight = calcRes.value.toFixed(3);

      return {
        lineNo: idx + 1,
        raw: trimmed,
        isValid: true,
        width: w,
        length: l,
        thickness: t,
        singleWeight: sWeight,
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
        type: 'bag',
        materialName: `PE胶袋 ${item.width}x${item.length}x${item.thickness}`,
        inputDescription: `【批量】规格: ${item.width}x${item.length}x${item.thickness} (开口宽x长x厚)`,
        formulaUsed: item.formula,
        result: `单只重量 = ${item.singleWeight} G`,
        details: {
          '开口宽': `${item.width} CM`,
          '长度': `${item.length} CM`,
          '厚度': `${item.thickness} MM`,
          'PE聚乙烯密度常数': '0.184',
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
          <span className="text-xl">🛍️</span>
          <div>
            <h3 className="font-serif font-medium text-base leading-tight text-editorial-bg">模块2：PE胶袋计算</h3>
            <p className="text-[10px] uppercase tracking-widest text-editorial-bg/70 mt-0.5">高精度聚乙烯原料克重换算引擎</p>
          </div>
        </div>
        <span className="text-[10px] font-mono tracking-wider bg-white/10 text-editorial-bg px-2 py-0.5 rounded-none uppercase">
          PE_BAG_CALC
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
                {/* Opening Width */}
                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex justify-between">
                    <span>1. 开口宽 (Width)</span>
                    <span className="text-[9px] font-normal text-editorial-muted/80">厘米 / CM</span>
                  </label>
                  <input
                    id="bag-input-width"
                    type="number"
                    step="any"
                    value={inputs.width}
                    onChange={(e) => handleInputChange('width', e.target.value)}
                    placeholder="请输入胶袋开口处宽度..."
                    className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                  />
                </div>

                {/* Length */}
                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex justify-between">
                    <span>2. 长度 (Length)</span>
                    <span className="text-[9px] font-normal text-editorial-muted/80">厘米 / CM</span>
                  </label>
                  <input
                    id="bag-input-length"
                    type="number"
                    step="any"
                    value={inputs.length}
                    onChange={(e) => handleInputChange('length', e.target.value)}
                    placeholder="请输入胶袋高度/长度..."
                    className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                  />
                </div>

                {/* Thickness */}
                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex justify-between">
                    <span>3. 厚度 (Thickness)</span>
                    <span className="text-[9px] font-normal text-editorial-muted/80">毫米 / MM</span>
                  </label>
                  <input
                    id="bag-input-thickness"
                    type="number"
                    step="0.001"
                    value={inputs.thickness}
                    onChange={(e) => handleInputChange('thickness', e.target.value)}
                    placeholder="请输入胶袋单层厚度（如0.05）..."
                    className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                  />
                </div>

                {/* Quick Presets */}
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-editorial-muted block mb-1">常用工业袋型快捷录入:</span>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => setInputs({ width: '20', length: '30', thickness: '0.04' })}
                      className="text-xs bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2.5 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                    >
                      小 (20×30×0.04)
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputs({ width: '30', length: '45', thickness: '0.05' })}
                      className="text-xs bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2.5 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                    >
                      中 (30×45×0.05)
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputs({ width: '50', length: '70', thickness: '0.08' })}
                      className="text-xs bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2.5 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                    >
                      大 (50×70×0.08)
                    </button>
                  </div>
                </div>

                {/* Note Input */}
                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex items-center justify-between">
                    <span>4. 生产备注说明 (可选)</span>
                    <span className="text-[9px] text-editorial-muted font-normal">记录现场规格或订单号</span>
                  </label>
                  <input
                    id="bag-input-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="例：防尘胶套 / B班组二次封箱..."
                    className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-xs text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all"
                  />
                </div>

                {/* Dynamic visual bag mock */}
                <div className="bg-[#EBEBE8]/40 rounded-none p-3 border border-editorial-dark/10 flex flex-col items-center justify-center min-h-[110px]">
                  <span className="text-[10px] text-editorial-muted mb-2 self-start uppercase tracking-widest font-bold">胶袋几何比例预览</span>
                  {isWValid && isLValid ? (
                    <div
                      className="bg-editorial-dark/5 border-2 border-editorial-dark border-dashed rounded-none relative flex items-center justify-center transition-all duration-300"
                      style={{
                        width: `${aspect}%`,
                        height: '60px',
                      }}
                    >
                      <span className="text-[10px] font-bold text-editorial-dark absolute -top-4 font-mono">{inputs.width}cm (宽)</span>
                      <span className="text-[10px] font-bold text-editorial-dark absolute -right-14 font-mono">{inputs.length}cm (长)</span>
                      <span className="text-[9px] font-mono text-editorial-muted">{inputs.thickness || '0'}mm</span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-editorial-muted italic font-serif">请输入宽和长查看物理比例</div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4 animate-fadeIn">
                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1 flex items-center justify-between">
                    <span>多行胶袋参数批量输入区</span>
                    <span className="text-[9px] text-emerald-600 font-bold">支持回车多行输入</span>
                  </label>
                  <textarea
                    value={batchText}
                    onChange={(e) => setBatchText(e.target.value)}
                    placeholder={`输入格式，每行一组参数（英文逗号隔开）：
宽,长,厚,备注(选填)

例如：
25,40,0.05
30,50,0.06,A型自封袋
50,80,0.12,超厚防潮重负荷袋`}
                    className="w-full h-64 p-3 bg-white/60 border border-editorial-dark/20 rounded-none text-xs font-mono focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all leading-relaxed"
                  />
                </div>

                <div className="bg-[#EBEBE8]/40 border border-editorial-dark/10 p-3 text-[11px] space-y-1 text-editorial-muted font-serif">
                  <span className="font-bold text-editorial-dark uppercase tracking-widest text-[9px] block mb-1">💡 批量输入规范说明：</span>
                  <p>1. 参数顺序固定为：<strong className="text-editorial-dark">开口宽 (CM), 长度 (CM), 厚度 (MM)</strong>。</p>
                  <p>2. 可选地在第4个位置加入该行备注，以区分包装用处或产品款号。</p>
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
                  <h4 className="text-xs uppercase tracking-widest font-bold text-editorial-dark mb-1">等待胶袋物理参数</h4>
                  <p className="text-xs text-editorial-muted max-w-xs leading-relaxed font-serif">
                    {warning}。
                  </p>
                </div>
              ) : (
                <div className="space-y-4 h-full flex flex-col justify-between">
                  {/* Visual calculation display - DARK ELEGANT OVERLAY style */}
                  <div className="bg-editorial-dark text-editorial-bg rounded-none p-5 space-y-4 border border-editorial-dark">
                    <div className="flex justify-between items-center border-b border-editorial-bg/10 pb-2.5">
                      <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-editorial-bg/60 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        克重测算报告
                      </span>
                      <span className="text-[10px] font-mono text-editorial-bg bg-white/10 px-2 py-0.5 rounded-none">
                        PE_MATCH_OK
                      </span>
                    </div>

                    {/* Math Step Showcase */}
                    <div className="space-y-3">
                      <div className="text-xs">
                        <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block mb-1">计算公式 (PE胶袋克重):</span>
                        <code className="block bg-black/30 text-editorial-bg/90 px-3 py-1.5 rounded-none text-xs font-mono">
                          单只重量(G) = (开口宽 * 长度 * 厚度) * 0.184
                        </code>
                      </div>

                      <div className="text-xs">
                        <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block mb-1">公式参数带入:</span>
                        <code className="block bg-black/15 text-editorial-bg/80 px-3 py-1.5 rounded-none text-[11px] font-mono whitespace-pre-wrap">
                          ({inputs.width} * {inputs.length} * {inputs.thickness}) * 0.184
                        </code>
                      </div>

                      {/* Massive final weight */}
                      <div className="pt-2">
                        <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block">计算结果:</span>
                        <div className="flex items-baseline mt-1">
                          <span className="text-5xl md:text-6xl font-normal font-serif text-editorial-bg tracking-tight">
                            {singleWeight}
                          </span>
                          <span className="text-lg font-normal tracking-widest text-editorial-bg/60 ml-2 font-serif uppercase">克 / G</span>
                        </div>
                        <p className="text-[10px] text-editorial-bg/40 mt-1 font-serif italic">
                          * 严格遵守四舍五入要求，已精确保留至 3 位小数。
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
                      id="bag-report-box"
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
                      胶袋批量规格实时分析
                    </span>
                    <span className="text-[9px] font-mono text-editorial-bg bg-editorial-dark px-1.5 py-0.5 rounded-none">
                      ROWS: {batchItems.length}
                    </span>
                  </div>

                  {batchItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center text-center py-12 text-editorial-muted">
                      <HelpCircle className="w-8 h-8 text-editorial-dark/15 mb-2" />
                      <p className="text-xs font-serif">左侧文本区未检测到有效数据行</p>
                      <p className="text-[10px] mt-1">请输入符合规范的宽、长、厚数据（例如 30,50,0.05）。</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs font-mono border-collapse">
                        <thead>
                          <tr className="border-b border-editorial-dark/10 text-editorial-muted text-[10px] uppercase font-bold">
                            <th className="py-2 pr-2">行号</th>
                            <th className="py-2 px-2">开口宽x长</th>
                            <th className="py-2 px-2">厚度</th>
                            <th className="py-2 px-2 text-right">单只克重</th>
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
                                {item.isValid ? `${item.width} x ${item.length} CM` : <span className="text-red-500 font-bold">{item.raw || '空'}</span>}
                              </td>
                              <td className="py-2 px-2">
                                {item.isValid ? `${item.thickness} MM` : '-'}
                              </td>
                              <td className="py-2 px-2 text-right font-bold text-editorial-dark">
                                {item.isValid ? `${item.singleWeight} G` : '-'}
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
