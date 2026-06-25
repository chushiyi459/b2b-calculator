import React, { useState } from 'react';
import { Copy, Trash2, Calendar, ClipboardCheck, ClipboardList, Check, Download, Search, X, Info, Printer, FileText } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
import { CalculationHistoryItem } from '../types';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

interface CalculationHistoryProps {
  history: CalculationHistoryItem[];
  onClearHistory: () => void;
  onDeleteItem: (id: string) => void;
}

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-editorial-dark text-editorial-bg p-2.5 border border-editorial-bg/25 text-[10px] font-mono rounded-none shadow-lg space-y-1">
        <p className="font-bold border-b border-white/20 pb-1 flex justify-between gap-4">
          <span>时间: {data.time}</span>
          <span className="text-emerald-400"># {data.name}</span>
        </p>
        <p className="text-white/90 font-sans mt-1">规格: <strong className="text-white">{data.material}</strong></p>
        <p className="text-white/90">车缝长度: <strong className="text-white">{data.meters} M</strong></p>
        <p className="text-white/90 border-t border-white/10 pt-1 mt-1 text-[11px]">
          结果: <strong className="text-emerald-400 text-xs font-sans">{data.pcs.toFixed(4)} PCS</strong>
        </p>
      </div>
    );
  }
  return null;
};

export const CalculationHistory: React.FC<CalculationHistoryProps> = ({
  history,
  onClearHistory,
  onDeleteItem,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showExportOptions, setShowExportOptions] = useState<boolean>(false);

  const selectedItem = history.find((item) => item.id === selectedId);

  // Filtered history items based on search query
  const filteredHistory = history.filter((item) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.trim().toLowerCase();
    const typeLabel = 
      item.type === 'wire' ? '线材' : 
      item.type === 'bag' ? 'PE胶袋' : 
      item.type === 'fabric' ? '布料' : 
      item.type === 'pipe' ? '铁管' : 
      item.type === 'accessory' ? '辅料' : 
      '包装与外箱';
    
    return (
      item.materialName.toLowerCase().includes(query) ||
      item.timestamp.toLowerCase().includes(query) ||
      typeLabel.toLowerCase().includes(query) ||
      item.inputDescription.toLowerCase().includes(query) ||
      item.formulaUsed.toLowerCase().includes(query) ||
      item.result.toLowerCase().includes(query)
    );
  });

  // Filter and prepare wire trend data (last 7 items)
  const wireItems = history.filter((item) => item.type === 'wire');
  const latestWireCalculations = [...wireItems].slice(0, 7).reverse();

  const chartData = latestWireCalculations.map((item, index) => {
    const pcsValue = parseFloat(item.result) || 0;
    const matchMeters = item.inputDescription.match(/车缝\s*([\d.]+)\s*M/);
    const metersValue = matchMeters ? parseFloat(matchMeters[1]) : 0;

    return {
      name: `核算 ${index + 1}`,
      time: item.timestamp,
      pcs: pcsValue,
      meters: metersValue,
      material: item.materialName,
    };
  });

  const handleCopySingle = (item: CalculationHistoryItem) => {
    const typeLabel = 
      item.type === 'wire' ? '线材' : 
      item.type === 'bag' ? 'PE胶袋' : 
      item.type === 'fabric' ? '布料' : 
      item.type === 'pipe' ? '铁管' : 
      item.type === 'accessory' ? '辅料' : 
      '包装与外箱';
    
    const text = `物料类型：${typeLabel}\n规格名称：${item.materialName}\n参数规格：${item.inputDescription}\n公式逻辑：${item.formulaUsed}\n计算结果：${item.result}${item.note ? `\n备注说明：${item.note}` : ''}`;

    navigator.clipboard.writeText(text);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCopyAll = () => {
    if (history.length === 0) return;

    const manifest = history
      .map((item, index) => {
        const typeLabel = 
          item.type === 'wire' ? '线材' : 
          item.type === 'bag' ? 'PE胶袋' : 
          item.type === 'fabric' ? '布料' : 
          item.type === 'pipe' ? '铁管' : 
          item.type === 'accessory' ? '辅料' : 
          '包装与外箱';
        return `【物料核算 #${index + 1} - ${typeLabel}】\n规格名称：${item.materialName}\n参数信息：${item.inputDescription}\n计算结果：${item.result}${item.note ? `\n备注说明：${item.note}` : ''}`;
      })
      .join('\n\n------------------\n\n');

    const header = `=== 制造业物料用量核算总清单 ===\n生成时间: ${new Date().toLocaleString()}\n\n${manifest}\n\n=================================`;

    navigator.clipboard.writeText(header);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const getDetailedStepsText = (item: CalculationHistoryItem): string => {
    const details = item.details || {};
    const steps: string[] = [];

    if (item.type === 'wire') {
      const matchMeters = item.inputDescription.match(/车缝\s*([\d.]+)\s*M/);
      const sewingM = matchMeters ? parseFloat(matchMeters[1]) : 0;
      const matchL = String(details['单卷卷长 (L)'] || '').match(/([\d.]+)/);
      const wireL = matchL ? parseFloat(matchL[1]) : 5000;

      steps.push(`1. 双线基本消耗: ${sewingM} M * 2 = ${(sewingM * 2).toFixed(2)} M`);
      steps.push(`2. 工艺损耗: ${(sewingM * 2).toFixed(2)} M * 1.75 = ${(sewingM * 2 * 1.75).toFixed(4)} M/件`);
      steps.push(`3. 单卷可产件数: ${wireL} M / ${(sewingM * 2 * 1.75).toFixed(4)} M = ${item.result}`);
    } else if (item.type === 'bag') {
      const matchW = String(details['开口宽'] || '').match(/([\d.]+)/);
      const w = matchW ? parseFloat(matchW[1]) : 0;
      const matchLen = String(details['长度'] || '').match(/([\d.]+)/);
      const l = matchLen ? parseFloat(matchLen[1]) : 0;
      const matchT = String(details['厚度'] || '').match(/([\d.]+)/);
      const t = matchT ? parseFloat(matchT[1]) : 0;

      steps.push(`1. PE聚乙烯基准密度: 0.00092 G/CM3`);
      steps.push(`2. 双层厚度与热切综合常数: 0.184`);
      steps.push(`3. 单只克重: ${w} CM(宽) * ${l} CM(长) * ${t} MM(厚) * 0.184 = ${item.result}`);
    } else if (item.type === 'fabric') {
      const pLen = Number(details.pieceLength) || 0;
      const pWidth = Number(details.pieceWidth) || 0;
      const resultY = details.resultY;

      if (details.materialType === 'regular') {
        const wInches = Number(details.widthInches) || 0;
        const fabricWidthCm = wInches * 2.54;
        const daoCount = Math.floor(fabricWidthCm / pWidth);
        const singleY = pLen / 91.44;

        steps.push(`1. 片长折合码数: ${pLen} CM / 91.44 = ${singleY.toFixed(4)} Y`);
        steps.push(`2. 门幅换算: ${wInches} 寸 * 2.54 = ${fabricWidthCm.toFixed(1)} CM`);
        steps.push(`3. 横排排刀数: Math.floor(${fabricWidthCm.toFixed(1)} / ${pWidth}) = ${daoCount} 刀`);
        steps.push(`4. 单件公摊用量: ${singleY.toFixed(4)} Y / ${daoCount} 刀 = ${resultY} Y`);
      } else {
        const singleY = pLen / 91.44;
        const maxStrips = Math.floor(60 / singleY);

        steps.push(`1. 片长折合码数: ${pLen} CM / 91.44 = ${singleY.toFixed(4)} Y`);
        steps.push(`2. 整卷(60码)切出条数: Math.floor(60 / ${singleY.toFixed(4)}) = ${maxStrips} 条`);
        steps.push(`3. 整卷1码尾损补偿后公摊: (${maxStrips} 条 * ${singleY.toFixed(4)} Y) + 1 Y = ${resultY} Y`);
      }
    } else if (item.type === 'pipe') {
      const L_req = Number(details.needLength) || 0;
      const isLaser = details.isLaser === 1;
      const cutLoss = isLaser ? 2 : 3;
      const endLoss = isLaser ? (L_req <= 1000 ? 50 : 70) : 30;
      const singleActualLength = L_req + cutLoss;
      const initialN = Math.floor(6000 / singleActualLength);
      const initialTotalLength = (singleActualLength * initialN) + endLoss;
      const isRecalculated = initialTotalLength > 6000;
      const finalN = Number(details.finalN) || 0;
      const finalSafeLength = Number(details.finalSafeLength) || 0;

      steps.push(`1. 单根含割缝总长: ${L_req} MM + ${cutLoss} MM = ${singleActualLength} MM`);
      steps.push(`2. 理想切出根数: Math.floor(6000 / ${singleActualLength}) = ${initialN} 根`);
      steps.push(`3. 含夹具端损极限界校验总长: (${singleActualLength} * ${initialN}) + ${endLoss} = ${initialTotalLength} MM`);
      if (isRecalculated) {
        steps.push(`4. 校验不通过：超出6米上限，回退为 ${finalN} 根`);
      } else {
        steps.push(`4. 校验通过：未超6米上限，保持 ${finalN} 根`);
      }
      steps.push(`5. 安全采购规格管长: (${singleActualLength} * ${finalN}) + ${endLoss} = ${finalSafeLength} MM`);
    } else if (item.type === 'accessory') {
      if (details.category === 'epe_foam') {
        const matchText = item.inputDescription || '';
        const parsedMatches = matchText.match(/裁片\s*([\d.]+)\s*x\s*([\d.]+)\s*CM/);
        const L_cm = parsedMatches ? parseFloat(parsedMatches[1]) : 0;
        const W_cm = parsedMatches ? parseFloat(parsedMatches[2]) : 0;
        steps.push(`1. 宽度分割排刀条数: Math.floor(${W_cm} / 10) = ${Math.floor(W_cm / 10)} 条`);
        steps.push(`2. 分摊用量: 长度 ${L_cm} CM / 宽幅 / 条数 = ${details.resultVal} Y`);
      } else {
        steps.push(`1. 实裁实核: 无横排分切工艺损耗`);
        steps.push(`2. 计算公式映射: ${item.formulaUsed}`);
      }
    } else if (item.type === 'package') {
      if (details.subType === 'outer_box') {
        steps.push(`1. 尺寸含双重厚度与公差上溢补偿: 各增 1.5 CM`);
        steps.push(`2. 单件成品公摊外箱数: 1 箱 / ${details.packQty} 件 = ${details.resultVal} 个`);
      } else {
        steps.push(`1. 隔板用料总量统计`);
        steps.push(`2. 平均公摊用量: 隔板数 / 订单总量 = ${details.resultVal} 个/件`);
      }
    }

    return steps.join(' | ');
  };

  const [exportingPDFId, setExportingPDFId] = useState<string | null>(null);

  const handleExportPDF = async (item: CalculationHistoryItem) => {
    if (!item) return;
    setExportingPDFId(item.id);

    // 1. Create temporary off-screen render element styled for A4
    const printEl = document.createElement('div');
    printEl.id = 'temp-pdf-render-card';
    printEl.style.position = 'absolute';
    printEl.style.left = '-9999px';
    printEl.style.top = '-9999px';
    printEl.style.width = '794px'; // Standard A4 width at 96 DPI
    printEl.style.minHeight = '1050px'; // Fit within single page beautifully
    printEl.style.padding = '40px';
    printEl.style.backgroundColor = '#FFFFFF';
    printEl.style.color = '#111827';
    printEl.style.fontFamily = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    printEl.style.boxSizing = 'border-box';
    printEl.style.display = 'flex';
    printEl.style.flexDirection = 'column';
    printEl.style.justifyContent = 'space-between';

    const typeLabel = 
      item.type === 'wire' ? '缝纫线材与工业缝线' : 
      item.type === 'bag' ? 'PE高韧性包装胶袋' : 
      item.type === 'fabric' ? '生产布料与主体面料' : 
      item.type === 'pipe' ? '工程钢管与管材切割' : 
      item.type === 'accessory' ? '五金拉链与辅料辅件' : 
      '外箱瓦楞纸与包装隔板';

    const typeCode = 
      item.type === 'wire' ? 'THREAD-SPEC' : 
      item.type === 'bag' ? 'PE-BAG-SPEC' : 
      item.type === 'fabric' ? 'FABRIC-YARDS' : 
      item.type === 'pipe' ? 'PIPE-SEGMENT' : 
      item.type === 'accessory' ? 'ACCESSORY-SPEC' : 
      'PACKAGING-BOX';

    const details = item.details || {};
    let detailsHtml = '';
    
    if (item.type === 'wire') {
      detailsHtml = '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB; width: 45%;">线材名称规格</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; width: 55%; font-family: monospace;">' + (details['线材名称'] || item.materialName) + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB;">车缝长度 (单件缝线长)</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-family: monospace;">' + (details['车缝米数'] || 'N/A') + ' M</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB;">单卷标准长度 (L)</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-family: monospace;">' + (details['单卷卷长 (L)'] || 'N/A') + ' M</td>' +
      '</tr>';
    } else if (item.type === 'bag') {
      detailsHtml = '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB; width: 45%;">开口宽度 (W)</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-family: monospace;">' + (details['开口宽'] || 'N/A') + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB;">袋体长度 (L)</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-family: monospace;">' + (details['长度'] || 'N/A') + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB;">双层总厚度 (T)</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-family: monospace;">' + (details['厚度'] || 'N/A') + '</td>' +
      '</tr>';
    } else if (item.type === 'fabric') {
      detailsHtml = '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB; width: 45%;">面料大类 / 属性</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-family: monospace;">' + (details.materialType === 'regular' ? '常规纺织面料' : 'PVC耐磨夹网布') + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB;">裁片长 × 宽</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-family: monospace;">' + details.pieceLength + ' CM × ' + details.pieceWidth + ' CM</td>' +
      '</tr>' +
      (details.materialType === 'regular' ? 
      '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB;">标准布料门幅宽</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-family: monospace;">' + details.widthInches + ' 英寸 (折合 ' + (Number(details.widthInches) * 2.54).toFixed(1) + ' CM)</td>' +
      '</tr>' : '');
    } else if (item.type === 'pipe') {
      detailsHtml = '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB; width: 45%;">管材单件设计长度</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-family: monospace;">' + details.needLength + ' MM</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB;">切割工艺类型</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-family: monospace;">' + (details.isLaser === 1 ? '高精智能激光切割' : '砂轮机传统切割') + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB;">管材原材标准长度</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-family: monospace;">6000 MM (六米标准工业管)</td>' +
      '</tr>';
    } else {
      detailsHtml = '<tr>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB; width: 45%;">核心核算属性</td>' +
        '<td style="padding: 7px 10px; border: 1px solid #E5E7EB; font-family: monospace;">' + item.inputDescription + '</td>' +
      '</tr>';
    }

    let stepsHtml = '';
    if (item.type === 'wire') {
      const matchMeters = item.inputDescription.match(/车缝\s*([\d.]+)\s*M/);
      const sewingM = matchMeters ? parseFloat(matchMeters[1]) : 0;
      const matchL = String(details['单卷卷长 (L)'] || '').match(/([\d.]+)/);
      const wireL = matchL ? parseFloat(matchL[1]) : 5000;
      stepsHtml = 
        '<div style="margin-bottom: 5px;"><strong>1. 双缝线线长折算 (底线+面线):</strong></div>' +
        '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; margin-bottom: 10px; font-size: 11px;">' +
          sewingM + ' M &times; 2 = ' + (sewingM * 2).toFixed(2) + ' M' +
        '</div>' +
        '<div style="margin-bottom: 5px;"><strong>2. 叠加 1.75 综合工艺缝合损耗 (涵盖机器跳线、接头与起针余尾):</strong></div>' +
        '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; margin-bottom: 10px; font-size: 11px;">' +
          (sewingM * 2).toFixed(2) + ' M &times; 1.75 = ' + (sewingM * 2 * 1.75).toFixed(4) + ' M / 件' +
        '</div>' +
        '<div style="margin-bottom: 5px;"><strong>3. 标称大卷缝纫线成品可产出量换算:</strong></div>' +
        '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; font-size: 11px;">' +
          wireL + ' M / ' + (sewingM * 2 * 1.75).toFixed(4) + ' M = ' + item.result +
        '</div>';
    } else if (item.type === 'bag') {
      const matchW = String(details['开口宽'] || '').match(/([\d.]+)/);
      const w = matchW ? parseFloat(matchW[1]) : 0;
      const matchLen = String(details['长度'] || '').match(/([\d.]+)/);
      const l = matchLen ? parseFloat(matchLen[1]) : 0;
      const matchT = String(details['厚度'] || '').match(/([\d.]+)/);
      const t = matchT ? parseFloat(matchT[1]) : 0;
      stepsHtml = 
        '<div style="margin-bottom: 5px;"><strong>1. PE聚乙烯基准物性密度因子:</strong></div>' +
        '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; margin-bottom: 10px; font-size: 11px;">' +
          'LDPE标准密度约为 0.00092 G/CM³' +
        '</div>' +
        '<div style="margin-bottom: 5px;"><strong>2. 复合双层、工艺热合切削及2.5%微量封边溢出综合转换系数:</strong></div>' +
        '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; margin-bottom: 10px; font-size: 11px;">' +
          '换算常数 K = 0.184 (公式: 2 &times; 0.00092 &times; 100 &times; 1.025)' +
        '</div>' +
        '<div style="margin-bottom: 5px;"><strong>3. 单只防尘防潮胶袋成品质量(克重)核算结算:</strong></div>' +
        '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; font-size: 11px;">' +
          w + ' CM(宽) &times; ' + l + ' CM(长) &times; ' + t + ' MM(厚) &times; 0.184 = ' + item.result +
        '</div>';
    } else if (item.type === 'fabric') {
      const pLen = Number(details.pieceLength) || 0;
      const pWidth = Number(details.pieceWidth) || 0;
      const resultY = details.resultY;
      if (details.materialType === 'regular') {
        const wInches = Number(details.widthInches) || 0;
        const fabricWidthCm = wInches * 2.54;
        const daoCount = Math.floor(fabricWidthCm / pWidth);
        const singleY = pLen / 91.44;
        stepsHtml = 
          '<div style="margin-bottom: 5px;"><strong>1. 裁片单片长度折码换算 (CM &rarr; Yard):</strong></div>' +
          '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; margin-bottom: 10px; font-size: 11px;">' +
            pLen + ' CM / 91.44 = ' + singleY.toFixed(4) + ' Y' +
          '</div>' +
          '<div style="margin-bottom: 5px;"><strong>2. 幅宽横向可排布刀数计算 (幅宽转换为 ' + fabricWidthCm.toFixed(1) + ' CM):</strong></div>' +
          '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; margin-bottom: 10px; font-size: 11px;">' +
            'Math.floor(' + fabricWidthCm.toFixed(1) + ' / ' + pWidth + ' CM) = ' + daoCount + ' 刀(排)' +
          '</div>' +
          '<div style="margin-bottom: 5px;"><strong>3. 单只产品分摊采购定额码量核算 (扣除横排余料):</strong></div>' +
          '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; font-size: 11px;">' +
            singleY.toFixed(4) + ' Y / ' + daoCount + ' 刀 = ' + resultY + ' Y' +
          '</div>';
      } else {
        const singleY = pLen / 91.44;
        const maxStrips = Math.floor(60 / singleY);
        stepsHtml = 
          '<div style="margin-bottom: 5px;"><strong>1. 裁片单片长度折码换算 (CM &rarr; Yard):</strong></div>' +
          '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; margin-bottom: 10px; font-size: 11px;">' +
            pLen + ' CM / 91.44 = ' + singleY.toFixed(4) + ' Y' +
          '</div>' +
          '<div style="margin-bottom: 5px;"><strong>2. 60码标准大卷理想条数裁切比:</strong></div>' +
          '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; margin-bottom: 10px; font-size: 11px;">' +
            'Math.floor(60 Y / ' + singleY.toFixed(4) + ' Y) = ' + maxStrips + ' 条' +
          '</div>' +
          '<div style="margin-bottom: 5px;"><strong>3. 叠入 1 码固定整卷尾部机械夹持损耗补偿的折合均摊:</strong></div>' +
          '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; font-size: 11px;">' +
            '(' + maxStrips + ' &times; ' + singleY.toFixed(4) + ' Y + 1 Y) / ' + maxStrips + ' = ' + resultY + ' Y' +
          '</div>';
      }
    } else if (item.type === 'pipe') {
      const L_req = Number(details.needLength) || 0;
      const isLaser = details.isLaser === 1;
      const cutLoss = isLaser ? 2 : 3;
      const endLoss = isLaser ? (L_req <= 1000 ? 50 : 70) : 30;
      const singleActualLength = L_req + cutLoss;
      const initialN = Math.floor(6000 / singleActualLength);
      const initialTotalLength = (singleActualLength * initialN) + endLoss;
      const isRecalculated = initialTotalLength > 6000;
      const finalN = Number(details.finalN) || 0;
      const finalSafeLength = Number(details.finalSafeLength) || 0;
      stepsHtml = 
        '<div style="margin-bottom: 5px;"><strong>1. 切口或锯缝损耗补偿 (毛料折算):</strong></div>' +
        '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; margin-bottom: 10px; font-size: 11px;">' +
          '单只毛长 = ' + L_req + ' + ' + cutLoss + ' (切割损耗) = ' + singleActualLength + ' MM' +
        '</div>' +
        '<div style="margin-bottom: 5px;"><strong>2. 理想可切根数与极限校验 (端损 ' + endLoss + ' MM):</strong></div>' +
        '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; margin-bottom: 10px; font-size: 11px;">' +
          '校验: (' + singleActualLength + ' &times; ' + initialN + ') + ' + endLoss + ' = ' + initialTotalLength + ' MM ' + (isRecalculated ? '(超出6M! 回退降级)' : '(通过)') +
        '</div>' +
        '<div style="margin-bottom: 5px;"><strong>3. 采购及配管工规安全规格建议:</strong></div>' +
        '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; font-size: 11px;">' +
          '实切可得: ' + finalN + ' 支 | 安全建议原材长度: ' + finalSafeLength + ' MM' +
        '</div>';
    } else {
      stepsHtml = 
        '<div style="margin-bottom: 5px;"><strong>1. 制造加工定额分配折合物理逻辑:</strong></div>' +
        '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; margin-bottom: 10px; font-size: 11px;">' +
          '数学运算公式：' + item.formulaUsed +
        '</div>' +
        '<div style="margin-bottom: 5px;"><strong>2. 规格公摊配料中间过程:</strong></div>' +
        '<div style="font-family: monospace; background: #F3F4F6; padding: 5px 10px; border-left: 3px solid #111827; font-size: 11px;">' +
          item.inputDescription + ' &rarr; 最终公摊用量结果为 ' + item.result +
        '</div>';
    }

    let guideText = '标准工业级配料备料方案。请按照签字确认的规格进行领料与排产，领料时注意核对批次及厚度门幅参数。';
    if (item.type === 'wire') {
      guideText = '缝纫线规格定额卡。请排产前核实底线/面线匹配张力，线筒余料应分类退库。';
    } else if (item.type === 'bag') {
      guideText = '吹膜热切规格定额卡。大底封热切温度须符合熔点参数，边角余料集中熔胶二次加工。';
    } else if (item.type === 'fabric') {
      guideText = '布匹裁剪及排刀卡。严格执行横向最大化排刀数（横排条数），减少切边毛边等工艺废屑。';
    } else if (item.type === 'pipe') {
      guideText = '管材切断工规。激光切割时卡具限位端损已作安全扣除，请严格把控切缝精度并防锈。';
    } else if (item.type === 'accessory') {
      guideText = '辅件定额卡。定长裁剪后需热熔封端以防止抽丝或散边，并做拉力抗拉强度校验。';
    } else if (item.type === 'package') {
      guideText = '包装发运纸箱卡。注意对长宽高上溢增加 1.5CM 防震公差补偿，并进行防潮打包存储。';
    }

    printEl.innerHTML = `
      <div style="display: flex; flex-direction: column; height: 100%; justify-content: space-between; border: 4px double #111827; padding: 24px; box-sizing: border-box; background-color: #FFFFFF;">
        <!-- TOP HEADER (COMPANY LOGO & METADATA) -->
        <div style="display: flex; justify-content: space-between; align-items: start; border-bottom: 2px solid #111827; padding-bottom: 12px; margin-bottom: 16px;">
          <div style="display: flex; align-items: center; gap: 12px;">
            <!-- Custom High-Tech SVG Geometric Logo -->
            <svg width="36" height="36" viewBox="0 0 100 100" style="fill: none; stroke: #111827; stroke-width: 6; stroke-linejoin: round;">
              <polygon points="50,5 95,25 95,75 50,95 5,75 5,25" />
              <line x1="50" y1="5" x2="50" y2="95" />
              <line x1="5" y1="25" x2="95" y2="75" />
              <line x1="5" y1="75" x2="95" y2="25" />
            </svg>
            <div>
              <div style="font-family: sans-serif; font-size: 14px; font-weight: 900; letter-spacing: 0.5px; color: #111827;">中枢精密制造中枢系统</div>
              <div style="font-family: monospace; font-size: 8px; color: #4B5563; letter-spacing: 0.3px; text-transform: uppercase;">ANTIGRAVITY INDUSTRIAL SYSTEM Solutions</div>
              <div style="font-family: sans-serif; font-size: 8px; color: #6B7280; font-weight: 500;">工规级物料配量物理算法核算中心</div>
            </div>
          </div>
          
          <div style="text-align: right; font-family: monospace; font-size: 9px; color: #111827; line-height: 1.4;">
            <div><strong style="font-family: sans-serif;">确认单号:</strong> <span style="font-weight: bold; color: #DC2626;">CONF-2026-${Date.now().toString().slice(-6)}</span></div>
            <div><strong style="font-family: sans-serif;">核算日期:</strong> ${item.timestamp}</div>
            <div><strong style="font-family: sans-serif;">打印输出:</strong> ${new Date().toLocaleString('zh-CN', { hour12: false })}</div>
            <div style="margin-top: 3px;"><span style="background-color: #FEF3C7; color: #92400E; border: 1px solid #F59E0B; padding: 1px 4px; font-size: 8px; font-weight: bold; font-family: sans-serif;">工规认定：核准放量 (APPROVED)</span></div>
          </div>
        </div>
        
        <!-- CONFIRMATION TITLE -->
        <div style="text-align: center; margin-bottom: 16px;">
          <h1 style="font-family: sans-serif; font-size: 18px; font-weight: bold; color: #111827; letter-spacing: 2px; margin: 0; padding: 0;">加工制造物料配量确认单</h1>
          <div style="font-family: monospace; font-size: 8px; color: #4B5563; letter-spacing: 0.5px; margin-top: 2px; text-transform: uppercase;">PRODUCTION MATERIAL SPECIFICATION & CONSUMPTION VERIFICATION ORDER</div>
          <div style="width: 120px; height: 1.5px; background: #111827; margin: 6px auto 0 auto;"></div>
          <div style="width: 120px; height: 0.5px; background: #111827; margin: 1px auto 0 auto;"></div>
        </div>
        
        <!-- PRIMARY MATERIAL GRID TABLES -->
        <div style="margin-bottom: 14px;">
          <h3 style="font-size: 10px; text-transform: uppercase; font-weight: bold; letter-spacing: 0.5px; border-bottom: 1.5px solid #111827; padding-bottom: 3px; margin: 0 0 8px 0; display: flex; align-items: center; gap: 4px;">
            <span>■</span> 物料基本信息与工艺属性 (Material Base Specification)
          </h3>
          <table style="width: 100%; border-collapse: collapse; font-size: 9px; color: #111827; text-align: left;">
            <tbody>
              <tr>
                <td style="padding: 5px 8px; border: 1px solid #E5E7EB; width: 25%; font-weight: bold; background-color: #F9FAFB;">工序物料大类</td>
                <td style="padding: 5px 8px; border: 1px solid #E5E7EB; width: 25%; font-weight: 500;">${typeLabel}</td>
                <td style="padding: 5px 8px; border: 1px solid #E5E7EB; width: 25%; font-weight: bold; background-color: #F9FAFB;">物料追溯编码</td>
                <td style="padding: 5px 8px; border: 1px solid #E5E7EB; width: 25%; font-family: monospace; font-weight: bold; color: #4B5563;">${typeCode}</td>
              </tr>
              <tr>
                <td style="padding: 5px 8px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB;">物料规格名称</td>
                <td style="padding: 5px 8px; border: 1px solid #E5E7EB; font-weight: bold;" colspan="3">${item.materialName}</td>
              </tr>
              <tr>
                <td style="padding: 5px 8px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB;">现场特殊备注说明</td>
                <td style="padding: 5px 8px; border: 1px solid #E5E7EB; color: #78350F; font-weight: 500;" colspan="3">${item.note || '无额外生产备注说明 (按标准工规工艺指标生产)'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- DETAILED PARAMETERS TABLE -->
        <div style="margin-bottom: 14px;">
          <h3 style="font-size: 10px; text-transform: uppercase; font-weight: bold; letter-spacing: 0.5px; border-bottom: 1.5px solid #111827; padding-bottom: 3px; margin: 0 0 8px 0; display: flex; align-items: center; gap: 4px;">
            <span>■</span> 核算详细物理参数汇总 (Detailed Input Parameters)
          </h3>
          <table style="width: 100%; border-collapse: collapse; font-size: 9px; color: #111827; text-align: left;">
            <thead>
              <tr style="background-color: #F3F4F6;">
                <th style="padding: 5px 8px; border: 1px solid #D1D5DB; width: 50%; font-weight: bold;">核算物理参数名称 (Physical Input Details)</th>
                <th style="padding: 5px 8px; border: 1px solid #D1D5DB; width: 50%; font-weight: bold; font-family: monospace;">标准物理数值或单位 (Param Metric)</th>
              </tr>
            </thead>
            <tbody>
              ${detailsHtml}
              <tr>
                <td style="padding: 5px 8px; border: 1px solid #E5E7EB; font-weight: bold; background-color: #F9FAFB;">核算结算公式 (Formula Scheme)</td>
                <td style="padding: 5px 8px; border: 1px solid #E5E7EB; font-family: monospace; font-weight: bold; color: #1e3a8a;">${item.formulaUsed}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- DETAILED MATH STEPS -->
        <div style="margin-bottom: 14px; flex-grow: 1;">
          <h3 style="font-size: 10px; text-transform: uppercase; font-weight: bold; letter-spacing: 0.5px; border-bottom: 1.5px solid #111827; padding-bottom: 3px; margin: 0 0 8px 0; display: flex; align-items: center; gap: 4px;">
            <span>■</span> 工规物理演算与逐步分解步骤 (Step-by-Step Calibration)
          </h3>
          <div style="border: 1px solid #E5E7EB; padding: 10px 12px; font-size: 9px; color: #374151; line-height: 1.5; background-color: #FCFDFD; border-radius: 2px;">
            ${stepsHtml}
          </div>
        </div>

        <!-- ULTIMATE RESULT SUMMARY BLOCK -->
        <div style="display: flex; border: 2px solid #111827; margin-bottom: 16px; background-color: #F9FAFB; box-sizing: border-box; overflow: hidden;">
          <div style="width: 60%; padding: 10px 14px; border-right: 1.5px solid #111827; display: flex; flex-direction: column; justify-content: center;">
            <div style="font-size: 8px; font-family: monospace; color: #4B5563; text-transform: uppercase; font-weight: bold; letter-spacing: 0.3px;">物料精密核算终结结论 / CONSUMPTION VERDICT</div>
            <div style="font-size: 16px; font-weight: 900; color: #111827; font-family: system-ui, sans-serif; margin-top: 2px;">
              ${item.result}
            </div>
          </div>
          <div style="width: 40%; padding: 8px 10px; display: flex; flex-direction: column; justify-content: center; background-color: #FEF3C7; color: #78350F;">
            <div style="font-size: 8px; font-weight: bold; font-family: monospace; text-transform: uppercase; letter-spacing: 0.3px; border-bottom: 1px solid #F59E0B; padding-bottom: 2px; margin-bottom: 3px;">车间领料备料排产指引 / Production Instruction</div>
            <div style="font-size: 8px; font-family: sans-serif; line-height: 1.3; letter-spacing: 0.1px;">
              ${guideText}
            </div>
          </div>
        </div>

        <!-- SIGNATURE CONFIRMATIONS (TRIPLE WORKFLOW) -->
        <div>
          <table style="width: 100%; border-collapse: collapse; font-size: 8px; text-align: left; border: 1.5px solid #111827; box-sizing: border-box;">
            <thead>
              <tr style="background-color: #E5E7EB; border-bottom: 1.5px solid #111827;">
                <th style="padding: 4px 8px; width: 28%; font-weight: bold; border-right: 1px solid #111827;">核算签字员 (Estimator)</th>
                <th style="padding: 4px 8px; width: 28%; font-weight: bold; border-right: 1px solid #111827;">车间主管核准 (Supervisor)</th>
                <th style="padding: 4px 8px; width: 28%; font-weight: bold; border-right: 1px solid #111827;">生产部长裁定 (Director)</th>
                <th style="padding: 4px 8px; width: 16%; font-weight: bold; text-align: center;">印章确认 (Seal)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding: 16px 8px 6px 8px; border-right: 1px solid #111827; vertical-align: bottom;">
                  <div style="margin-bottom: 8px; color: #9CA3AF;">签字: __________________</div>
                  <div>日期: 2026 年 ___ 月 ___ 日</div>
                </td>
                <td style="padding: 16px 8px 6px 8px; border-right: 1px solid #111827; vertical-align: bottom;">
                  <div style="margin-bottom: 8px; color: #9CA3AF;">签字: __________________</div>
                  <div>日期: 2026 年 ___ 月 ___ 日</div>
                </td>
                <td style="padding: 16px 8px 6px 8px; border-right: 1px solid #111827; vertical-align: bottom;">
                  <div style="margin-bottom: 8px; color: #9CA3AF;">签字: __________________</div>
                  <div>日期: 2026 年 ___ 月 ___ 日</div>
                </td>
                <td style="padding: 6px; vertical-align: middle; text-align: center;">
                  <div style="width: 48px; height: 48px; border: 1.5px dashed #DC2626; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #DC2626; font-size: 6px; font-weight: bold; transform: rotate(-8deg); margin: 0 auto; line-height: 1.2; box-sizing: border-box;">
                    <div>
                      中枢精密<br/>
                      生产中心<br/>
                      <span style="font-size: 4px; font-family: monospace; opacity: 0.85;">CONFIRMED</span>
                    </div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.body.appendChild(printEl);

    try {
      const canvas = await html2canvas(printEl, {
        scale: 2, // High resolution crisp rendering
        useCORS: true,
        backgroundColor: '#FFFFFF',
      });
      
      const imgData = canvas.toDataURL('image/png');
      
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const imgWidth = pdfWidth;
      const imgHeight = (canvas.height * pdfWidth) / canvas.width;
      
      // Center on page or draw at top
      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight > pdfHeight ? pdfHeight : imgHeight);
      
      const typeClean = 
        item.type === 'wire' ? '线材' : 
        item.type === 'bag' ? 'PE胶袋' : 
        item.type === 'fabric' ? '布料' : 
        item.type === 'pipe' ? '管材' : 
        item.type === 'accessory' ? '辅料' : 
        '外包装';
      const dateStr = item.timestamp.split(' ')[0] || new Date().toISOString().slice(0, 10);
      const filename = `生产确认单_${typeClean}_${item.materialName}_${dateStr}.pdf`;
      
      pdf.save(filename);
    } catch (error) {
      console.error('Error compiling PDF production order:', error);
    } finally {
      document.body.removeChild(printEl);
      setExportingPDFId(null);
    }
  };

  const handleExportCSV = (exportType: 'summary' | 'detailed') => {
    if (history.length === 0) return;

    const escapeCSV = (val: string) => {
      if (val === undefined || val === null) return '';
      const str = String(val);
      if (str.includes(',') || str.includes('\n') || str.includes('"') || str.includes('\r')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    let headers: string[] = [];
    let rows: string[][] = [];

    if (exportType === 'summary') {
      headers = ['序号', '记录时间', '物料类型', '规格名称', '核算结果'];
      rows = history.map((item, index) => {
        const typeLabel = 
          item.type === 'wire' ? '线材' : 
          item.type === 'bag' ? 'PE胶袋' : 
          item.type === 'fabric' ? '布料' : 
          item.type === 'pipe' ? '铁管' : 
          item.type === 'accessory' ? '辅料' : 
          '包装与外箱';
        return [
          String(index + 1),
          item.timestamp,
          typeLabel,
          item.materialName,
          item.result,
        ];
      });
    } else {
      headers = ['序号', '记录时间', '物料类型', '规格名称', '基本核算参数', '计算公式逻辑', '核算结果', '工规级详细演算步骤', '备注说明'];
      rows = history.map((item, index) => {
        const typeLabel = 
          item.type === 'wire' ? '线材' : 
          item.type === 'bag' ? 'PE胶袋' : 
          item.type === 'fabric' ? '布料' : 
          item.type === 'pipe' ? '铁管' : 
          item.type === 'accessory' ? '辅料' : 
          '包装与外箱';
        return [
          String(index + 1),
          item.timestamp,
          typeLabel,
          item.materialName,
          item.inputDescription,
          item.formulaUsed,
          item.result,
          getDetailedStepsText(item),
          item.note || '',
        ];
      });
    }

    const csvContent = [headers, ...rows]
      .map(row => row.map(escapeCSV).join(','))
      .join('\n');

    // UTF-8 BOM to make Excel render Chinese characters correctly
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const prefix = exportType === 'summary' ? '物料核算结果简报' : '物料核算工规详细报表';
    const filename = `${prefix}_${new Date().toISOString().slice(0, 10)}.csv`;
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (history.length === 0) {
    return (
      <div className="bg-white/40 border border-editorial-dark/15 rounded-none p-6 text-center text-editorial-muted">
        <ClipboardList className="w-6 h-6 mx-auto mb-2 text-editorial-dark/30" />
        <p className="text-xs font-serif">暂无已保存的计算记录，在计算结果区域点击 “保存” 按钮即可归档至此。</p>
      </div>
    );
  }

  return (
    <div className="bg-white/40 border border-editorial-dark/15 rounded-none overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-editorial-dark/15 flex flex-col sm:flex-row sm:items-center justify-between bg-[#EBEBE8]/40 gap-2">
        <h3 className="text-[10px] uppercase tracking-widest font-bold text-editorial-dark flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-editorial-dark" />
          本期核算报告集清单 ({history.length} 笔)
        </h3>
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyAll}
            className="text-xs font-bold text-editorial-bg bg-editorial-dark hover:bg-editorial-dark/90 px-3 py-1.5 rounded-none transition-colors flex items-center gap-1 cursor-pointer uppercase tracking-wider"
          >
            {copiedAll ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" /> 已复制
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" /> 复制合并清单
              </>
            )}
          </button>
          <button
            onClick={() => setShowExportOptions(!showExportOptions)}
            className={`text-xs font-bold px-3 py-1.5 rounded-none transition-all flex items-center gap-1 cursor-pointer uppercase tracking-wider ${showExportOptions ? 'bg-editorial-dark text-editorial-bg' : 'text-editorial-dark border border-editorial-dark hover:bg-editorial-dark hover:text-editorial-bg'}`}
            title="导出为 Excel CSV 文件模板"
          >
            <Download className="w-3 h-3" /> 导出 CSV
          </button>
          <button
            onClick={onClearHistory}
            className="text-xs font-bold text-red-700 hover:text-red-950 px-2 py-1.5 rounded-none transition-colors flex items-center gap-1 cursor-pointer uppercase tracking-wider"
            title="清空记录"
          >
            <Trash2 className="w-3 h-3" /> 清空
          </button>
        </div>
      </div>

      {/* Export Configuration Panel */}
      {showExportOptions && (
        <div className="px-6 py-4 border-b border-editorial-dark/15 bg-[#EBEBE8]/60 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-editorial-dark">请选择 CSV 导出模板规格</span>
            <button
              onClick={() => setShowExportOptions(false)}
              className="text-editorial-muted hover:text-editorial-dark p-0.5 hover:bg-white/40 rounded-full transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => {
                handleExportCSV('summary');
                setShowExportOptions(false);
              }}
              className="p-3 border border-editorial-dark/10 hover:border-editorial-dark/35 bg-white/50 hover:bg-white text-left transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="text-xs font-bold text-editorial-dark group-hover:text-amber-800 transition-colors flex items-center gap-1.5">
                  📄 仅核算结果模板
                </div>
                <p className="text-[10px] text-editorial-muted mt-1 font-sans leading-relaxed">
                  输出精炼型生产简报。仅包含：序号、记录时间、物料类型、规格名称、核算结果。适合高管审阅与快速用量汇总。
                </p>
              </div>
              <div className="text-[9px] text-editorial-muted font-mono mt-2 pt-2 border-t border-editorial-dark/5 w-full">
                列：序号 | 记录时间 | 物料类型 | 规格名称 | 核算结果
              </div>
            </button>
            <button
              onClick={() => {
                handleExportCSV('detailed');
                setShowExportOptions(false);
              }}
              className="p-3 border border-editorial-dark/10 hover:border-editorial-dark/35 bg-white/50 hover:bg-white text-left transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="text-xs font-bold text-editorial-dark group-hover:text-amber-800 transition-colors flex items-center gap-1.5">
                  🔍 包含详细步骤与备注模板
                </div>
                <p className="text-[10px] text-editorial-muted mt-1 font-sans leading-relaxed">
                  输出完整物理演算细节。包含：基本核算参数、工艺损耗、切割公式、计算结果、<strong>工规级详细演算步骤</strong>与<strong>现场备注说明</strong>。适合排产及车间备料核对。
                </p>
              </div>
              <div className="text-[9px] text-editorial-muted font-mono mt-2 pt-2 border-t border-editorial-dark/5 w-full">
                列：序号 | 记录时间 | 物料类型 | 规格名称 | 核心参数 | 公式逻辑 | 结果 | 逐步演算明细 | 现场备注
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Search Bar */}
      <div className="px-6 py-3 border-b border-editorial-dark/15 bg-white/20 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-editorial-dark/50" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索物料名称、日期/时间、规格参数、计算公式或结果..."
            className="w-full pl-9 pr-8 py-1.5 bg-white/60 border border-editorial-dark/15 rounded-none text-xs focus:outline-none focus:border-editorial-dark font-sans placeholder-editorial-muted text-editorial-dark transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 hover:text-editorial-dark text-editorial-muted cursor-pointer p-0.5"
              title="清除搜索"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
      
      {/* Wire usage trend chart block */}
      {wireItems.length > 0 ? (
        <div className="px-6 py-4 border-b border-editorial-dark/15 bg-white/10">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-editorial-dark/70 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 bg-editorial-dark rounded-full"></span>
              🧵 线材用量趋势 (最近7次核算, 单位: PCS)
            </span>
            <span className="text-[9px] font-mono text-editorial-muted">
              最新值: {wireItems[0].result}
            </span>
          </div>
          <div className="w-full h-32 mt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(26,26,26,0.06)" />
                <XAxis 
                  dataKey="time" 
                  tick={{ fontSize: 9, fontFamily: 'monospace', fill: 'rgba(26,26,26,0.6)' }}
                  axisLine={{ stroke: 'rgba(26,26,26,0.15)' }}
                  tickLine={{ stroke: 'rgba(26,26,26,0.15)' }}
                />
                <YAxis 
                  tick={{ fontSize: 9, fontFamily: 'monospace', fill: 'rgba(26,26,26,0.6)' }}
                  axisLine={{ stroke: 'rgba(26,26,26,0.15)' }}
                  tickLine={{ stroke: 'rgba(26,26,26,0.15)' }}
                />
                <Tooltip 
                  content={<CustomTooltip />}
                  cursor={{ fill: 'rgba(26,26,26,0.04)' }}
                />
                <Bar dataKey="pcs" radius={[1, 1, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={index === chartData.length - 1 ? 'rgba(59,130,246,0.85)' : 'rgba(26,26,26,0.5)'} 
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="px-6 py-4 border-b border-editorial-dark/15 bg-white/5 text-center text-editorial-muted">
          <p className="text-[10px] font-serif leading-relaxed text-editorial-dark/60">
            暂无已保存的线材核算数据。在左侧完成“线材用量计算”并点击“保存”后，此处将自动绘制最近7次线材用量的趋势柱状图。
          </p>
        </div>
      )}

      {/* History List */}
      <div className="divide-y divide-editorial-dark/10 max-h-96 overflow-y-auto">
        {filteredHistory.length === 0 ? (
          <div className="p-8 text-center text-editorial-muted">
            <p className="text-xs font-serif mb-2">没有找到与 “{searchQuery}” 匹配的核算记录</p>
            <button
              onClick={() => setSearchQuery('')}
              className="text-[10px] font-bold text-editorial-dark underline cursor-pointer uppercase tracking-wider hover:opacity-80 transition-opacity"
            >
              清除搜索条件
            </button>
          </div>
        ) : (
          filteredHistory.map((item) => (
            <div 
              key={item.id} 
              onClick={() => setSelectedId(selectedId === item.id ? null : item.id)}
              className={`p-4 hover:bg-white/20 transition-all flex justify-between items-start gap-4 cursor-pointer relative ${
                selectedId === item.id 
                  ? 'bg-white/40 border-l-4 border-l-editorial-dark' 
                  : 'border-l-4 border-l-transparent'
              }`}
            >
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-mono tracking-widest uppercase font-semibold px-2 py-0.5 rounded-none" style={{
                    backgroundColor: 
                      item.type === 'wire' ? 'var(--color-editorial-dark)' :
                      item.type === 'bag' ? 'rgba(26,26,26,0.1)' :
                      item.type === 'fabric' ? 'rgba(120,53,4,0.1)' : 
                      item.type === 'pipe' ? 'rgba(15,118,110,0.1)' : 
                      item.type === 'accessory' ? 'rgba(30,58,138,0.1)' : 
                      'rgba(14,116,144,0.1)', 
                    color: 
                      item.type === 'wire' ? 'var(--color-editorial-bg)' :
                      item.type === 'bag' ? 'var(--color-editorial-dark)' :
                      item.type === 'fabric' ? '#78350f' :
                      item.type === 'pipe' ? '#0f766e' :
                      item.type === 'accessory' ? '#1e3a8a' :
                      '#0e7490'
                  }}>
                    {
                      item.type === 'wire' ? 'THREAD' :
                      item.type === 'bag' ? 'PE_BAG' :
                      item.type === 'fabric' ? 'FABRIC' :
                      item.type === 'pipe' ? 'STEEL_PIPE' :
                      item.type === 'accessory' ? 'ACCESSORY' :
                      'PACKAGING'
                    }
                  </span>
                  <span className="text-xs font-bold text-editorial-dark font-sans">{item.materialName}</span>
                </div>
                <p className="text-[11px] text-editorial-muted font-mono">{item.inputDescription}</p>
                {item.note && (
                  <div className="text-[10px] text-editorial-dark font-mono bg-amber-50/70 px-2 py-0.5 border border-amber-200/50 inline-block rounded-none mt-1 max-w-full truncate" title={item.note}>
                    备注: {item.note}
                  </div>
                )}
                <div className="text-[10px] text-editorial-muted font-mono flex items-center gap-1">
                  <span>公式: {item.formulaUsed}</span>
                </div>
                <div className="text-xs font-serif text-editorial-dark pt-1 font-semibold flex items-center justify-between">
                  <span>结果: <span className="font-sans font-bold text-editorial-dark">{item.result}</span></span>
                  <span className="text-[10px] font-mono text-editorial-muted">🔍 点击查看详细步骤</span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopySingle(item);
                  }}
                  className="p-1.5 hover:bg-[#EBEBE8]/60 text-editorial-muted hover:text-editorial-dark rounded-none transition-colors cursor-pointer"
                  title="复制此报告"
                >
                  {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (selectedId === item.id) setSelectedId(null);
                    onDeleteItem(item.id);
                  }}
                  className="p-1.5 hover:bg-red-50 text-editorial-muted hover:text-red-700 rounded-none transition-colors cursor-pointer"
                  title="删除记录"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {selectedItem && (
        <div className="border-t border-editorial-dark/15 bg-white/50 p-6 space-y-4">
          <div className="flex items-start justify-between border-b border-editorial-dark/10 pb-3">
            <div className="space-y-1">
              <span className="text-[9px] font-mono uppercase tracking-wider text-editorial-muted font-bold block">
                工规级精细物理核算报告
              </span>
              <h4 className="text-sm font-serif font-bold text-editorial-dark flex items-center gap-1.5">
                <Info className="w-4 h-4 text-editorial-accent" />
                {selectedItem.materialName} · 核算明细
              </h4>
            </div>
            <button
              onClick={() => setSelectedId(null)}
              className="text-editorial-muted hover:text-editorial-dark p-1 hover:bg-white/40 cursor-pointer"
              title="关闭详情"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Core metrics grid */}
          <div className="grid grid-cols-2 gap-3 bg-white/40 p-3 border border-editorial-dark/10">
            <div>
              <span className="text-[9px] font-mono text-editorial-muted block">核心输出</span>
              <span className="text-xs font-bold text-editorial-dark font-sans block mt-0.5">{selectedItem.result}</span>
            </div>
            <div>
              <span className="text-[9px] font-mono text-editorial-muted block">核算时间</span>
              <span className="text-xs font-bold text-editorial-dark font-mono block mt-0.5">{selectedItem.timestamp}</span>
            </div>
          </div>

          {/* Note Section */}
          {selectedItem.note && (
            <div className="bg-amber-50/50 border border-amber-200/50 p-3 rounded-none flex items-start gap-2.5">
              <span className="text-sm mt-0.5">📝</span>
              <div className="text-xs text-amber-950 font-serif">
                <p className="font-bold">现场规格/订单备注:</p>
                <p className="text-[11px] text-amber-900 font-sans leading-relaxed mt-0.5 whitespace-pre-wrap">{selectedItem.note}</p>
              </div>
            </div>
          )}

          {/* 1. Input Parameters Section */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-editorial-dark/70 block">
              🔧 输入物料物理参数
            </span>
            <div className="bg-white/30 border border-editorial-dark/5 p-3 font-mono text-[11px] space-y-1.5 divide-y divide-editorial-dark/5">
              {(() => {
                const details = selectedItem.details || {};
                const listItems = [];
                if (selectedItem.type === 'wire') {
                  listItems.push({ label: '线材名称', value: details['线材名称'] || selectedItem.materialName });
                  listItems.push({ label: '车缝米数 (缝线长)', value: details['车缝米数'] });
                  listItems.push({ label: '单卷线长 (L)', value: details['单卷卷长 (L)'] });
                } else if (selectedItem.type === 'bag') {
                  listItems.push({ label: '开口宽度', value: details['开口宽'] });
                  listItems.push({ label: '长度', value: details['长度'] });
                  listItems.push({ label: '厚度', value: details['厚度'] });
                } else if (selectedItem.type === 'fabric') {
                  listItems.push({ label: '材料类别', value: details.materialType === 'regular' ? '常规布料' : 'PVC夹网布' });
                  listItems.push({ label: '裁片长度', value: `${details.pieceLength} CM` });
                  listItems.push({ label: '裁片宽度', value: `${details.pieceWidth} CM` });
                  if (details.materialType === 'regular') {
                    listItems.push({ label: '布料幅宽', value: `${details.widthInches} 英寸` });
                  }
                } else if (selectedItem.type === 'pipe') {
                  listItems.push({ label: '单管需求长度', value: `${details.needLength} MM` });
                  listItems.push({ label: '切割工艺方式', value: details.isLaser === 1 ? '激光切割' : '普通切割' });
                  listItems.push({ label: '标准原材长上限', value: '6000 MM' });
                } else if (selectedItem.type === 'accessory') {
                  listItems.push({ label: '辅料类别', value: selectedItem.materialName });
                  listItems.push({ label: '参数汇总', value: selectedItem.inputDescription });
                } else if (selectedItem.type === 'package') {
                  listItems.push({ label: '包装大类', value: selectedItem.materialName });
                  listItems.push({ label: '参数汇总', value: selectedItem.inputDescription });
                }

                if (listItems.length === 0) {
                  Object.entries(details).forEach(([k, v]) => {
                    listItems.push({ label: String(k), value: String(v) });
                  });
                }

                return listItems.map((li, idx) => (
                  <div key={idx} className="flex justify-between items-center py-1 first:pt-0 last:pb-0">
                    <span className="text-editorial-muted">{li.label}</span>
                    <span className="font-bold text-editorial-dark">{li.value}</span>
                  </div>
                ));
              })()}
            </div>
          </div>

          {/* 2. Calculated Wastage Ratio Section */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-editorial-dark/70 block">
              📈 工艺损耗倍率 / 换算系数
            </span>
            <div className="bg-emerald-50/50 border border-emerald-200/50 p-3 rounded-none flex items-start gap-2.5">
              <span className="text-lg mt-0.5">⚙️</span>
              <div className="font-serif text-xs text-emerald-950 space-y-0.5">
                {(() => {
                  if (selectedItem.type === 'wire') {
                    return (
                      <>
                        <p className="font-bold">双针车缝损耗系数: 1.75 倍 (175%)</p>
                        <p className="text-[11px] text-emerald-800 font-sans leading-relaxed">
                          车缝由于面线与底线双重交织，需要 2 倍基础车缝长度。在此之上叠加 1.75 倍工艺损耗，用以覆盖接头、起落针余线及机器断线等。
                        </p>
                      </>
                    );
                  } else if (selectedItem.type === 'bag') {
                    return (
                      <>
                        <p className="font-bold">PE聚乙烯标称密度与损耗复合常数: 0.184</p>
                        <p className="text-[11px] text-emerald-800 font-sans leading-relaxed">
                          结合低密度聚乙烯理论密度(0.00092 G/CM³)、双层厚度以及 2.5% 工艺拉伸吹膜熔边废料消耗折算的综合物性系数。
                        </p>
                      </>
                    );
                  } else if (selectedItem.type === 'fabric') {
                    const details = selectedItem.details || {};
                    if (details.materialType === 'regular') {
                      const wInches = Number(details.widthInches) || 0;
                      const pWidth = Number(details.pieceWidth) || 0;
                      const fabricWidthCm = wInches * 2.54;
                      const daoCount = Math.floor(fabricWidthCm / pWidth);
                      const horizontalLoss = daoCount > 0 ? (1 - (pWidth * daoCount) / fabricWidthCm) * 100 : 0;
                      return (
                        <>
                          <p className="font-bold">横向切割排刀余料损耗率: {horizontalLoss.toFixed(1)}%</p>
                          <p className="text-[11px] text-emerald-800 font-sans leading-relaxed">
                            布料幅宽为 {fabricWidthCm.toFixed(1)} CM，单件裁片宽 {pWidth} CM，可横向排刀并切出 {daoCount} 片，其余横向余料作为切边损耗。
                          </p>
                        </>
                      );
                    } else {
                      return (
                        <>
                          <p className="font-bold">PVC卷材裁切端部损耗: +1 Yard 固定余量 (100% 尾端磨损补偿)</p>
                          <p className="text-[11px] text-emerald-800 font-sans leading-relaxed">
                            每整卷 60 Y 布料在裁剪端面、张力缩水和卡盘余料时固定消耗 1 码，直接在总码数结算中加 1 码进行安全补偿。
                          </p>
                        </>
                      );
                    }
                  } else if (selectedItem.type === 'pipe') {
                    const details = selectedItem.details || {};
                    const isLaser = details.isLaser === 1;
                    const cutLoss = isLaser ? 2 : 3;
                    const endLoss = isLaser ? (Number(details.needLength) <= 1000 ? 50 : 70) : 30;
                    return (
                      <>
                        <p className="font-bold">
                          锯片/刀口切割损耗: {cutLoss} MM / 刀 · 端头卡具废料端损: {endLoss} MM
                        </p>
                        <p className="text-[11px] text-emerald-800 font-sans leading-relaxed">
                          {isLaser ? '激光切割卡盘夹具卡位较窄且定位精密，端头损耗仅需 50~70MM，割口损耗 2MM。' : '砂轮普通切割受震动和端面不平整限制，端头需要 30MM 废料余量，割口锯缝耗损 3MM。'}
                        </p>
                      </>
                    );
                  } else if (selectedItem.type === 'accessory') {
                    const details = selectedItem.details || {};
                    if (details.category === 'epe_foam') {
                      return (
                        <>
                          <p className="font-bold">珍珠棉横向分切废料损耗</p>
                          <p className="text-[11px] text-emerald-800 font-sans leading-relaxed">
                            珍珠棉按工业规格每 10 CM 作为一个排布条数，宽度方向上不足 10 CM 的溢出余量作为修边废料损耗丢弃。
                          </p>
                        </>
                      );
                    } else {
                      return (
                        <>
                          <p className="font-bold">精密定型裁剪损耗: 0% (按单只实核)</p>
                          <p className="text-[11px] text-emerald-800 font-sans leading-relaxed">
                            魔术贴、网片、织带及橡筋等辅料辅件，由于单只规格固定，采用不带冗余常数的绝对值净计算。
                          </p>
                        </>
                      );
                    }
                  } else if (selectedItem.type === 'package') {
                    const details = selectedItem.details || {};
                    if (details.subType === 'outer_box') {
                      return (
                        <>
                          <p className="font-bold">瓦楞纸板厚度及裁剪余量上溢损耗: 长宽高各 +1.5 CM</p>
                          <p className="text-[11px] text-emerald-800 font-sans leading-relaxed">
                            实物成品入箱时需要一定的预留间隙，且五层瓦楞纸板折叠裁剪时有固定的厚度物理占用，因此设计外箱尺寸时对长宽高的外边距进行全维度 1.5 CM 补偿。
                          </p>
                        </>
                      );
                    } else {
                      return (
                        <>
                          <p className="font-bold">隔板用料分配损耗: 0% (分摊无工艺损耗)</p>
                          <p className="text-[11px] text-emerald-800 font-sans leading-relaxed">
                            隔板根据包装设计数量 and 订单总量进行绝对平均分配分摊，因此分摊核算结果不存在额外制造层损耗。
                          </p>
                        </>
                      );
                    }
                  }
                  return <p>工规级核算</p>;
                })()}
              </div>
            </div>
          </div>

          {/* 3. Detailed Step-by-Step Calculations Section */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-editorial-dark/70 block">
              🔢 核算中间步骤与演算逻辑
            </span>
            <div className="font-serif text-xs text-editorial-dark/85 leading-relaxed space-y-2.5">
              {(() => {
                const details = selectedItem.details || {};
                if (selectedItem.type === 'wire') {
                  const matchMeters = selectedItem.inputDescription.match(/车缝\s*([\d.]+)\s*M/);
                  const sewingM = matchMeters ? parseFloat(matchMeters[1]) : 0;
                  const matchL = String(details['单卷卷长 (L)']).match(/([\d.]+)/);
                  const wireL = matchL ? parseFloat(matchL[1]) : 5000;
                  
                  return (
                    <ol className="list-decimal pl-4 space-y-1.5 font-sans">
                      <li>
                        <strong>第一步（双缝线消耗）</strong>：计算底线和面线双线基本消耗：
                        <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                          {sewingM} M × 2 (面/底双线) = {(sewingM * 2).toFixed(2)} M
                        </code>
                      </li>
                      <li>
                        <strong>第二步（乘以工艺损耗）</strong>：乘以 1.75 的车缝综合工艺损耗倍率，得出单件成品的实际线材总需求：
                        <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                          {(sewingM * 2).toFixed(2)} M × 1.75 = {(sewingM * 2 * 1.75).toFixed(4)} M / 件
                        </code>
                      </li>
                      <li>
                        <strong>第三步（单卷产量换算）</strong>：用整卷缝纫线的标准卷长 L 除以单只产品的耗用长度，得出单卷线可产出的产品数量（即最终用量结果 PCS / 卷）：
                        <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                          {wireL} M / {(sewingM * 2 * 1.75).toFixed(4)} M = {selectedItem.result}
                        </code>
                      </li>
                    </ol>
                  );
                } else if (selectedItem.type === 'bag') {
                  const matchW = String(details['开口宽']).match(/([\d.]+)/);
                  const w = matchW ? parseFloat(matchW[1]) : 0;
                  const matchLen = String(details['长度']).match(/([\d.]+)/);
                  const l = matchLen ? parseFloat(matchLen[1]) : 0;
                  const matchT = String(details['厚度']).match(/([\d.]+)/);
                  const t = matchT ? parseFloat(matchT[1]) : 0;

                  return (
                    <ol className="list-decimal pl-4 space-y-1.5 font-sans">
                      <li>
                        <strong>第一步（几何体积物性折合）</strong>：PE聚乙烯（LDPE）在 20°C 时的基准密度约为 0.00092 G/CM³。因胶袋由双层塑料膜热封而成，其几何公式为：
                        <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                          单层厚度(MM) / 10 = 厚度(CM)
                        </code>
                      </li>
                      <li>
                        <strong>第二步（密度与热切耗损折合）</strong>：工业上简化单只克重公式，引入 0.184 的常数（即 2 × 0.00092 × 100 加上吹膜热熔的固定 2.5% 微量溢边重量损耗系数）：
                        <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                          综合换算系数 = 0.184
                        </code>
                      </li>
                      <li>
                        <strong>第三步（结算重量）</strong>：将各物理参数代入，求得单只防尘胶袋的制造重量：
                        <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                          {w} CM (宽) × {l} CM (长) × {t} MM (厚) × 0.184 = {selectedItem.result.split(' = ')[1] || selectedItem.result}
                        </code>
                      </li>
                    </ol>
                  );
                } else if (selectedItem.type === 'fabric') {
                  const pLen = Number(details.pieceLength) || 0;
                  const pWidth = Number(details.pieceWidth) || 0;
                  const resultY = details.resultY;

                  if (details.materialType === 'regular') {
                    const wInches = Number(details.widthInches) || 0;
                    const fabricWidthCm = wInches * 2.54;
                    const daoCount = Math.floor(fabricWidthCm / pWidth);
                    const singleY = pLen / 91.44;

                    return (
                      <ol className="list-decimal pl-4 space-y-1.5 font-sans">
                        <li>
                          <strong>第一步（片长换算）</strong>：将单片裁片的长度（{pLen} CM）除以 91.44（码CM基准），换算为单件码数：
                          <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                            {pLen} CM / 91.44 = {singleY.toFixed(4)} Yards
                          </code>
                        </li>
                        <li>
                          <strong>第二步（幅宽横向排布）</strong>：布料的标准幅宽为 {wInches} 英寸，乘 2.54 转换为厘米：
                          <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                            {wInches} 寸 × 2.54 = {fabricWidthCm.toFixed(1)} CM
                          </code>
                        </li>
                        <li>
                          <strong>第三步（排刀数计算）</strong>：在布匹宽度方向上，单只裁片宽为 {pWidth} CM，可排布的完整片数（向下取整）：
                          <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                            Math.floor({fabricWidthCm.toFixed(1)} / {pWidth}) = {daoCount} 刀（片）
                          </code>
                        </li>
                        <li>
                          <strong>第四步（分摊计算）</strong>：单件成品的实际采购码量用单片码量除以横排刀数得到：
                          <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                            {singleY.toFixed(4)} Y / {daoCount} 刀 = {resultY} Y
                          </code>
                        </li>
                      </ol>
                    );
                  } else {
                    const singleY = pLen / 91.44;
                    const maxStrips = Math.floor(60 / singleY);

                    return (
                      <ol className="list-decimal pl-4 space-y-1.5 font-sans">
                        <li>
                          <strong>第一步（片长换算）</strong>：将裁片长度CM换算为单条码数：
                          <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                            {pLen} CM / 91.44 = {singleY.toFixed(4)} Yards / 条
                          </code>
                        </li>
                        <li>
                          <strong>第二步（一整卷可切条数）</strong>：一卷 PVC 夹网布标准物理规格为 60 码。一整卷可切出：
                          <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                            Math.floor(60 / {singleY.toFixed(4)}) = {maxStrips} 条
                          </code>
                        </li>
                        <li>
                          <strong>第三步（添加卷尾端部损耗）</strong>：按一卷的切出数反推订购码数，并加上整卷 1 码的剪裁与拉伸废料损耗补偿：
                          <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                            ({maxStrips} 条 × {singleY.toFixed(4)} Y) + 1 Y = {resultY} Y
                          </code>
                        </li>
                      </ol>
                    );
                  }
                } else if (selectedItem.type === 'pipe') {
                  const L_req = Number(details.needLength) || 0;
                  const isLaser = details.isLaser === 1;
                  const cutLoss = isLaser ? 2 : 3;
                  const endLoss = isLaser ? (L_req <= 1000 ? 50 : 70) : 30;
                  const singleActualLength = L_req + cutLoss;
                  const initialN = Math.floor(6000 / singleActualLength);
                  const initialTotalLength = (singleActualLength * initialN) + endLoss;
                  const isRecalculated = initialTotalLength > 6000;
                  const finalN = Number(details.finalN) || 0;
                  const finalSafeLength = Number(details.finalSafeLength) || 0;

                  return (
                    <ol className="list-decimal pl-4 space-y-1.5 font-sans">
                      <li>
                        <strong>第一步（单次切割锯缝计算）</strong>：计算单根管件锯缝/激光切割割口损耗：
                        <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                          {L_req} MM + {cutLoss} MM (割损) = {singleActualLength} MM / 根
                        </code>
                      </li>
                      <li>
                        <strong>第二步（未计端损的预切根数）</strong>：一根标准 6000 MM 原钢管在理想状态下最多可以切出的总数量（向下取整）：
                        <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                          Math.floor(6000 / {singleActualLength}) = {initialN} 根
                        </code>
                      </li>
                      <li>
                        <strong>第三步（端损极限红线校验）</strong>：计算割出该数量后，加上夹具固定端（两头共 {endLoss} MM）所需的最小原材料长度：
                        <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                          ({singleActualLength} MM × {initialN} 根) + {endLoss} MM (端损) = {initialTotalLength} MM
                        </code>
                      </li>
                      <li>
                        <strong>第四步（安全自检触发判定）</strong>：
                        {isRecalculated ? (
                          <span className="text-red-700 block mt-0.5 font-bold">
                            ⚠️ 超出限界：初始方案总长 {initialTotalLength} MM 已超出一根原材 6000 MM 极限。系统自动执行安全回退（N - 1），强制保留端损卡夹区。最终可切根数 = {initialN} - 1 = {finalN} 根。
                          </span>
                        ) : (
                          <span className="text-emerald-700 block mt-0.5 font-bold">
                            ✓ 符合阀值：初始总长 {initialTotalLength} MM 小于或等于 6000 MM。无需回退，最终可切根数 = {finalN} 根。
                          </span>
                        )}
                      </li>
                      <li>
                        <strong>第五步（结算原管物理长度）</strong>：得出可以安全生产的单根原管实际最小采购规格：
                        <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                          ({singleActualLength} MM × {finalN} 根) + {endLoss} MM (端损) = {finalSafeLength} MM
                        </code>
                      </li>
                    </ol>
                  );
                } else if (selectedItem.type === 'accessory') {
                  const details = selectedItem.details || {};
                  if (details.category === 'epe_foam') {
                    const matchText = selectedItem.inputDescription || '';
                    const parsedMatches = matchText.match(/裁片\s*([\d.]+)\s*x\s*([\d.]+)\s*CM/);
                    const L_cm = parsedMatches ? parseFloat(parsedMatches[1]) : 0;
                    const W_cm = parsedMatches ? parseFloat(parsedMatches[2]) : 0;
                    
                    return (
                      <ol className="list-decimal pl-4 space-y-1.5 font-sans">
                        <li>
                          <strong>第一步（有效条数排版）</strong>：珍珠棉卷宽度方向每 10 CM 作为一个标准分割排布条。宽度 {W_cm} CM 可分割为：
                          <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                            Math.floor({W_cm} / 10) = {Math.floor(W_cm / 10)} 条（宽度方向横排数）
                          </code>
                        </li>
                        <li>
                          <strong>第二步（单件用量折算）</strong>：裁片长度（{L_cm} CM）分摊在可用条数与宽幅上：
                          <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                            用量(Y) = 长度(CM) / 宽幅(CM) / 条数 = {details.resultVal} Y
                          </code>
                        </li>
                      </ol>
                    );
                  } else {
                    return (
                      <div className="bg-white/30 border border-editorial-dark/5 p-3 font-mono text-[11px] leading-relaxed">
                        <p className="font-bold mb-1">✓ 无分型排刀损耗 (实裁核算)</p>
                        <p className="text-editorial-muted">
                          此材料大类（{selectedItem.materialName}）采用单件物理长度到基准生产单位（如 Y 或 KG）的绝对映射公式，工艺损耗已预先在生产加工单中作为批次消耗处理：
                        </p>
                        <code className="block mt-1 bg-white/50 p-1 border border-editorial-dark/5">
                          公式: {selectedItem.formulaUsed}
                        </code>
                      </div>
                    );
                  }
                } else if (selectedItem.type === 'package') {
                  const details = selectedItem.details || {};
                  if (details.subType === 'outer_box') {
                    return (
                      <ol className="list-decimal pl-4 space-y-1.5 font-sans">
                        <li>
                          <strong>第一步（防震间隙与纸板厚度补偿）</strong>：实物尺寸长宽高各增加 1.5 CM 进行上溢补偿，计算设计外纸箱尺寸。
                        </li>
                        <li>
                          <strong>第二步（均摊折算）</strong>：所得成品长宽高尺寸即为向供应商下单的标准纸箱规格：
                          <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                            1 个标准尺寸纸皮箱 = 可装成品 1 箱（均摊用量为：1 / 装箱数量）
                          </code>
                        </li>
                      </ol>
                    );
                  } else {
                    return (
                      <ol className="list-decimal pl-4 space-y-1.5 font-sans">
                        <li>
                          <strong>第一步（隔板总数统计）</strong>：汇总所需要的内格纸隔板或者泡沫垫板总数。
                        </li>
                        <li>
                          <strong>第二步（全单成品分摊）</strong>：将其平均分摊到成品中：
                          <code className="font-mono bg-white/40 px-1 border border-editorial-dark/5 block mt-0.5">
                            单件分配 = 总隔板数 / 订单总数量 = {details.resultVal} 张/个
                          </code>
                        </li>
                      </ol>
                    );
                  }
                }
                return <p>代入公式核算完成</p>;
              })()}
            </div>
          </div>
          
          {/* Form copy and PDF export button inside details panel */}
          <div className="pt-2 flex flex-col sm:flex-row gap-2">
            <button
              onClick={() => {
                const report = `物料类型：${selectedItem.materialName}\n核心参数：${selectedItem.inputDescription}\n运算公式：${selectedItem.formulaUsed}\n计算结果：${selectedItem.result}${selectedItem.note ? `\n备注说明：${selectedItem.note}` : ''}\n(制造业精密算法中枢生成)`;
                navigator.clipboard.writeText(report);
                setCopiedId(selectedItem.id);
                setTimeout(() => setCopiedId(null), 2000);
              }}
              className="flex-1 text-xs font-bold text-editorial-bg bg-editorial-dark hover:bg-editorial-dark/90 py-2.5 rounded-none transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider font-mono"
            >
              {copiedId === selectedItem.id ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" /> 已复制分析报告
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" /> 复制分析报告
                </>
              )}
            </button>

            <button
              onClick={() => handleExportPDF(selectedItem)}
              disabled={exportingPDFId === selectedItem.id}
              className="flex-1 text-xs font-bold text-editorial-dark border border-editorial-dark/45 hover:bg-editorial-dark hover:text-editorial-bg py-2.5 rounded-none transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider font-mono disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {exportingPDFId === selectedItem.id ? (
                <>
                  <span className="inline-block animate-spin mr-1">⌛</span> 正在编译 PDF...
                </>
              ) : (
                <>
                  <Printer className="w-4 h-4 text-editorial-accent" /> 导出 PDF 生产确认单
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
