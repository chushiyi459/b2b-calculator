import React, { useState, useEffect } from 'react';
import { FileText, Info, Save, Check, Copy } from 'lucide-react';
import { calcPackageOuterBox, calcPackageDivider } from '../lib/calc';
import { CalculationHistoryItem } from '../types';

interface PackageCalculatorProps {
  onSaveHistory: (item: Omit<CalculationHistoryItem, 'id' | 'timestamp'>) => void;
  initialData?: {
    subType?: 'outer_box' | 'divider';
    itemLength?: string;
    itemWidth?: string;
    itemHeight?: string;
    packQty?: string;
    dividerCount?: string;
    orderQty?: string;
    rawText?: string;
  };
}

type SubType = 'outer_box' | 'divider';

export const PackageCalculator: React.FC<PackageCalculatorProps> = ({
  onSaveHistory,
  initialData,
}) => {
  const [subType, setSubType] = useState<SubType>('outer_box');

  // Outer Box States
  const [itemLength, setItemLength] = useState('');
  const [itemWidth, setItemWidth] = useState('');
  const [itemHeight, setItemHeight] = useState('');
  const [packQty, setPackQty] = useState('');

  // Divider States
  const [dividerCount, setDividerCount] = useState('');
  const [orderQty, setOrderQty] = useState('');

  const [copied, setCopied] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [note, setNote] = useState('');

  // Batch Mode states
  const [calcMode, setCalcMode] = useState<'single' | 'batch'>('single');
  const [batchText, setBatchText] = useState<string>('');

  // Sync initialData if routed by SmartRouter
  useEffect(() => {
    if (initialData) {
      if (initialData.subType) setSubType(initialData.subType);
      if (initialData.itemLength) setItemLength(initialData.itemLength);
      if (initialData.itemWidth) setItemWidth(initialData.itemWidth);
      if (initialData.itemHeight) setItemHeight(initialData.itemHeight);
      if (initialData.packQty) setPackQty(initialData.packQty);
      if (initialData.dividerCount) setDividerCount(initialData.dividerCount);
      if (initialData.orderQty) setOrderQty(initialData.orderQty);
      setIsSaved(false);
    }
  }, [initialData]);

  // Reset save state on change
  useEffect(() => {
    setIsSaved(false);
  }, [subType, itemLength, itemWidth, itemHeight, packQty, dividerCount, orderQty]);

  // Calculations
  let warning = '';
  let reportText = '';
  let formulaStr = '';
  let paramsStr = '';
  let detailSummary = '';
  let resultVal = '0.0000';
  let resultUnit = '';
  let materialName = '';

  if (subType === 'outer_box') {
    materialName = '包装 / 外箱用量';
    const isLenValid = !isNaN(parseFloat(itemLength)) && parseFloat(itemLength) > 0;
    const isWidthValid = !isNaN(parseFloat(itemWidth)) && parseFloat(itemWidth) > 0;
    const isHeightValid = !isNaN(parseFloat(itemHeight)) && parseFloat(itemHeight) > 0;
    const isQtyValid = !isNaN(parseInt(packQty)) && parseInt(packQty) > 0;

    if (!itemLength || !itemWidth || !itemHeight || !packQty) {
      warning = '请输入实物的长宽高尺寸及每箱装箱数量';
    } else if (!isLenValid || !isWidthValid || !isHeightValid || !isQtyValid) {
      warning = '请输入合法的尺寸和数量参数';
    } else {
      const L_in = parseFloat(itemLength);
      const W_in = parseFloat(itemWidth);
      const H_in = parseFloat(itemHeight);
      const qty = parseInt(packQty);

      const res = calcPackageOuterBox(L_in, W_in, H_in, qty);
      if (res.ok === false) {
        warning = res.reason;
      } else {
        resultVal = res.usagePerPiece.toFixed(5);
        resultUnit = '个 / PCS';

        formulaStr = '外箱尺寸 = 四舍五入(实物尺寸 + 1.5)\n外箱单件用量 = 1 / 每箱装数量';
        paramsStr = `长度: Math.round(${L_in} + 1.5) = ${res.boxLength} CM\n宽度: Math.round(${W_in} + 1.5) = ${res.boxWidth} CM\n高度: Math.round(${H_in} + 1.5) = ${res.boxHeight} CM\n单件用量: 1 / ${qty} = ${resultVal} 个`;
        detailSummary = `外箱规格 / 外箱尺寸: ${res.boxLength}×${res.boxWidth}×${res.boxHeight} CM (实物: ${L_in}×${W_in}×${H_in} CM) / 单箱装: ${qty} / 单件用量: ${resultVal} 个`;
      }
    }
  } else {
    materialName = '包装 / 隔板耗用';
    const isDivValid = !isNaN(parseInt(dividerCount)) && parseInt(dividerCount) >= 0;
    const isOrderValid = !isNaN(parseInt(orderQty)) && parseInt(orderQty) > 0;

    if (!dividerCount || !orderQty) {
      warning = '请输入总隔板数及订单总数量';
    } else if (!isDivValid || !isOrderValid) {
      warning = '请输入合法的数量值';
    } else {
      const divs = parseInt(dividerCount);
      const order = parseInt(orderQty);

      const res = calcPackageDivider(divs, order);
      if (res.ok === false) {
        warning = res.reason;
      } else {
        resultVal = res.usagePerPiece.toFixed(5);
        resultUnit = '张 / PCS';

        formulaStr = '隔板单件用量 = 总隔板数 / 订单总数量';
        paramsStr = `${divs} / ${order} = ${resultVal} 张/个`;
        detailSummary = `隔板耗用 / 总隔板数: ${divs} 张 / 订单总量: ${order} 个 / 单件隔板分配用量: ${resultVal} 张`;
      }
    }
  }

  // Generate output report text
  if (!warning) {
    if (subType === 'outer_box') {
      const L_in = parseFloat(itemLength);
      const W_in = parseFloat(itemWidth);
      const H_in = parseFloat(itemHeight);
      const boxL = Math.round(L_in + 1.5);
      const boxW = Math.round(W_in + 1.5);
      const boxH = Math.round(H_in + 1.5);
      
      reportText = `物料类型：外箱\n核心参数：实物尺寸 ${itemLength}x${itemWidth}x${itemHeight} CM，设计外箱尺寸为 ${boxL}x${boxW}x${boxH} CM\n计算结果：最终外箱单件用量为 ${resultVal} 个`;
    } else {
      reportText = `物料类型：隔板\n核心参数：总装隔板数 ${dividerCount} 张，订单总数 ${orderQty} 只\n计算结果：最终隔板单件用量为 ${resultVal} 张`;
    }
  }

  const handleCopyReport = () => {
    if (!reportText) return;
    navigator.clipboard.writeText(reportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveToHistory = () => {
    if (warning || !reportText) return;
    onSaveHistory({
      type: 'package',
      materialName,
      inputDescription: subType === 'outer_box' 
        ? `实物 ${itemLength}×${itemWidth}×${itemHeight} CM (每箱装 ${packQty})`
        : `总隔板: ${dividerCount} 张 / 订单数: ${orderQty}`,
      formulaUsed: formulaStr,
      result: `${resultVal} ${resultUnit.split(' / ')[0]}`,
      details: {
        subType,
        resultVal,
        resultUnit,
      },
      note: note.trim() || undefined,
    });
    setNote('');
    setIsSaved(true);
  };

  // Batch Parser Engine for Packaging
  const parseBatchLines = () => {
    const lines = batchText.split('\n');
    const parsedList = lines.map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return null;

      const parts = trimmed.split(/[,\uff0c\t]+/).map(s => s.trim());
      
      if (subType === 'outer_box') {
        const lenStr = parts[0] || '';
        const widthStr = parts[1] || '';
        const heightStr = parts[2] || '';
        const qtyStr = parts[3] || '';
        const lineNote = parts[4] || '';

        const len = parseFloat(lenStr);
        const w = parseFloat(widthStr);
        const h = parseFloat(heightStr);
        const qty = parseInt(qtyStr);

        const isLenValid = !isNaN(len) && len > 0;
        const isWidthValid = !isNaN(w) && w > 0;
        const isHeightValid = !isNaN(h) && h > 0;
        const isQtyValid = !isNaN(qty) && qty > 0;

        if (!lenStr || !widthStr || !heightStr || !qtyStr) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '缺少参数，需提供 [实物长, 实物宽, 实物高, 装箱数量]' };
        }
        if (!isLenValid || !isWidthValid || !isHeightValid || !isQtyValid) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '长宽高及装箱数需为大于0的正数' };
        }

        const res = calcPackageOuterBox(len, w, h, qty);
        if (res.ok === false) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: res.reason };
        }
        const rVal = res.usagePerPiece.toFixed(5);

        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: true,
          materialName: '包装 / 外箱用量',
          inputDescription: `实物 ${len}x${w}x${h} CM | 装箱 ${qty} | 外箱 ${res.boxLength}x${res.boxWidth}x${res.boxHeight} CM`,
          formulaUsed: '外箱尺寸 = 四舍五入(实物尺寸 + 1.5)\n外箱单件用量 = 1 / 每箱装数量',
          result: `${rVal} 个`,
          details: { subType, resultVal: rVal, resultUnit: '个 / PCS' },
          note: lineNote,
        };
      } else {
        const divStr = parts[0] || '';
        const orderStr = parts[1] || '';
        const lineNote = parts[2] || '';

        const divs = parseInt(divStr);
        const order = parseInt(orderStr);

        const isDivValid = !isNaN(divs) && divs >= 0;
        const isOrderValid = !isNaN(order) && order > 0;

        if (!divStr || !orderStr) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '缺少参数，需提供 [总隔板数, 订单总数]' };
        }
        if (!isDivValid || !isOrderValid) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '隔板数及订单数需为正数，且订单数需大于0' };
        }

        const res = calcPackageDivider(divs, order);
        if (res.ok === false) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: res.reason };
        }
        const rVal = res.usagePerPiece.toFixed(5);

        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: true,
          materialName: '包装 / 隔板耗用',
          inputDescription: `总隔板 ${divs} 张 | 订单总量 ${order} 个`,
          formulaUsed: '隔板单件用量 = 总隔板数 / 订单总数量',
          result: `${rVal} 张`,
          details: { subType, resultVal: rVal, resultUnit: '张 / PCS' },
          note: lineNote,
        };
      }
    });

    return parsedList.filter((item): item is NonNullable<typeof item> => item !== null);
  };

  const batchItems = parseBatchLines();
  const validBatchItems = batchItems.filter(item => item.isValid);

  const handleSaveBatchToHistory = () => {
    if (validBatchItems.length === 0) return;
    validBatchItems.forEach((item) => {
      onSaveHistory({
        type: 'package',
        materialName: item.materialName,
        inputDescription: `【批量】${item.inputDescription}`,
        formulaUsed: item.formulaUsed,
        result: item.result,
        details: item.details,
        note: item.note.trim() || '批量导入行',
      });
    });
    setBatchText('');
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  const loadPreset = (type: SubType, params: { [key: string]: string }) => {
    setSubType(type);
    if (type === 'outer_box') {
      setItemLength(params.itemLength || '');
      setItemWidth(params.itemWidth || '');
      setItemHeight(params.itemHeight || '');
      setPackQty(params.packQty || '');
    } else {
      setDividerCount(params.dividerCount || '');
      setOrderQty(params.orderQty || '');
    }
  };

  return (
    <div id="package-calculator" className="bg-white/40 border border-editorial-dark/15 rounded-none overflow-hidden transition-all duration-300">
      {/* Title block */}
      <div className="bg-editorial-dark text-editorial-bg px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">📦</span>
          <div>
            <h3 className="font-serif font-medium text-base leading-tight text-editorial-bg">模块6：包装与外箱核算</h3>
            <p className="text-[10px] uppercase tracking-widest text-editorial-bg/70 mt-0.5">工规级外箱冗余尺寸测算、装箱用量及内部纸卡隔板分配中枢</p>
          </div>
        </div>
        <span className="text-[10px] font-mono tracking-wider bg-white/10 text-editorial-bg px-2 py-0.5 rounded-none uppercase">
          PACKAGE_CARTON_CALC
        </span>
      </div>

      <div className="p-6">
        {calcMode === 'single' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Inputs Column */}
            <div className="lg:col-span-5 space-y-4">
              {/* Mode Switcher */}
              <div className="flex border-b border-editorial-dark/15 pb-1">
                <button
                  type="button"
                  onClick={() => setCalcMode('single')}
                  className="flex-1 pb-2 text-xs font-bold tracking-wider uppercase text-center cursor-pointer transition-all border-b-2 border-editorial-dark text-editorial-dark"
                >
                  单件常规核算
                </button>
                <button
                  type="button"
                  onClick={() => setCalcMode('batch')}
                  className="flex-1 pb-2 text-xs font-bold tracking-wider uppercase text-center cursor-pointer transition-all text-editorial-muted hover:text-editorial-dark"
                >
                  批量导入模式
                </button>
              </div>

              {/* SubType Selection */}
              <div>
                <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                  1. 包装构件选择
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSubType('outer_box')}
                    className={`py-2 px-3 text-xs font-bold uppercase tracking-wider rounded-none border transition-all ${
                      subType === 'outer_box'
                        ? 'bg-editorial-dark text-editorial-bg border-editorial-dark'
                        : 'bg-white/50 text-editorial-dark border-editorial-dark/20 hover:bg-[#EBEBE8]/50'
                    }`}
                  >
                    外箱尺寸与用量
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubType('divider')}
                    className={`py-2 px-3 text-xs font-bold uppercase tracking-wider rounded-none border transition-all ${
                      subType === 'divider'
                        ? 'bg-editorial-dark text-editorial-bg border-editorial-dark'
                        : 'bg-white/50 text-editorial-dark border-editorial-dark/20 hover:bg-[#EBEBE8]/50'
                    }`}
                  >
                    纸隔板/卡板耗用
                  </button>
                </div>
              </div>

              {/* Dynamic input fields depending on chosen subType */}
              {subType === 'outer_box' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1">
                        实物长 (CM)
                      </label>
                      <input
                        id="item-length"
                        type="text"
                        value={itemLength}
                        onChange={(e) => setItemLength(e.target.value)}
                        placeholder="L"
                        className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none transition-all font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1">
                        实物宽 (CM)
                      </label>
                      <input
                        id="item-width"
                        type="text"
                        value={itemWidth}
                        onChange={(e) => setItemWidth(e.target.value)}
                        placeholder="W"
                        className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none transition-all font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1">
                        实物高 (CM)
                      </label>
                      <input
                        id="item-height"
                        type="text"
                        value={itemHeight}
                        onChange={(e) => setItemHeight(e.target.value)}
                        placeholder="H"
                        className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none transition-all font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex justify-between">
                      <span>每箱装载实物数 (PCS)</span>
                      <span className="text-[9px] font-normal text-editorial-muted/80">用于换算单件分摊用量</span>
                    </label>
                    <input
                      id="pack-qty"
                      type="text"
                      value={packQty}
                      onChange={(e) => setPackQty(e.target.value)}
                      placeholder="每箱装数量，如 24..."
                      className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                    />
                  </div>
                </div>
              )}

              {subType === 'divider' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                      总使用隔板数量 (张 / 片)
                    </label>
                    <input
                      id="divider-count"
                      type="text"
                      value={dividerCount}
                      onChange={(e) => setDividerCount(e.target.value)}
                      placeholder="请输入用于该批货的总隔板纸卡数，如 120..."
                      className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                      投产订单总数量 (只 / 套)
                    </label>
                    <input
                      id="divider-order-qty"
                      type="text"
                      value={orderQty}
                      onChange={(e) => setOrderQty(e.target.value)}
                      placeholder="该批订单的总数，如 2000..."
                      className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                    />
                  </div>
                </div>
              )}

              {/* Quick Presets */}
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-editorial-muted block mb-1">包装工规方案预设:</span>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => loadPreset('outer_box', { itemLength: '42.2', itemWidth: '28.4', itemHeight: '34.6', packQty: '12' })}
                    className="text-[11px] bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                  >
                    📦 电脑椅外箱 (12入, 42x28x34)
                  </button>
                  <button
                    type="button"
                    onClick={() => loadPreset('outer_box', { itemLength: '58.5', itemWidth: '38.0', itemHeight: '12.2', packQty: '24' })}
                    className="text-[11px] bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                  >
                    📦 储物箱大外箱 (24入, 58x38x12)
                  </button>
                  <button
                    type="button"
                    onClick={() => loadPreset('divider', { dividerCount: '150', orderQty: '3000' })}
                    className="text-[11px] bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                  >
                    📂 订单纸防撞卡板 (150/3000)
                  </button>
                </div>
              </div>

              {/* Note Input */}
              <div>
                <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5 flex items-center justify-between">
                  <span>生产备注说明 (可选)</span>
                  <span className="text-[9px] text-editorial-muted font-normal">记录现场规格或订单号</span>
                </label>
                <input
                  id="package-input-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="例：加厚五层瓦楞纸箱 / 仓库组发货..."
                  className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-xs text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all"
                />
              </div>
            </div>

            {/* Right Calculation Reports */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
              {warning ? (
                <div className="bg-[#EBEBE8]/30 rounded-none border border-editorial-dark/10 p-6 flex flex-col items-center justify-center text-center h-full min-h-[220px]">
                  <div className="w-12 h-12 bg-[#EBEBE8]/80 border border-editorial-dark/15 rounded-full flex items-center justify-center text-editorial-dark mb-3">
                    <Info className="w-5 h-5" />
                  </div>
                  <h4 className="text-xs uppercase tracking-widest font-bold text-editorial-dark mb-1">等待包装参数输入</h4>
                  <p className="text-xs text-editorial-muted max-w-xs leading-relaxed font-serif">
                    {warning}。输入相应包装要素尺寸及订单总重配比例，系统将自动核算出工规级单件包装及纸箱的采购比例。
                  </p>
                </div>
              ) : (
                <div className="space-y-4 h-full flex flex-col justify-between">
                  {/* Output Report Panel */}
                  <div className="bg-editorial-dark text-editorial-bg rounded-none p-5 space-y-4 border border-editorial-dark">
                    <div className="flex justify-between items-center border-b border-editorial-bg/10 pb-2.5">
                      <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-editorial-bg/60 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        包装外箱精密装量报告
                      </span>
                      <span className="text-[10px] font-mono text-editorial-bg bg-white/10 px-2 py-0.5 rounded-none">
                        PACKAGING_MATCH_OK
                      </span>
                    </div>

                    {/* Formula details */}
                    <div className="space-y-3">
                      <div className="text-xs">
                        <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block mb-1">物料核算公式:</span>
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
                        <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block">单件摊派耗用备料比:</span>
                        <div className="flex items-baseline mt-1">
                          <span className="text-5xl md:text-6xl font-normal font-serif text-editorial-bg tracking-tight">
                            {resultVal}
                          </span>
                          <span className="text-lg font-normal tracking-widest text-editorial-bg/60 ml-2 font-serif uppercase">{subType === 'outer_box' ? '个 / PCS' : '张 / PCS'}</span>
                        </div>
                        <p className="text-[10px] text-editorial-bg/40 mt-1 font-serif italic">
                          * 严格匹配制造业工规，已自动对齐外箱尺寸安全阀值 (长/宽/高各自追加 1.5CM 冗余度并四舍五入整定)。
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
                      id="package-report-box"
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Input text area */}
            <div className="lg:col-span-5 space-y-4">
              {/* Mode Switcher */}
              <div className="flex border-b border-editorial-dark/15 pb-1">
                <button
                  type="button"
                  onClick={() => setCalcMode('single')}
                  className="flex-1 pb-2 text-xs font-bold tracking-wider uppercase text-center cursor-pointer transition-all text-editorial-muted hover:text-editorial-dark"
                >
                  单件常规核算
                </button>
                <button
                  type="button"
                  onClick={() => setCalcMode('batch')}
                  className="flex-1 pb-2 text-xs font-bold tracking-wider uppercase text-center cursor-pointer transition-all border-b-2 border-editorial-dark text-editorial-dark"
                >
                  批量导入模式
                </button>
              </div>

              {/* SubType Selection */}
              <div>
                <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                  1. 批量导入构件
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSubType('outer_box')}
                    className={`py-2 px-3 text-xs font-bold uppercase tracking-wider rounded-none border transition-all ${
                      subType === 'outer_box'
                        ? 'bg-editorial-dark text-editorial-bg border-editorial-dark'
                        : 'bg-white/50 text-editorial-dark border-editorial-dark/20 hover:bg-[#EBEBE8]/50'
                    }`}
                  >
                    外箱尺寸与用量
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubType('divider')}
                    className={`py-2 px-3 text-xs font-bold uppercase tracking-wider rounded-none border transition-all ${
                      subType === 'divider'
                        ? 'bg-editorial-dark text-editorial-bg border-editorial-dark'
                        : 'bg-white/50 text-editorial-dark border-editorial-dark/20 hover:bg-[#EBEBE8]/50'
                    }`}
                  >
                    纸隔板/卡板耗用
                  </button>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted">
                    多行规格参数批量输入区
                  </label>
                  <span className="text-[9px] text-emerald-600 font-bold">支持逗号、空格或制表符隔开</span>
                </div>
                <textarea
                  id="package-batch-textarea"
                  rows={8}
                  value={batchText}
                  onChange={(e) => setBatchText(e.target.value)}
                  placeholder={
                    subType === 'outer_box'
                      ? "40,30,20,12,电脑椅外箱\n58.5,38,12.2,24,储物箱大外箱\n35,25,15,6,小件彩盒"
                      : "150,3000,防撞隔板A\n80,1000,彩盒纸隔板"
                  }
                  className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-xs text-editorial-dark font-mono focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all h-40 leading-relaxed"
                />
                <div className="text-[10px] text-editorial-muted mt-2 space-y-1 bg-[#EBEBE8]/40 p-2.5 border border-editorial-dark/5 leading-relaxed font-serif">
                  {subType === 'outer_box' ? (
                    <p>* 格式：<strong>实物长(CM),实物宽(CM),实物高(CM),装箱数量(PCS),生产备注(选填)</strong></p>
                  ) : (
                    <p>* 格式：<strong>总隔板数(张),订单总量(PCS),生产备注(选填)</strong></p>
                  )}
                </div>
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
                      包装核算解析实时监视窗
                    </span>
                    <span className="text-[9px] font-mono text-emerald-400 bg-emerald-950/40 border border-emerald-800/40 px-2 py-0.5 rounded-none uppercase">
                      BATCH_ANALYZER
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
                    {batchItems.length === 0 ? (
                      <p className="text-[11px] text-editorial-bg/40 font-serif italic py-8 text-center">
                        请在左侧多行文本框中输入包装物理参数，系统将自动逐行解析呈现预览结果。
                      </p>
                    ) : (
                      batchItems.map((item) => (
                        <div 
                          key={item.lineNo}
                          className={`p-2.5 rounded-none text-xs font-mono border flex items-center justify-between gap-4 transition-all ${
                            item.isValid 
                              ? 'bg-black/20 border-white/10 text-white' 
                              : 'bg-red-950/20 border-red-900/30 text-red-300'
                          }`}
                        >
                          <div className="flex items-center gap-2 max-w-[65%] truncate">
                            <span className={`w-4 h-4 text-[9px] flex items-center justify-center font-bold font-sans rounded-none ${
                              item.isValid ? 'bg-white/10 text-white' : 'bg-red-900/50 text-red-200'
                            }`}>
                              {item.lineNo}
                            </span>
                            <div className="truncate">
                              <p className="text-[10px] text-editorial-bg/50 truncate">源数据: "{item.raw}"</p>
                              {item.isValid ? (
                                <p className="font-semibold text-emerald-400 mt-0.5 truncate">
                                  {item.inputDescription} {item.note ? `[${item.note}]` : ''}
                                </p>
                              ) : (
                                <p className="text-red-400 font-sans mt-0.5 font-medium truncate">错误: {item.error}</p>
                              )}
                            </div>
                          </div>

                          {item.isValid && (
                            <div className="text-right">
                              <p className="text-[10px] text-editorial-bg/40">分摊用量</p>
                              <p className="font-bold text-sm text-white">{item.result}</p>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="border-t border-white/10 pt-3 mt-4 text-[10px] text-editorial-bg/40 font-serif leading-relaxed">
                  * 批量外箱模式支持 1.5CM 外观安全冗余值四舍五入自动计算，并将用量摊派比例进行合并归档。
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
