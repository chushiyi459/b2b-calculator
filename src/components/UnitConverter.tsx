import React, { useState } from 'react';
import { RefreshCw, ArrowRightLeft, Sparkles, Plus } from 'lucide-react';
import { CONVERSIONS } from '../constants';

interface UnitConverterProps {
  onApplyValue: (meters: string) => void;
  activeModule: string;
}

export const UnitConverter: React.FC<UnitConverterProps> = ({ onApplyValue, activeModule }) => {
  const [val, setVal] = useState<string>('10');
  const [unit, setUnit] = useState<'Y' | 'INCH' | 'FEET'>('Y');

  // Compute values
  const numericVal = parseFloat(val) || 0;
  let cm = 0;
  if (unit === 'Y') {
    cm = numericVal * CONVERSIONS.Y_TO_CM;
  } else if (unit === 'INCH') {
    cm = numericVal * CONVERSIONS.INCH_TO_CM;
  } else if (unit === 'FEET') {
    cm = numericVal * CONVERSIONS.FEET_TO_CM;
  }
  const meters = (cm / 100).toFixed(4);

  const getUnitName = () => {
    switch (unit) {
      case 'Y':
        return '码 (Yard)';
      case 'INCH':
        return '寸 (Inch)';
      case 'FEET':
        return '尺 (Feet)';
    }
  };

  return (
    <div className="bg-editorial-dark text-editorial-bg rounded-none p-5 border border-editorial-dark">
      <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2.5">
        <h3 className="text-xs uppercase tracking-widest font-bold flex items-center gap-2 text-white">
          <ArrowRightLeft className="w-3.5 h-3.5" />
          长度物理换算器
        </h3>
        <span className="text-[9px] font-mono bg-white/10 text-editorial-bg px-2 py-0.5 rounded-none flex items-center gap-1 uppercase tracking-wider">
          <Sparkles className="w-2.5 h-2.5" /> 官方换算常量
        </span>
      </div>

      <p className="text-xs text-editorial-bg/70 mb-4 leading-relaxed font-serif">
        根据数据字典自动折算：1码 = 91.44 cm | 1寸 = 2.54 cm | 1尺 = 30.48 cm。
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Input & Unit select */}
        <div className="space-y-3">
          <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-bg/60">原始数量 & 规格单位</label>
          <div className="flex gap-2">
            <input
              id="converter-input-val"
              type="number"
              value={val}
              onChange={(e) => setVal(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-none px-3 py-2 text-sm text-white focus:outline-none focus:border-white font-mono"
              placeholder="输入数值"
            />
            <select
              id="converter-select-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value as any)}
              className="bg-white/5 border border-white/10 rounded-none px-2 py-2 text-sm text-white focus:outline-none focus:border-white font-serif"
            >
              <option value="Y" className="bg-[#1A1A1A]">码 (Y)</option>
              <option value="INCH" className="bg-[#1A1A1A]">寸 (寸)</option>
              <option value="FEET" className="bg-[#1A1A1A]">尺 (尺)</option>
            </select>
          </div>
        </div>

        {/* Output */}
        <div className="bg-white/5 border border-white/10 rounded-none p-3 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-[10px] text-editorial-bg/50 uppercase tracking-widest font-mono">转换结果</span>
            <RefreshCw className="w-3.5 h-3.5 text-editorial-bg/70" />
          </div>
          <div className="my-1">
            <span className="text-xl font-bold font-mono text-[#EBEBE8]">{meters}</span>
            <span className="text-xs text-editorial-bg/60 ml-1">米 (M)</span>
          </div>
          <div className="text-[10px] text-editorial-bg/50 font-mono">
            {val} {getUnitName()} = {cm.toFixed(2)} CM
          </div>
        </div>
      </div>

      {activeModule === 'wire' && (
        <button
          onClick={() => onApplyValue(meters)}
          className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 bg-white text-editorial-dark hover:bg-white/90 rounded-none text-xs font-bold transition-all cursor-pointer uppercase tracking-wider"
        >
          <Plus className="w-3.5 h-3.5" /> 自动填入线材【车缝米数】
        </button>
      )}
    </div>
  );
};
