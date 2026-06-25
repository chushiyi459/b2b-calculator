import React, { useState } from 'react';
import { Cpu, ShieldCheck, Scale, ClipboardList, Clock, Sparkles, BookOpen, Layers } from 'lucide-react';
import { SmartRouter } from './components/SmartRouter';
import { WireCalculator } from './components/WireCalculator';
import { BagCalculator } from './components/BagCalculator';
import { FabricCalculator } from './components/FabricCalculator';
import { PipeCalculator } from './components/PipeCalculator';
import { AccessoryCalculator } from './components/AccessoryCalculator';
import { PackageCalculator } from './components/PackageCalculator';
import { UnitConverter } from './components/UnitConverter';
import { CalculationHistory } from './components/CalculationHistory';
import ImageOcrTest from './components/ImageOcrTest';
import { WIRE_DICTIONARY } from './constants';
import { CalculationHistoryItem } from './types';
import { usePersistentState } from './hooks/usePersistentState';

export default function App() {
  const [activeTab, setActiveTab] = usePersistentState<'wire' | 'bag' | 'fabric' | 'pipe' | 'accessory' | 'package'>('mat:activeTab', 'wire');
  const [unopenedMaterial, setUnopenedMaterial] = useState<string | null>(null);

  // Parsed variables from Smart Router
  const [parsedWireMeters, setParsedWireMeters] = useState<string>('');
  const [parsedWireModelId, setParsedWireModelId] = useState<string>('');
  const [parsedBagWidth, setParsedBagWidth] = useState<string>('');
  const [parsedBagLength, setParsedBagLength] = useState<string>('');
  const [parsedBagThickness, setParsedBagThickness] = useState<string>('');

  const [parsedFabricData, setParsedFabricData] = useState<{
    materialType?: 'regular' | 'pvc';
    widthInches?: string;
    pieceLength?: string;
    pieceWidth?: string;
  } | undefined>(undefined);

  const [parsedPipeData, setParsedPipeData] = useState<{
    needLength?: string;
    isLaser?: boolean;
  } | undefined>(undefined);

  const [parsedAccessoryData, setParsedAccessoryData] = useState<{
    category?: 'velcro_webbing' | 'elastic_cord' | 'mesh_sheet' | 'epe_foam';
    lengthCm?: string;
    weightPerYard?: string;
    singleWeightG?: string;
    quantityPcs?: string;
    pieceLengthCm?: string;
    pieceWidthCm?: string;
    widthInches?: string;
    rawText?: string;
  } | undefined>(undefined);

  const [parsedPackageData, setParsedPackageData] = useState<{
    subType?: 'outer_box' | 'divider';
    itemLength?: string;
    itemWidth?: string;
    itemHeight?: string;
    packQty?: string;
    dividerCount?: string;
    orderQty?: string;
    rawText?: string;
  } | undefined>(undefined);

  // History list (persisted across reloads)
  const [history, setHistory] = usePersistentState<CalculationHistoryItem[]>('mat:history', []);

  const handleRouteActive = (
    module: 'wire' | 'bag' | 'fabric' | 'pipe' | 'accessory' | 'package' | 'none',
    parsedData?: any
  ) => {
    if (module === 'wire') {
      setActiveTab('wire');
      if (parsedData) {
        if (parsedData.meters) setParsedWireMeters(parsedData.meters);
        if (parsedData.modelId) setParsedWireModelId(parsedData.modelId);
      }
    } else if (module === 'bag') {
      setActiveTab('bag');
      if (parsedData) {
        if (parsedData.width) setParsedBagWidth(parsedData.width);
        if (parsedData.length) setParsedBagLength(parsedData.length);
        if (parsedData.thickness) setParsedBagThickness(parsedData.thickness);
      }
    } else if (module === 'fabric') {
      setActiveTab('fabric');
      if (parsedData) {
        setParsedFabricData({
          materialType: parsedData.materialType,
          widthInches: parsedData.widthInches,
          pieceLength: parsedData.pieceLength,
          pieceWidth: parsedData.pieceWidth,
        });
      }
    } else if (module === 'pipe') {
      setActiveTab('pipe');
      if (parsedData) {
        setParsedPipeData({
          needLength: parsedData.needLength,
          isLaser: parsedData.isLaser,
        });
      }
    } else if (module === 'accessory') {
      setActiveTab('accessory');
      if (parsedData) {
        setParsedAccessoryData(parsedData);
      }
    } else if (module === 'package') {
      setActiveTab('package');
      if (parsedData) {
        setParsedPackageData(parsedData);
      }
    }
  };

  const handleSaveHistory = (newItem: Omit<CalculationHistoryItem, 'id' | 'timestamp'>) => {
    const itemWithMeta: CalculationHistoryItem = {
      ...newItem,
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toLocaleString(),
    };
    setHistory((prev) => [itemWithMeta, ...prev]);
  };

  const handleClearHistory = () => {
    setHistory([]);
  };

  const handleDeleteHistoryItem = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleApplyConversionValue = (metersValue: string) => {
    setParsedWireMeters(metersValue);
  };

  return (
    <div className="min-h-screen bg-editorial-bg text-editorial-dark antialiased font-sans flex flex-col justify-between">
      {/* Upper Navigation / Decorative Banner */}
      <div className="border-b border-editorial-dark/15 py-3 text-editorial-dark/60 text-[10px] uppercase tracking-[0.2em] px-4 bg-white/20">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-editorial-dark animate-pulse"></span>
            <span className="font-bold font-mono">智能物料引擎 v1.0.0 正式上线</span>
          </div>
          <div className="flex items-center gap-4 font-mono">
            <span>标准版本: v2026.06</span>
            <span>物理算法支持: 制造业工规级四舍五入</span>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <main className="max-w-7xl w-full mx-auto p-4 md:p-6 lg:p-8 flex-1 space-y-6">
        {/* Header Hero Area */}
        <div className="bg-white/40 border border-editorial-dark/15 p-6 md:p-8 text-editorial-dark relative overflow-hidden">
          <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
            <Cpu className="w-48 h-48" />
          </div>

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-editorial-dark text-editorial-bg text-[10px] font-bold tracking-widest font-mono uppercase">
                <ShieldCheck className="w-3.5 h-3.5" />
                制造业物料用量智能计算专家 (Enterprise AI Engine)
              </div>
              <h1 className="text-3xl md:text-5xl font-normal tracking-tight text-editorial-dark font-serif leading-none">
                物料用量智能计算平台
              </h1>
              <p className="text-editorial-muted text-sm max-w-2xl leading-relaxed font-serif">
                按照工厂制造级精密公式，实时运算缝纫线材总用量及PE防尘袋克重。配合多维度智能路由与常量换算工具，提升核算效率，规避物料损耗风险。
              </p>
            </div>

            {/* Quick overview metric pills */}
            <div className="flex gap-2">
              <div className="bg-white/60 border border-editorial-dark/15 p-3 text-center min-w-[100px] rounded-none">
                <div className="text-[9px] uppercase tracking-wider text-editorial-muted font-bold">公式字典</div>
                <div className="text-lg font-bold font-serif text-editorial-dark">9 组</div>
              </div>
              <div className="bg-white/60 border border-editorial-dark/15 p-3 text-center min-w-[100px] rounded-none">
                <div className="text-[9px] uppercase tracking-wider text-editorial-muted font-bold">核算精度</div>
                <div className="text-lg font-bold font-serif text-editorial-dark">10⁻⁴</div>
              </div>
            </div>
          </div>
        </div>

        {/* Step 1: Intelligent Router Module */}
        <SmartRouter
          onRouteActive={handleRouteActive}
          onSetUnopenedMaterial={setUnopenedMaterial}
          activeModule={activeTab}
          unopenedMaterial={unopenedMaterial}
        />

        {/* Dynamic Warning Alert for unopened materials (Step 1 router constraint) */}
        {unopenedMaterial && (
          <div className="bg-amber-50/60 border border-amber-200 text-amber-950 rounded-none p-4 flex gap-3 items-center">
            <div className="p-2 bg-amber-100 rounded-none text-amber-900 font-bold text-lg">⚠️</div>
            <div className="font-serif">
              <h4 className="text-sm font-bold">未匹配已知常规计算模块</h4>
              <p className="text-xs text-amber-800 leading-relaxed mt-0.5">
                “{unopenedMaterial}”不在企业标准工规核心数据库中（支持线材、胶袋、布料、铁管、魔术贴、织带、橡筋绳、网片、珍珠棉、外箱及隔板）。建议您手动选择计算模板，或在上方智能路由中输入包含核心词的描述。
              </p>
            </div>
          </div>
        )}

        {/* Two-Column Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Module Calculators */}
          <div className="lg:col-span-8 space-y-6">
            {/* Tabs Selector for direct module select */}
            <div className="bg-white/40 border border-editorial-dark/15 p-1.5 flex flex-wrap sm:flex-nowrap gap-1 rounded-none">
              <button
                onClick={() => {
                  setActiveTab('wire');
                  setUnopenedMaterial(null);
                }}
                className={`flex-1 py-3 px-1 rounded-none text-[11px] sm:text-xs font-bold tracking-wider uppercase transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'wire' && !unopenedMaterial
                    ? 'bg-editorial-dark text-editorial-bg shadow-none'
                    : 'text-editorial-dark hover:text-editorial-dark hover:bg-white/40'
                }`}
              >
                <span>🧵</span> 线材 (M1)
              </button>
              <button
                onClick={() => {
                  setActiveTab('bag');
                  setUnopenedMaterial(null);
                }}
                className={`flex-1 py-3 px-1 rounded-none text-[11px] sm:text-xs font-bold tracking-wider uppercase transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'bag' && !unopenedMaterial
                    ? 'bg-editorial-dark text-editorial-bg shadow-none'
                    : 'text-editorial-dark hover:text-editorial-dark hover:bg-white/40'
                }`}
              >
                <span>🛍️</span> 胶袋 (M2)
              </button>
              <button
                onClick={() => {
                  setActiveTab('fabric');
                  setUnopenedMaterial(null);
                }}
                className={`flex-1 py-3 px-1 rounded-none text-[11px] sm:text-xs font-bold tracking-wider uppercase transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'fabric' && !unopenedMaterial
                    ? 'bg-editorial-dark text-editorial-bg shadow-none'
                    : 'text-editorial-dark hover:text-editorial-dark hover:bg-white/40'
                }`}
              >
                <span>🧥</span> 布料 (M3)
              </button>
              <button
                onClick={() => {
                  setActiveTab('pipe');
                  setUnopenedMaterial(null);
                }}
                className={`flex-1 py-3 px-1 rounded-none text-[11px] sm:text-xs font-bold tracking-wider uppercase transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'pipe' && !unopenedMaterial
                    ? 'bg-editorial-dark text-editorial-bg shadow-none'
                    : 'text-editorial-dark hover:text-editorial-dark hover:bg-white/40'
                }`}
              >
                <span>🚰</span> 铁管 (M4)
              </button>
              <button
                onClick={() => {
                  setActiveTab('accessory');
                  setUnopenedMaterial(null);
                }}
                className={`flex-1 py-3 px-1 rounded-none text-[11px] sm:text-xs font-bold tracking-wider uppercase transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'accessory' && !unopenedMaterial
                    ? 'bg-editorial-dark text-editorial-bg shadow-none'
                    : 'text-editorial-dark hover:text-editorial-dark hover:bg-white/40'
                }`}
              >
                <span>🎗️</span> 辅料 (M5)
              </button>
              <button
                onClick={() => {
                  setActiveTab('package');
                  setUnopenedMaterial(null);
                }}
                className={`flex-1 py-3 px-1 rounded-none text-[11px] sm:text-xs font-bold tracking-wider uppercase transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'package' && !unopenedMaterial
                    ? 'bg-editorial-dark text-editorial-bg shadow-none'
                    : 'text-editorial-dark hover:text-editorial-dark hover:bg-white/40'
                }`}
              >
                <span>📦</span> 包装 (M6)
              </button>
            </div>

            {/* Active Calculator Component with synced inputs */}
            {activeTab === 'wire' && !unopenedMaterial && (
              <WireCalculator
                initialMeters={parsedWireMeters}
                initialModelId={parsedWireModelId}
                onSaveHistory={handleSaveHistory}
              />
            )}

            {activeTab === 'bag' && !unopenedMaterial && (
              <BagCalculator
                initialWidth={parsedBagWidth}
                initialLength={parsedBagLength}
                initialThickness={parsedBagThickness}
                onSaveHistory={handleSaveHistory}
              />
            )}

            {activeTab === 'fabric' && !unopenedMaterial && (
              <FabricCalculator
                initialData={parsedFabricData}
                onSaveHistory={handleSaveHistory}
              />
            )}

            {activeTab === 'pipe' && !unopenedMaterial && (
              <PipeCalculator
                initialData={parsedPipeData}
                onSaveHistory={handleSaveHistory}
              />
            )}

            {activeTab === 'accessory' && !unopenedMaterial && (
              <AccessoryCalculator
                initialData={parsedAccessoryData}
                onSaveHistory={handleSaveHistory}
              />
            )}

            {activeTab === 'package' && !unopenedMaterial && (
              <PackageCalculator
                initialData={parsedPackageData}
                onSaveHistory={handleSaveHistory}
              />
            )}
          </div>

          {/* Right Column: Helpers & Session list */}
          <div className="lg:col-span-4 space-y-6">
            {/* Conversion Helper */}
            <UnitConverter onApplyValue={handleApplyConversionValue} activeModule={activeTab} />

            {/* AI Image OCR Module */}
            <ImageOcrTest />

            {/* History Logs */}
            <CalculationHistory
              history={history}
              onClearHistory={handleClearHistory}
              onDeleteItem={handleDeleteHistoryItem}
            />
          </div>
        </div>

        {/* Global standards dictionary display - perfect design craftsmanship */}
        <div className="bg-white/40 border border-editorial-dark/15 p-6 rounded-none">
          <div className="flex items-center gap-2 mb-4 text-editorial-dark border-b border-editorial-dark/10 pb-3">
            <BookOpen className="w-4 h-4 text-editorial-dark/70" />
            <h3 className="text-xs uppercase tracking-widest font-bold">企业工规线材常数速查库 (数据字典)</h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {WIRE_DICTIONARY.map((wire) => (
              <div key={wire.id} className="bg-white/50 border border-editorial-dark/10 rounded-none p-3 text-center font-mono">
                <span className="text-[9px] text-editorial-muted block font-semibold uppercase tracking-wider">
                  标准长度 (L)
                </span>
                <span className="text-xs font-bold text-editorial-dark block my-1 font-sans">{wire.name}</span>
                <span className="text-xs font-semibold text-editorial-dark">{wire.length.toFixed(2)} M</span>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Footer copyright */}
      <footer className="bg-editorial-dark text-[#EBEBE8]/60 border-t border-editorial-dark/30 text-xs py-8 mt-12 text-center font-serif leading-relaxed">
        <p className="max-w-2xl mx-auto px-4">
          © 2026 制造业物料核算智能中枢 (Enterprises Materials Calculation Engine). 版权所有.<br />
          <span className="font-sans text-[10px] uppercase tracking-wider opacity-85 block mt-1">
            线耗损比率 1.75 | 聚乙烯(PE)原料体积系数标定常数 0.184. 严格契合工业四舍五入规范设计。
          </span>
        </p>
      </footer>
    </div>
  );
}
