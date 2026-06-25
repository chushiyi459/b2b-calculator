import React, { useState, useEffect, useMemo } from 'react';
import { Search, Cpu, ArrowRight, CheckCircle2, AlertTriangle, Sparkles } from 'lucide-react';
import { WIRE_DICTIONARY } from '../constants';

type Module = 'wire' | 'bag' | 'fabric' | 'pipe' | 'accessory' | 'package' | 'none';

interface SmartRouterProps {
  onRouteActive: (module: Module, parsedData?: any) => void;
  onSetUnopenedMaterial: (materialName: string | null) => void;
  activeModule: Module;
  unopenedMaterial: string | null;
}

interface ParsePreview {
  module: Module;
  parsedData: any;
  keywords: string[];
  logs: string[];
  /** 供用户确认的可读字段（关键改动：解析结果先展示，再由用户确认填入） */
  fields: { label: string; value: string }[];
  rawText: string;
}

/**
 * 纯解析函数：输入文本 → 解析预览。
 * 不产生任何副作用，便于测试与「先确认后填入」的流程控制。
 */
function parseInput(rawText: string): ParsePreview {
  const text = rawText.toLowerCase();
  const logs: string[] = ['正在解析输入文本...', '开始进行关键词智能提取...'];
  const keywords: string[] = [];
  const fields: { label: string; value: string }[] = [];

  // 1. 线材 / SP
  if (text.includes('线') || text.includes('sp')) {
    if (text.includes('线')) keywords.push('线');
    if (text.includes('sp')) keywords.push('SP');
    logs.push('发现线材特征词: ' + keywords.join(', '));

    let meters = '';
    const meterMatch = text.match(/(\d+(\.\d+)?)\s*(米|m|公分|cm|码|y|寸|尺)?/);
    if (meterMatch) {
      meters = meterMatch[1];
      logs.push(`提取出可能数值: ${meters} (${meterMatch[3] || 'M'})`);
    }

    let matchedModelId = '';
    let matchedName = '';
    for (const wire of WIRE_DICTIONARY) {
      if (text.includes(wire.name.toLowerCase().replace('#', '')) || text.includes(wire.name.toLowerCase())) {
        matchedModelId = wire.id;
        matchedName = wire.name;
        logs.push(`识别出对应线材规格: ${wire.name}`);
        break;
      }
    }

    fields.push({ label: '目标模块', value: '线材 (M1)' });
    fields.push({ label: '线材规格', value: matchedName || '未识别 — 需在计算器手动选择' });
    fields.push({ label: '车缝米数', value: meters ? `${meters} M` : '未提取到' });
    return { module: 'wire', parsedData: { meters, modelId: matchedModelId, rawText }, keywords, logs, fields, rawText };
  }

  // 2. PE 胶袋
  if (text.includes('胶袋') || text.includes('pe') || text.includes('袋')) {
    if (text.includes('胶袋')) keywords.push('胶袋');
    if (text.includes('pe')) keywords.push('PE');
    if (text.includes('袋') && !text.includes('胶袋')) keywords.push('袋');
    logs.push('发现PE胶袋特征词: ' + keywords.join(', '));

    let parsedDims: any = {};
    const dimMatch = text.match(/(\d+(\.\d+)?)\s*[x*×-]\s*(\d+(\.\d+)?)\s*[x*×-]\s*(\d+(\.\d+)?)/);
    if (dimMatch) {
      parsedDims = { width: dimMatch[1], length: dimMatch[3], thickness: dimMatch[5] };
      logs.push(`检测到规格: 宽 ${dimMatch[1]}cm × 长 ${dimMatch[3]}cm × 厚 ${dimMatch[5]}mm`);
    } else {
      const numbers = text.match(/\d+(\.\d+)?/g);
      if (numbers && numbers.length >= 2) {
        parsedDims = { width: numbers[0], length: numbers[1], thickness: numbers[2] || '' };
        logs.push(`提取出疑似尺寸组合: ${numbers.join(' / ')}`);
      }
    }

    fields.push({ label: '目标模块', value: 'PE胶袋 (M2)' });
    fields.push({ label: '开口宽', value: parsedDims.width ? `${parsedDims.width} CM` : '未提取' });
    fields.push({ label: '袋长', value: parsedDims.length ? `${parsedDims.length} CM` : '未提取' });
    fields.push({ label: '厚度', value: parsedDims.thickness ? `${parsedDims.thickness} MM` : '未提取' });
    return { module: 'bag', parsedData: { ...parsedDims, rawText }, keywords, logs, fields, rawText };
  }

  // 3. 布料 / PVC
  if (text.includes('布') || text.includes('pvc') || text.includes('网') || text.includes('帆')) {
    if (text.includes('布')) keywords.push('布料');
    if (text.includes('pvc')) keywords.push('PVC');
    if (text.includes('网')) keywords.push('网布');
    if (text.includes('帆')) keywords.push('帆布');
    logs.push('发现布料材质特征词: ' + keywords.join(', '));

    const isPvc = text.includes('pvc') || text.includes('夹网');
    const materialType = isPvc ? 'pvc' : 'regular';
    logs.push(`识别材质: ${isPvc ? 'PVC夹网布 (分支B)' : '常规布料 (分支A)'}`);

    let pieceLength = '';
    let pieceWidth = '';
    const dimMatch = text.match(/(\d+(\.\d+)?)\s*[x*×-]\s*(\d+(\.\d+)?)/);
    if (dimMatch) {
      pieceLength = dimMatch[1];
      pieceWidth = dimMatch[3];
      logs.push(`提取裁片长宽: ${pieceLength}x${pieceWidth} CM`);
    } else {
      const numbers = text.match(/\d+(\.\d+)?/g);
      if (numbers && numbers.length >= 2) {
        pieceLength = numbers[0];
        pieceWidth = numbers[1];
      }
    }

    let widthInches = '60';
    const inchMatch = text.match(/(\d+)\s*(寸|inch|吋)/);
    if (inchMatch) {
      widthInches = inchMatch[1];
      logs.push(`提取出幅宽寸数: ${widthInches} 寸`);
    }

    fields.push({ label: '目标模块', value: '布料 (M3)' });
    fields.push({ label: '材质分支', value: isPvc ? 'PVC夹网布' : '常规布料' });
    fields.push({ label: '幅宽', value: `${widthInches} 寸` });
    fields.push({ label: '裁片长×宽', value: pieceLength ? `${pieceLength} × ${pieceWidth || '?'} CM` : '未提取' });
    return { module: 'fabric', parsedData: { materialType, widthInches, pieceLength, pieceWidth, rawText }, keywords, logs, fields, rawText };
  }

  // 4. 铁管
  if (text.includes('铁管') || text.includes('钢管') || text.includes('管') || text.includes('切') || text.includes('激光') || text.includes('砂轮')) {
    if (text.includes('管')) keywords.push('管材');
    if (text.includes('切')) keywords.push('切割');
    if (text.includes('激光')) keywords.push('激光');
    logs.push('发现铁管/管件特征词: ' + keywords.join(', '));

    const isLaser = text.includes('激光') || (!text.includes('普通') && !text.includes('砂轮'));
    logs.push(`切割方式判定: ${isLaser ? '激光切割 (刀损 2MM)' : '砂轮/普通切割 (刀损 3MM)'}`);

    let needLength = '';
    const lenMatch = text.match(/(\d+)\s*(mm|毫米)?/);
    if (lenMatch) {
      needLength = lenMatch[1];
      logs.push(`提取单管需求长度: ${needLength} MM`);
    }

    fields.push({ label: '目标模块', value: '铁管 (M4)' });
    fields.push({ label: '切割方式', value: isLaser ? '激光切割' : '砂轮/普通切割' });
    fields.push({ label: '单管长度', value: needLength ? `${needLength} MM` : '未提取' });
    return { module: 'pipe', parsedData: { needLength, isLaser, rawText }, keywords, logs, fields, rawText };
  }

  // 5. 辅料
  if (text.includes('魔术贴') || text.includes('织带') || text.includes('橡筋') || text.includes('珍珠棉') || text.includes('网片')) {
    let category: 'velcro_webbing' | 'elastic_cord' | 'mesh_sheet' | 'epe_foam' = 'velcro_webbing';
    let catLabel = '魔术贴/织带';
    if (text.includes('魔术贴') || text.includes('织带')) {
      category = 'velcro_webbing';
      if (text.includes('魔术贴')) keywords.push('魔术贴');
      if (text.includes('织带')) keywords.push('织带');
    } else if (text.includes('橡筋')) {
      category = 'elastic_cord'; catLabel = '橡筋绳'; keywords.push('橡筋绳');
    } else if (text.includes('网片')) {
      category = 'mesh_sheet'; catLabel = '无结网片'; keywords.push('无结网片');
    } else if (text.includes('珍珠棉')) {
      category = 'epe_foam'; catLabel = '珍珠棉'; keywords.push('珍珠棉');
    }
    logs.push('发现辅料材质特征词: ' + keywords.join(', '));

    const parsedData: any = { category };
    const numbers = text.match(/\d+(\.\d+)?/g);
    let valueSummary = '未提取';
    if (numbers && numbers.length > 0) {
      if (category === 'velcro_webbing') {
        parsedData.lengthCm = numbers[0];
        valueSummary = `成品长 ${numbers[0]} CM`;
      } else if (category === 'elastic_cord') {
        parsedData.lengthCm = numbers[0];
        if (numbers[1]) parsedData.weightPerYard = numbers[1];
        valueSummary = `长 ${numbers[0]} CM${numbers[1] ? ` / 每码 ${numbers[1]} G` : ''}`;
      } else if (category === 'mesh_sheet') {
        parsedData.singleWeightG = numbers[0];
        if (numbers[1]) parsedData.quantityPcs = numbers[1];
        valueSummary = `单件 ${numbers[0]} G${numbers[1] ? ` / ${numbers[1]} PCS` : ''}`;
      } else if (category === 'epe_foam') {
        parsedData.pieceLengthCm = numbers[0];
        if (numbers[1]) parsedData.pieceWidthCm = numbers[1];
        if (numbers[2]) parsedData.widthInches = numbers[2];
        valueSummary = `裁片 ${numbers[0]}×${numbers[1] || '?'} CM / 幅宽 ${numbers[2] || '?'} 寸`;
      }
    }

    fields.push({ label: '目标模块', value: '辅料 (M5)' });
    fields.push({ label: '辅料类别', value: catLabel });
    fields.push({ label: '提取参数', value: valueSummary });
    return { module: 'accessory', parsedData: { ...parsedData, rawText }, keywords, logs, fields, rawText };
  }

  // 6. 包装与外箱
  if (text.includes('包装') || text.includes('箱') || text.includes('隔板')) {
    let subType: 'outer_box' | 'divider' = 'outer_box';
    if (text.includes('隔板')) {
      subType = 'divider';
      keywords.push('隔板');
    } else {
      if (text.includes('包装')) keywords.push('包装');
      if (text.includes('箱')) keywords.push('外箱');
    }
    logs.push('发现包装/外箱特征词: ' + keywords.join(', '));

    const parsedData: any = { subType };
    const numbers = text.match(/\d+(\.\d+)?/g);
    let valueSummary = '未提取';
    if (numbers && numbers.length > 0) {
      if (subType === 'outer_box') {
        const dim3D = text.match(/(\d+(\.\d+)?)\s*[x*×-]\s*(\d+(\.\d+)?)\s*[x*×-]\s*(\d+(\.\d+)?)/);
        if (dim3D) {
          parsedData.itemLength = dim3D[1];
          parsedData.itemWidth = dim3D[3];
          parsedData.itemHeight = dim3D[5];
          const otherNumbers = text.replace(dim3D[0], '').match(/\d+/g);
          if (otherNumbers) parsedData.packQty = otherNumbers[0];
          valueSummary = `实物 ${dim3D[1]}×${dim3D[3]}×${dim3D[5]} CM / 装箱 ${parsedData.packQty || '未指定'}`;
        } else {
          parsedData.itemLength = numbers[0];
          if (numbers[1]) parsedData.itemWidth = numbers[1];
          if (numbers[2]) parsedData.itemHeight = numbers[2];
          if (numbers[3]) parsedData.packQty = numbers[3];
          valueSummary = `L ${numbers[0]} / W ${numbers[1] || '?'} / H ${numbers[2] || '?'} / 装箱 ${numbers[3] || '?'}`;
        }
      } else {
        parsedData.dividerCount = numbers[0];
        if (numbers[1]) parsedData.orderQty = numbers[1];
        valueSummary = `隔板 ${numbers[0]} 张${numbers[1] ? ` / 订单 ${numbers[1]} PCS` : ''}`;
      }
    }

    fields.push({ label: '目标模块', value: '包装 (M6)' });
    fields.push({ label: '子类型', value: subType === 'divider' ? '隔板' : '外箱' });
    fields.push({ label: '提取参数', value: valueSummary });
    return { module: 'package', parsedData: { ...parsedData, rawText }, keywords, logs, fields, rawText };
  }

  // 7. 未匹配
  logs.push('关键词比对结束，未能匹配任何已知工规计算模块');
  logs.push('异常分发: 触发边缘物料拦截保护');
  fields.push({ label: '解析结果', value: '未匹配到已知模块' });
  return { module: 'none', parsedData: null, keywords: [], logs, fields, rawText };
}

export const SmartRouter: React.FC<SmartRouterProps> = ({
  onRouteActive,
  onSetUnopenedMaterial,
  activeModule,
  unopenedMaterial,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  // 解析是纯计算，用 useMemo 缓存；不在此处产生任何副作用
  const preview = useMemo<ParsePreview | null>(
    () => (inputValue.trim() ? parseInput(inputValue) : null),
    [inputValue],
  );

  // 输入变化时重置「已确认」状态；输入清空时复位整个应用
  useEffect(() => {
    setConfirmed(false);
    if (!inputValue.trim()) {
      onRouteActive('none');
      onSetUnopenedMaterial(null);
    }
  }, [inputValue, onRouteActive, onSetUnopenedMaterial]);

  const handleConfirm = () => {
    if (!preview) return;
    if (preview.module === 'none') {
      onRouteActive('none');
      onSetUnopenedMaterial(preview.rawText);
    } else {
      onRouteActive(preview.module, preview.parsedData);
      onSetUnopenedMaterial(null);
    }
    setConfirmed(true);
  };

  const handleExampleClick = (text: string) => {
    setInputValue(text);
  };

  return (
    <div className="bg-white/40 border border-editorial-dark/15 rounded-none p-6 mb-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 bg-editorial-dark text-editorial-bg rounded-none">
          <Cpu id="router-cpu-icon" className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-serif font-medium text-editorial-dark flex items-center gap-2">
            智能路由中枢
            <span className="text-[10px] font-sans font-semibold text-editorial-bg bg-editorial-dark px-2 py-0.5 tracking-wider uppercase flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Step 1: 识别物料类型
            </span>
          </h2>
          <p className="text-xs text-editorial-muted">输入物料描述 → 预览解析结果 → 确认后再填入计算器（避免误判直接进算）</p>
        </div>
      </div>

      {/* Input bar */}
      <div className="relative mb-4">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="h-4 w-4 text-editorial-muted" />
        </div>
        <input
          id="router-search-input"
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="请输入或粘贴物料描述（如：30#尼龙线 150米 或 PE胶袋 20x35x0.04 或 42x28x34 纸箱）..."
          className="block w-full pl-9 pr-12 py-3 bg-white/60 border border-editorial-dark/20 rounded-none text-editorial-dark placeholder-editorial-dark/30 focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark text-sm transition-all"
        />
        {inputValue && (
          <button
            onClick={() => setInputValue('')}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs text-editorial-muted hover:text-editorial-dark"
          >
            清空
          </button>
        )}
      </div>

      {/* Quick examples */}
      <div className="mb-4">
        <span className="text-[10px] uppercase font-bold tracking-widest text-editorial-muted mr-2">快速测试范例:</span>
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {[
            ['120米 20#尼龙线', '🧵 20#尼龙线 120米'],
            ['203#SP线 500M', '🧵 203#SP线 500米'],
            ['常规牛津布 60寸宽幅 45x30厘米裁片', '🧥 牛津布 45x30 CM (常规布)'],
            ['PVC夹网布 120x80CM 裁片', '⛺ PVC夹网布 120x80 CM'],
            ['钢材铁管 550MM 成品 激光分切', '🚰 铁管 550 MM (激光切)'],
            ['PE胶袋 开口25x40x0.05', '🛍️ PE胶袋 25x40x0.05'],
            ['魔术贴成品长度 30 厘米 剪配', '🎗️ 魔术贴 30 CM'],
            ['珍珠棉 60x35CM 40寸幅宽 裁片', '🧊 珍珠棉 60x35 CM'],
            ['外箱包装 实物尺寸 42x28x34 12个装一箱', '📦 纸箱尺寸 42x28x34 (12入)'],
          ].map(([val, label]) => (
            <button
              key={label}
              onClick={() => handleExampleClick(val)}
              className="text-xs bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark px-2.5 py-1 rounded-none transition-colors border border-editorial-dark/20 cursor-pointer"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Parse preview + confirmation */}
      {preview && (
        <div className="mt-3 bg-[#EBEBE8]/40 rounded-none border border-editorial-dark/15 p-3">
          <div className="flex items-center justify-between border-b border-editorial-dark/15 pb-2 mb-2">
            <span className="text-xs font-semibold text-editorial-dark flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-editorial-dark animate-pulse"></span>
              路由解析预览（待确认）
            </span>
            <span className="text-[10px] font-mono text-editorial-muted bg-white/40 px-1.5 py-0.5 rounded-none">
              ROUTER_v2.0
            </span>
          </div>

          {/* Extracted fields for user review */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
            {preview.fields.map((f, i) => (
              <div key={i} className="bg-white/60 border border-editorial-dark/10 p-2">
                <div className="text-[9px] uppercase tracking-wider text-editorial-muted font-bold">{f.label}</div>
                <div className="text-xs font-semibold text-editorial-dark mt-0.5 break-words">{f.value}</div>
              </div>
            ))}
          </div>

          {/* Routing log */}
          <details className="mb-3">
            <summary className="text-[10px] uppercase font-bold tracking-widest text-editorial-muted cursor-pointer select-none">
              解析日志 ({preview.logs.length})
            </summary>
            <div className="space-y-1 text-xs font-mono text-editorial-muted mt-2">
              {preview.logs.map((log, index) => (
                <div key={index} className="flex items-start gap-1.5">
                  <span className="text-editorial-dark/30">›</span>
                  <span>{log}</span>
                </div>
              ))}
            </div>
          </details>

          {/* Confirm action */}
          <div className="pt-2.5 border-t border-editorial-dark/15 flex items-center justify-between gap-3 flex-wrap">
            {preview.module === 'none' ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 bg-amber-50 px-2.5 py-1 rounded-none border border-amber-200">
                <AlertTriangle className="w-3.5 h-3.5" /> 该材质不在常规数据库，确认后将提示手动选择
              </span>
            ) : (
              <span className="text-[11px] text-editorial-muted">
                请核对上方提取字段，确认无误后填入计算器；若有误请直接修改输入文本。
              </span>
            )}

            <button
              onClick={handleConfirm}
              disabled={confirmed}
              className={`inline-flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase px-3 py-2 rounded-none border transition-all cursor-pointer ${
                confirmed
                  ? 'bg-white/40 text-editorial-muted border-editorial-dark/15 cursor-default'
                  : 'bg-editorial-dark text-editorial-bg border-editorial-dark hover:opacity-90'
              }`}
            >
              {confirmed ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" /> 已填入
                </>
              ) : (
                <>
                  确认并填入计算器 <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>

          {/* Applied status (after confirm) */}
          {confirmed && (activeModule !== 'none' || unopenedMaterial) && (
            <div className="mt-2.5 pt-2.5 border-t border-editorial-dark/15">
              <span className="text-[10px] uppercase font-bold tracking-widest text-editorial-muted mr-2">分发状态:</span>
              {activeModule === 'wire' && <span className="text-xs text-editorial-dark">✓ 已分发至【模块1：线材】</span>}
              {activeModule === 'bag' && <span className="text-xs text-editorial-dark">✓ 已分发至【模块2：PE胶袋】</span>}
              {activeModule === 'fabric' && <span className="text-xs text-editorial-dark">✓ 已分发至【模块3：布料】</span>}
              {activeModule === 'pipe' && <span className="text-xs text-editorial-dark">✓ 已分发至【模块4：铁管】</span>}
              {activeModule === 'accessory' && <span className="text-xs text-editorial-dark">✓ 已分发至【模块5：辅料】</span>}
              {activeModule === 'package' && <span className="text-xs text-editorial-dark">✓ 已分发至【模块6：包装】</span>}
              {unopenedMaterial && <span className="text-xs text-amber-800">⚠ 未匹配，请在下方手动选择模板</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
