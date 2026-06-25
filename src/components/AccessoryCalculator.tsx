import React, { useState, useEffect } from 'react';
import { FileText, Info, Save, Check, Copy } from 'lucide-react';
import { calcAccessoryVelcro, calcAccessoryElastic, calcAccessoryMesh, calcAccessoryEpe, calcAccessoryElasticTape, calcAccessoryPpYarn } from '../lib/calc';
import { CalculationHistoryItem } from '../types';

interface AccessoryCalculatorProps {
  onSaveHistory: (item: Omit<CalculationHistoryItem, 'id' | 'timestamp'>) => void;
  initialData?: {
    category?: 'velcro_webbing' | 'elastic_cord' | 'mesh_sheet' | 'epe_foam' | 'elastic_tape' | 'pp_yarn';
    lengthCm?: string;
    weightPerYard?: string;
    singleWeightG?: string;
    quantityPcs?: string;
    pieceLengthCm?: string;
    pieceWidthCm?: string;
    widthInches?: string;
    rawText?: string;
  };
}

type CategoryType = 'velcro_webbing' | 'elastic_cord' | 'mesh_sheet' | 'epe_foam' | 'elastic_tape' | 'pp_yarn';

export const AccessoryCalculator: React.FC<AccessoryCalculatorProps> = ({
  onSaveHistory,
  initialData,
}) => {
  const [category, setCategory] = useState<CategoryType>('velcro_webbing');
  
  // States for Velcro & Webbing (常规织物: 魔术贴/织带)
  const [lengthCm, setLengthCm] = useState('');

  // States for Elastic Cord (橡筋绳)
  const [elasticLengthCm, setElasticLengthCm] = useState('');
  const [weightPerYard, setWeightPerYard] = useState('');

  // States for Knotless Mesh Sheet (无结网片)
  const [singleWeightG, setSingleWeightG] = useState('');
  const [quantityPcs, setQuantityPcs] = useState('');

  // States for EPE Foam (珍珠棉)
  const [pieceLengthCm, setPieceLengthCm] = useState('');
  const [pieceWidthCm, setPieceWidthCm] = useState('');
  const [widthInches, setWidthInches] = useState('40'); // Default standard width for EPE foam (e.g. 40")

  // States for Elastic Tape (松紧带)
  const [elasticTapeLengthCm, setElasticTapeLengthCm] = useState('');
  const [elasticTapeWidthCm, setElasticTapeWidthCm] = useState('');
  const [elasticTapeFirstStageQty, setElasticTapeFirstStageQty] = useState('1');

  // States for PP Yarn (PP纱)
  const [ppYarnWeightKg, setPpYarnWeightKg] = useState('');

  const [copied, setCopied] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [note, setNote] = useState('');

  // Batch Mode states
  const [calcMode, setCalcMode] = useState<'single' | 'batch'>('single');
  const [batchText, setBatchText] = useState<string>('');

  // Sync initialData if routed by SmartRouter
  useEffect(() => {
    if (initialData) {
      if (initialData.category) {
        setCategory(initialData.category);
        if (initialData.category === 'elastic_tape') {
          if (initialData.lengthCm) setElasticTapeLengthCm(initialData.lengthCm);
          if (initialData.pieceWidthCm) setElasticTapeWidthCm(initialData.pieceWidthCm);
        } else if (initialData.category === 'pp_yarn') {
          if (initialData.singleWeightG) setPpYarnWeightKg(initialData.singleWeightG);
        }
      }
      if (initialData.lengthCm) {
        setLengthCm(initialData.lengthCm);
        setElasticLengthCm(initialData.lengthCm);
      }
      if (initialData.weightPerYard) setWeightPerYard(initialData.weightPerYard);
      if (initialData.singleWeightG) setSingleWeightG(initialData.singleWeightG);
      if (initialData.quantityPcs) setQuantityPcs(initialData.quantityPcs);
      if (initialData.pieceLengthCm) setPieceLengthCm(initialData.pieceLengthCm);
      if (initialData.pieceWidthCm) setPieceWidthCm(initialData.pieceWidthCm);
      if (initialData.widthInches) setWidthInches(initialData.widthInches);
      setIsSaved(false);
    }
  }, [initialData]);

  // Reset save state on change
  useEffect(() => {
    setIsSaved(false);
  }, [
    category,
    lengthCm,
    elasticLengthCm,
    weightPerYard,
    singleWeightG,
    quantityPcs,
    pieceLengthCm,
    pieceWidthCm,
    widthInches,
    elasticTapeLengthCm,
    elasticTapeWidthCm,
    elasticTapeFirstStageQty,
    ppYarnWeightKg,
  ]);

  // Calculations
  let warning = '';
  let reportText = '';
  let formulaStr = '';
  let paramsStr = '';
  let detailSummary = '';
  let resultVal = '0.0000';
  let resultUnit = '';
  let materialName = '';

  if (category === 'velcro_webbing') {
    materialName = '辅料 / 魔术贴与织带';
    const isLenValid = !isNaN(parseFloat(lengthCm)) && parseFloat(lengthCm) > 0;
    if (!lengthCm) {
      warning = '请输入魔术贴/织带的成品长度 (CM)';
    } else if (!isLenValid) {
      warning = '请输入合法的成品长度数值';
    } else {
      const L = parseFloat(lengthCm);
      const res = calcAccessoryVelcro(L);
      if (res.ok === false) {
        warning = res.reason;
      } else {
        resultVal = res.yards.toFixed(4);
        resultUnit = 'Y';
        formulaStr = '用量(Y) = 长度(CM) / 91.44';
        paramsStr = `${L} / 91.44 = ${resultVal} Y`;
        detailSummary = `魔术贴/织带 / 需求长 ${L} CM / 折合码数 ${resultVal} Y`;
      }
    }
  } else if (category === 'elastic_cord') {
    materialName = '辅料 / 橡筋绳';
    const isLenValid = !isNaN(parseFloat(elasticLengthCm)) && parseFloat(elasticLengthCm) > 0;
    const isWeightValid = !isNaN(parseFloat(weightPerYard)) && parseFloat(weightPerYard) > 0;
    if (!elasticLengthCm || !weightPerYard) {
      warning = '请输入橡筋绳的需求长度与每码克重';
    } else if (!isLenValid || !isWeightValid) {
      warning = '请输入合法的长度和克重数值';
    } else {
      const L = parseFloat(elasticLengthCm);
      const W = parseFloat(weightPerYard);
      const res = calcAccessoryElastic(L, W);
      if (res.ok === false) {
        warning = res.reason;
      } else {
        resultVal = res.kg.toFixed(6);
        resultUnit = 'KG';
        formulaStr = '用量(KG) = (长度(CM) / 100) * 每码克重(G/Y) / 1000';
        paramsStr = `(${L} / 100) * ${W} / 1000 = ${resultVal} KG`;
        detailSummary = `橡筋绳 / 长度 ${L} CM / 每码 ${W} G / 重量折合 ${resultVal} KG`;
      }
    }
  } else if (category === 'mesh_sheet') {
    materialName = '辅料 / 无结网片';
    const isWeightValid = !isNaN(parseFloat(singleWeightG)) && parseFloat(singleWeightG) > 0;
    const isQtyValid = !isNaN(parseFloat(quantityPcs)) && parseInt(quantityPcs) > 0;
    if (!singleWeightG || !quantityPcs) {
      warning = '请输入无结网片的单件克重与计划数量';
    } else if (!isWeightValid || !isQtyValid) {
      warning = '请输入合法的克重和数量';
    } else {
      const W = parseFloat(singleWeightG);
      const Q = parseInt(quantityPcs);
      const res = calcAccessoryMesh(W, Q);
      if (res.ok === false) {
        warning = res.reason;
      } else {
        resultVal = res.kg.toFixed(3);
        resultUnit = 'KG';
        formulaStr = '用量(KG) = 单件克重(G) * 数量(PCS) / 1000';
        paramsStr = `${W} * ${Q} / 1000 = ${resultVal} KG`;
        detailSummary = `无结网片 / 单个 ${W} G / 批次 ${Q} 只 / 总重量 ${resultVal} KG`;
      }
    }
  } else if (category === 'epe_foam') {
    materialName = '辅料 / 珍珠棉';
    const isLenValid = !isNaN(parseFloat(pieceLengthCm)) && parseFloat(pieceLengthCm) > 0;
    const isWidthValid = !isNaN(parseFloat(pieceWidthCm)) && parseFloat(pieceWidthCm) > 0;
    const isWidthInchesValid = !isNaN(parseFloat(widthInches)) && parseFloat(widthInches) > 0;
    
    if (!pieceLengthCm || !pieceWidthCm || !widthInches) {
      warning = '请输入珍珠棉裁片的长宽及宽幅参数';
    } else if (!isLenValid || !isWidthValid || !isWidthInchesValid) {
      warning = '请输入合法的正数物理参数';
    } else {
      const L_cm = parseFloat(pieceLengthCm);
      const W_cm = parseFloat(pieceWidthCm);
      const width_in = parseFloat(widthInches);

      const res = calcAccessoryEpe(L_cm, W_cm, width_in);
      if (res.ok === false) {
        warning = res.reason;
      } else {
        resultVal = res.yards.toFixed(4);
        resultUnit = 'Y';
        formulaStr = '用量(Y) = 裁片长(CM) / (宽幅(寸) * 2.54) / Math.floor(裁片宽(CM) / 10)';
        paramsStr = `${L_cm} / (${width_in} * 2.54) / Math.floor(${W_cm} / 10) = ${L_cm} / ${(width_in * 2.54).toFixed(2)} / ${res.strips} = ${resultVal} Y`;
        detailSummary = `珍珠棉 / 裁片 ${L_cm}x${W_cm} CM / 宽幅 ${width_in}寸 / 排 ${res.strips}条 / 用料 ${resultVal} Y`;
      }
    }
  } else if (category === 'elastic_tape') {
    materialName = '辅料 / 松紧带';
    const isLenValid = !isNaN(parseFloat(elasticTapeLengthCm)) && parseFloat(elasticTapeLengthCm) > 0;
    const isWidthValid = !isNaN(parseFloat(elasticTapeWidthCm)) && parseFloat(elasticTapeWidthCm) > 0;
    const isFirstStageValid = !isNaN(parseFloat(elasticTapeFirstStageQty)) && parseFloat(elasticTapeFirstStageQty) > 0;

    if (!elasticTapeLengthCm || !elasticTapeWidthCm) {
      warning = '请输入松紧带的成品长度与宽度';
    } else if (!isLenValid || !isWidthValid || !isFirstStageValid) {
      warning = '请输入合法的长度、宽度与首阶用量数值';
    } else {
      const L = parseFloat(elasticTapeLengthCm);
      const W = parseFloat(elasticTapeWidthCm);
      const qty = parseFloat(elasticTapeFirstStageQty || '1');
      const res = calcAccessoryElasticTape(L, W, qty);
      if (res.ok === false) {
        warning = res.reason;
      } else {
        resultVal = res.yards.toFixed(4);
        resultUnit = 'Y';
        formulaStr = '松紧带用量(Y) = Math.max(长度CM, 宽度CM) ÷ 91.44 × 第一阶用量';
        paramsStr = `Math.max(${L}, ${W}) / 91.44 * ${qty} = ${res.baseCm} / 91.44 * ${qty} = ${resultVal} Y`;
        detailSummary = `松紧带 / 松紧带规格: ${L}×${W} CM，第一阶用量 ${qty} / 大数 ${res.baseCm}CM / 用料 ${resultVal} Y`;
      }
    }
  } else if (category === 'pp_yarn') {
    materialName = '辅料 / PP纱';
    const isWeightValid = !isNaN(parseFloat(ppYarnWeightKg)) && parseFloat(ppYarnWeightKg) > 0;

    if (!ppYarnWeightKg) {
      warning = '请输入PP纱的重量 (KG)';
    } else if (!isWeightValid) {
      warning = '请输入合法的重量数值';
    } else {
      const kg = parseFloat(ppYarnWeightKg);
      const res = calcAccessoryPpYarn(kg);
      if (res.ok === false) {
        warning = res.reason;
      } else {
        resultVal = res.tons.toFixed(4);
        resultUnit = 'T';
        formulaStr = 'PP纱用量(T) = 重量(KG) ÷ 1000';
        paramsStr = `${kg} / 1000 = ${resultVal} T`;
        detailSummary = `PP纱 / PP纱重量: ${kg} KG / 重量 ${kg}KG / 用料 ${resultVal} T`;
      }
    }
  }

  // Generate output report text
  if (!warning) {
    reportText = `物料类型：${materialName}\n核心参数：${detailSummary.split(' / ')[1]}\n计算结果：最终用量为 ${resultVal} ${resultUnit}`;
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
      type: 'accessory',
      materialName,
      inputDescription: detailSummary.split(' / ')[1] || '无详细参数',
      formulaUsed: formulaStr,
      result: `${resultVal} ${resultUnit}`,
      details: {
        category,
        resultVal,
        resultUnit,
      },
      note: note.trim() || undefined,
    });
    setNote('');
    setIsSaved(true);
  };

  // Batch Parser Engine for Accessories
  const parseBatchLines = () => {
    const lines = batchText.split('\n');
    const parsedList = lines.map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return null;

      const parts = trimmed.split(/[,\uff0c\t]+/).map(s => s.trim());
      
      if (category === 'velcro_webbing') {
        const lenStr = parts[0] || '';
        const lineNote = parts[1] || '';
        const len = parseFloat(lenStr);
        const isValid = !isNaN(len) && len > 0;

        if (!lenStr) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '缺少长度参数' };
        }
        if (!isValid) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '长度格式错误，需大于0' };
        }

        const res = calcAccessoryVelcro(len);
        if (res.ok === false) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: res.reason };
        }
        const rVal = res.yards.toFixed(4);
        
        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: true,
          materialName: '辅料 / 魔术贴与织带',
          inputDescription: `需求长 ${len} CM`,
          formulaUsed: '用量(Y) = 长度(CM) / 91.44',
          result: `${rVal} Y`,
          details: { category, resultVal: rVal, resultUnit: 'Y' },
          note: lineNote,
        };
      } else if (category === 'elastic_cord') {
        const lenStr = parts[0] || '';
        const weightStr = parts[1] || '';
        const lineNote = parts[2] || '';
        
        const len = parseFloat(lenStr);
        const weight = parseFloat(weightStr);
        const isLenValid = !isNaN(len) && len > 0;
        const isWeightValid = !isNaN(weight) && weight > 0;

        if (!lenStr || !weightStr) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '缺少参数，需提供 [长度, 每码克重]' };
        }
        if (!isLenValid || !isWeightValid) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '数值必须为大于0的正数' };
        }

        const res = calcAccessoryElastic(len, weight);
        if (res.ok === false) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: res.reason };
        }
        const rVal = res.kg.toFixed(6);

        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: true,
          materialName: '辅料 / 橡筋绳',
          inputDescription: `长度 ${len} CM | 每码 ${weight} G`,
          formulaUsed: '用量(KG) = (长度(CM) / 100) * 每码克重(G/Y) / 1000',
          result: `${rVal} KG`,
          details: { category, resultVal: rVal, resultUnit: 'KG' },
          note: lineNote,
        };
      } else if (category === 'mesh_sheet') {
        const weightStr = parts[0] || '';
        const qtyStr = parts[1] || '';
        const lineNote = parts[2] || '';

        const weight = parseFloat(weightStr);
        const qty = parseInt(qtyStr);
        const isWeightValid = !isNaN(weight) && weight > 0;
        const isQtyValid = !isNaN(qty) && qty > 0;

        if (!weightStr || !qtyStr) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '缺少参数，需提供 [单件克重, 投产数量]' };
        }
        if (!isWeightValid || !isQtyValid) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '数值格式错误，克重及数量需大于0' };
        }

        const res = calcAccessoryMesh(weight, qty);
        if (res.ok === false) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: res.reason };
        }
        const rVal = res.kg.toFixed(3);

        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: true,
          materialName: '辅料 / 无结网片',
          inputDescription: `单个 ${weight} G | 批次 ${qty} 只`,
          formulaUsed: '用量(KG) = 单件克重(G) * 数量(PCS) / 1000',
          result: `${rVal} KG`,
          details: { category, resultVal: rVal, resultUnit: 'KG' },
          note: lineNote,
        };
      } else if (category === 'epe_foam') {
        const lenStr = parts[0] || '';
        const widthStr = parts[1] || '';
        const inchesStr = parts[2] || '40';
        const lineNote = parts[3] || '';

        const len = parseFloat(lenStr);
        const w = parseFloat(widthStr);
        const inches = parseFloat(inchesStr);

        const isLenValid = !isNaN(len) && len > 0;
        const isWidthValid = !isNaN(w) && w > 0;
        const isInchesValid = !isNaN(inches) && inches > 0;

        if (!lenStr || !widthStr) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '缺少参数，需提供 [裁片长, 裁片宽]' };
        }
        if (!isLenValid || !isWidthValid || !isInchesValid) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '参数需为大于0的正数' };
        }

        const res = calcAccessoryEpe(len, w, inches);
        if (res.ok === false) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: res.reason };
        }
        const rVal = res.yards.toFixed(4);

        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: true,
          materialName: '辅料 / 珍珠棉',
          inputDescription: `裁片 ${len}x${w} CM | 宽幅 ${inches}寸 | 排 ${res.strips}条`,
          formulaUsed: '用量(Y) = 裁片长(CM) / (宽幅(寸) * 2.54) / Math.floor(裁片宽(CM) / 10)',
          result: `${rVal} Y`,
          details: { category, resultVal: rVal, resultUnit: 'Y' },
          note: lineNote,
        };
      } else if (category === 'elastic_tape') {
        const lenStr = parts[0] || '';
        const widthStr = parts[1] || '';
        const qtyStr = parts[2] || '1';
        const lineNote = parts[3] || '';

        const len = parseFloat(lenStr);
        const w = parseFloat(widthStr);
        const qty = parseFloat(qtyStr);

        const isLenValid = !isNaN(len) && len > 0;
        const isWidthValid = !isNaN(w) && w > 0;
        const isQtyValid = !isNaN(qty) && qty > 0;

        if (!lenStr || !widthStr) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '缺少参数，需提供 [长度, 宽度]' };
        }
        if (!isLenValid || !isWidthValid || !isQtyValid) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '参数需为大于0的正数' };
        }

        const res = calcAccessoryElasticTape(len, w, qty);
        if (res.ok === false) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: res.reason };
        }
        const rVal = res.yards.toFixed(4);

        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: true,
          materialName: '辅料 / 松紧带',
          inputDescription: `松紧带规格: ${len}×${w} CM，第一阶用量 ${qty}`,
          formulaUsed: '松紧带用量(Y) = Math.max(长度CM, 宽度CM) ÷ 91.44 × 第一阶用量',
          result: `${rVal} Y`,
          details: { category, resultVal: rVal, resultUnit: 'Y' },
          note: lineNote,
        };
      } else if (category === 'pp_yarn') {
        const weightStr = parts[0] || '';
        const lineNote = parts[1] || '';

        const weight = parseFloat(weightStr);
        const isWeightValid = !isNaN(weight) && weight > 0;

        if (!weightStr) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '缺少重量参数' };
        }
        if (!isWeightValid) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: '重量格式错误，需大于0' };
        }

        const res = calcAccessoryPpYarn(weight);
        if (res.ok === false) {
          return { lineNo: idx + 1, raw: trimmed, isValid: false, error: res.reason };
        }
        const rVal = res.tons.toFixed(4);

        return {
          lineNo: idx + 1,
          raw: trimmed,
          isValid: true,
          materialName: '辅料 / PP纱',
          inputDescription: `PP纱重量: ${weight} KG`,
          formulaUsed: 'PP纱用量(T) = 重量(KG) ÷ 1000',
          result: `${rVal} T`,
          details: { category, resultVal: rVal, resultUnit: 'T' },
          note: lineNote,
        };
      }

      return null;
    });

    return parsedList.filter((item): item is NonNullable<typeof item> => item !== null);
  };

  const batchItems = parseBatchLines();
  const validBatchItems = batchItems.filter(item => item.isValid);

  const handleSaveBatchToHistory = () => {
    if (validBatchItems.length === 0) return;
    validBatchItems.forEach((item) => {
      onSaveHistory({
        type: 'accessory',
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

  const loadPreset = (cat: CategoryType, params: { [key: string]: string }) => {
    setCategory(cat);
    if (cat === 'velcro_webbing') {
      setLengthCm(params.lengthCm || '');
    } else if (cat === 'elastic_cord') {
      setElasticLengthCm(params.lengthCm || '');
      setWeightPerYard(params.weightPerYard || '');
    } else if (cat === 'mesh_sheet') {
      setSingleWeightG(params.singleWeightG || '');
      setQuantityPcs(params.quantityPcs || '');
    } else if (cat === 'epe_foam') {
      setPieceLengthCm(params.pieceLengthCm || '');
      setPieceWidthCm(params.pieceWidthCm || '');
      setWidthInches(params.widthInches || '40');
    } else if (cat === 'elastic_tape') {
      setElasticTapeLengthCm(params.lengthCm || '');
      setElasticTapeWidthCm(params.pieceWidthCm || '');
      setElasticTapeFirstStageQty(params.firstStageQty || '1');
    } else if (cat === 'pp_yarn') {
      setPpYarnWeightKg(params.weightKg || '');
    }
  };

  return (
    <div id="accessory-calculator" className="bg-white/40 border border-editorial-dark/15 rounded-none overflow-hidden transition-all duration-300">
      {/* Title block */}
      <div className="bg-editorial-dark text-editorial-bg px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">🎗️</span>
          <div>
            <h3 className="font-serif font-medium text-base leading-tight text-editorial-bg">模块5：辅料用量核算</h3>
            <p className="text-[10px] uppercase tracking-widest text-editorial-bg/70 mt-0.5">工规级魔术贴/织带/橡筋绳/珍珠棉与网片多能计算</p>
          </div>
        </div>
        <span className="text-[10px] font-mono tracking-wider bg-white/10 text-editorial-bg px-2 py-0.5 rounded-none uppercase">
          ACCESSORIES_CALC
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

              {/* Category selection */}
              <div>
                <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                  1. 辅料品类选择
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryType)}
                  className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:border-editorial-dark font-sans"
                >
                  <option value="velcro_webbing">常规织物 (魔术贴 / 织带)</option>
                  <option value="elastic_tape">松紧带 (大数除以91.44)</option>
                  <option value="elastic_cord">橡筋绳 (重量折合克重)</option>
                  <option value="mesh_sheet">无结网片 (单片批重量)</option>
                  <option value="epe_foam">珍珠棉 (裁片条数排刀)</option>
                  <option value="pp_yarn">PP纱 (重量折合吨数)</option>
                </select>
              </div>

              {/* Dynamic input fields depending on chosen category */}
              {category === 'velcro_webbing' && (
                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                    2. 成品需求长度 (CM)
                  </label>
                  <input
                    id="velcro-length"
                    type="text"
                    value={lengthCm}
                    onChange={(e) => setLengthCm(e.target.value)}
                    placeholder="请输入单条所需长度（CM），如 25..."
                    className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                  />
                </div>
              )}

              {category === 'elastic_tape' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                        2. 长度 (CM)
                      </label>
                      <input
                        id="elastic-tape-length"
                        type="text"
                        value={elasticTapeLengthCm}
                        onChange={(e) => setElasticTapeLengthCm(e.target.value)}
                        placeholder="例：22"
                        className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                        3. 宽度 (CM)
                      </label>
                      <input
                        id="elastic-tape-width"
                        type="text"
                        value={elasticTapeWidthCm}
                        onChange={(e) => setElasticTapeWidthCm(e.target.value)}
                        placeholder="例：2.54"
                        className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                      4. 第一阶用量
                    </label>
                    <input
                      id="elastic-tape-first-qty"
                      type="text"
                      value={elasticTapeFirstStageQty}
                      onChange={(e) => setElasticTapeFirstStageQty(e.target.value)}
                      placeholder="默认 1，按样品实际填写"
                      className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none font-mono"
                    />
                  </div>
                  <p className="text-[11px] text-editorial-muted leading-relaxed font-serif bg-[#EBEBE8]/20 p-2 border border-editorial-dark/5">
                    * 说明：松紧带用量按长度和宽度中的大数 ÷ 91.44 × 第一阶用量换算为码数(Y)。
                  </p>
                </div>
              )}

              {category === 'pp_yarn' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                      2. PP纱重量 (KG)
                    </label>
                    <input
                      id="pp-yarn-weight"
                      type="text"
                      value={ppYarnWeightKg}
                      onChange={(e) => setPpYarnWeightKg(e.target.value)}
                      placeholder="例：13"
                      className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                    />
                  </div>
                  <p className="text-[11px] text-editorial-muted leading-relaxed font-serif bg-[#EBEBE8]/20 p-2 border border-editorial-dark/5">
                    * 说明：PP纱用量按 KG ÷ 1000 换算为吨（T）。
                  </p>
                </div>
              )}

              {category === 'elastic_cord' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                      2. 需求长度 (CM)
                    </label>
                    <input
                      id="elastic-length"
                      type="text"
                      value={elasticLengthCm}
                      onChange={(e) => setElasticLengthCm(e.target.value)}
                      placeholder="请输入成品长度（CM），如 150..."
                      className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                      3. 每码标定克重 (G/Y)
                    </label>
                    <input
                      id="elastic-weight"
                      type="text"
                      value={weightPerYard}
                      onChange={(e) => setWeightPerYard(e.target.value)}
                      placeholder="每码的重量克数，如 4.5..."
                      className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                    />
                  </div>
                </div>
              )}

              {category === 'mesh_sheet' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                      2. 单只标定重量 (G)
                    </label>
                    <input
                      id="mesh-weight"
                      type="text"
                      value={singleWeightG}
                      onChange={(e) => setSingleWeightG(e.target.value)}
                      placeholder="单只网片净重，如 18.2..."
                      className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                      3. 投产计划数量 (PCS)
                    </label>
                    <input
                      id="mesh-qty"
                      type="text"
                      value={quantityPcs}
                      onChange={(e) => setQuantityPcs(e.target.value)}
                      placeholder="采购订单投产数量，如 1000..."
                      className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all font-mono"
                    />
                  </div>
                </div>
              )}

              {category === 'epe_foam' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                        2. 裁片长度 (CM)
                      </label>
                      <input
                        id="foam-length"
                        type="text"
                        value={pieceLengthCm}
                        onChange={(e) => setPieceLengthCm(e.target.value)}
                        placeholder="裁片长"
                        className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                        3. 裁片宽度 (CM)
                      </label>
                      <input
                        id="foam-width"
                        type="text"
                        value={pieceWidthCm}
                        onChange={(e) => setPieceWidthCm(e.target.value)}
                        placeholder="裁片宽"
                        className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                      4. 珍珠棉幅宽 (Inches)
                    </label>
                    <input
                      id="foam-inches"
                      type="text"
                      value={widthInches}
                      onChange={(e) => setWidthInches(e.target.value)}
                      placeholder="珍珠棉整备宽幅，如 40..."
                      className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Quick presets */}
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-editorial-muted block mb-1">常用辅料规格预设:</span>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => loadPreset('elastic_tape', { lengthCm: '22', pieceWidthCm: '2.54', firstStageQty: '1' })}
                    className="text-[11px] bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                  >
                    🎗️ 松紧带 (22x2.54cm, 用量1)
                  </button>
                  <button
                    type="button"
                    onClick={() => loadPreset('pp_yarn', { weightKg: '13' })}
                    className="text-[11px] bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                  >
                    🧵 PP纱 (13KG)
                  </button>
                  <button
                    type="button"
                    onClick={() => loadPreset('velcro_webbing', { lengthCm: '30' })}
                    className="text-[11px] bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                  >
                    🎗️ 魔术贴 (30cm)
                  </button>
                  <button
                    type="button"
                    onClick={() => loadPreset('elastic_cord', { lengthCm: '180', weightPerYard: '5.2' })}
                    className="text-[11px] bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                  >
                    🎗️ 橡筋绳 (1.8m, 5.2g/Y)
                  </button>
                  <button
                    type="button"
                    onClick={() => loadPreset('mesh_sheet', { singleWeightG: '24.5', quantityPcs: '500' })}
                    className="text-[11px] bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                  >
                    🕸️ 侧袋网片 (500张, 24.5g)
                  </button>
                  <button
                    type="button"
                    onClick={() => loadPreset('epe_foam', { pieceLengthCm: '60', pieceWidthCm: '35', widthInches: '40' })}
                    className="text-[11px] bg-[#EBEBE8]/50 hover:bg-editorial-dark hover:text-editorial-bg text-editorial-dark border border-editorial-dark/20 px-2 py-0.5 rounded-none font-sans transition-colors cursor-pointer"
                  >
                    🧊 背板珍珠棉 (60x35cm, 40")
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
                  id="accessory-input-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="例：背负系统高弹橡筋 / 2号车间裁剪..."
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
                  <h4 className="text-xs uppercase tracking-widest font-bold text-editorial-dark mb-1">等待辅料参数输入</h4>
                  <p className="text-xs text-editorial-muted max-w-xs leading-relaxed font-serif">
                    {warning}。选择对应品类的辅料并设定尺寸、克重等参数后，系统将依精密工业标准换算。
                  </p>
                </div>
              ) : (
                <div className="space-y-4 h-full flex flex-col justify-between">
                  {/* Output Report Panel */}
                  <div className="bg-editorial-dark text-editorial-bg rounded-none p-5 space-y-4 border border-editorial-dark">
                    <div className="flex justify-between items-center border-b border-editorial-bg/10 pb-2.5">
                      <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-editorial-bg/60 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        辅料规格裁分核算报告
                      </span>
                      <span className="text-[10px] font-mono text-editorial-bg bg-white/10 px-2 py-0.5 rounded-none">
                        ACCESSORIES_OK
                      </span>
                    </div>

                    {/* Formula details */}
                    <div className="space-y-3">
                      <div className="text-xs">
                        <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block mb-1">工业核算公式:</span>
                        <code className="block bg-black/30 text-editorial-bg/90 px-3 py-1.5 rounded-none text-xs font-mono break-all whitespace-pre-wrap">
                          {formulaStr}
                        </code>
                      </div>
                      <div className="text-xs">
                        <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block mb-1">参数带入与过程:</span>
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
                        <span className="text-[10px] uppercase tracking-widest text-editorial-bg/50 block">最终核准备料量:</span>
                        <div className="flex items-baseline mt-1">
                          <span className="text-5xl md:text-6xl font-normal font-serif text-editorial-bg tracking-tight">
                            {resultVal}
                          </span>
                          <span className="text-lg font-normal tracking-widest text-editorial-bg/60 ml-2 font-serif uppercase">
                            {resultUnit === 'Y' ? '码 / Yards' : resultUnit === 'T' ? '吨 / Tons' : '千克 / KG'}
                          </span>
                        </div>
                        <p className="text-[10px] text-editorial-bg/40 mt-1 font-serif italic">
                          * 严格匹配制造业工规，已自动对齐最优物理常数折合。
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
                      id="accessory-report-box"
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

              {/* Category selection */}
              <div>
                <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted mb-1.5">
                  1. 批量导入品类
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryType)}
                  className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-sm text-editorial-dark focus:outline-none focus:border-editorial-dark font-sans"
                >
                  <option value="velcro_webbing">常规织物 (魔术贴 / 织带)</option>
                  <option value="elastic_tape">松紧带 (大数除以91.44)</option>
                  <option value="elastic_cord">橡筋绳 (重量折合克重)</option>
                  <option value="mesh_sheet">无结网片 (单片批重量)</option>
                  <option value="epe_foam">珍珠棉 (裁片条数排刀)</option>
                  <option value="pp_yarn">PP纱 (重量折合吨数)</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-[10px] uppercase font-bold tracking-widest text-editorial-muted">
                    多行规格参数批量输入区
                  </label>
                  <span className="text-[9px] text-emerald-600 font-bold">支持逗号、空格或制表符隔开</span>
                </div>
                <textarea
                  id="accessory-batch-textarea"
                  rows={8}
                  value={batchText}
                  onChange={(e) => setBatchText(e.target.value)}
                  placeholder={
                    category === 'velcro_webbing'
                      ? "30,魔术贴A\n45,织带B\n60,拉手织带"
                      : category === 'elastic_tape'
                      ? "22,2.54,1,松紧带A\n35,3.0,1.5,松紧带B"
                      : category === 'elastic_cord'
                      ? "180,5.2,橡筋绳A\n250,4.8,橡筋绳B"
                      : category === 'mesh_sheet'
                      ? "24.5,500,侧边网\n18.2,1000,弹力网"
                      : category === 'epe_foam'
                      ? "60,35,40,背垫珍珠棉\n80,45,40,加厚棉板"
                      : "13,PP纱A\n25,PP纱B"
                  }
                  className="block w-full px-3 py-2 bg-white/60 border border-editorial-dark/20 rounded-none text-xs text-editorial-dark font-mono focus:outline-none focus:ring-1 focus:ring-editorial-dark focus:border-editorial-dark transition-all h-40 leading-relaxed"
                />
                <div className="text-[10px] text-editorial-muted mt-2 space-y-1 bg-[#EBEBE8]/40 p-2.5 border border-editorial-dark/5 leading-relaxed font-serif">
                  {category === 'velcro_webbing' && (
                    <p>* 格式：<strong>长度(CM),生产备注(选填)</strong></p>
                  )}
                  {category === 'elastic_tape' && (
                    <p>* 格式：<strong>长度(CM),宽度(CM),第一阶用量(选填,默认1),生产备注(选填)</strong></p>
                  )}
                  {category === 'elastic_cord' && (
                    <p>* 格式：<strong>需求长度(CM),每码克重(G/Y),生产备注(选填)</strong></p>
                  )}
                  {category === 'mesh_sheet' && (
                    <p>* 格式：<strong>单片标定重(G),投产数量(PCS),生产备注(选填)</strong></p>
                  )}
                  {category === 'epe_foam' && (
                    <p>* 格式：<strong>裁片长(CM),裁片宽(CM),幅宽(寸)(选填,默认40),生产备注(选填)</strong></p>
                  )}
                  {category === 'pp_yarn' && (
                    <p>* 格式：<strong>重量(KG),生产备注(选填)</strong></p>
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
                      批量核算解析实时监视窗
                    </span>
                    <span className="text-[9px] font-mono text-emerald-400 bg-emerald-950/40 border border-emerald-800/40 px-2 py-0.5 rounded-none uppercase">
                      BATCH_ANALYZER
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
                    {batchItems.length === 0 ? (
                      <p className="text-[11px] text-editorial-bg/40 font-serif italic py-8 text-center">
                        请在左侧多行文本框中输入物理参数，系统将自动逐行解析呈现预览结果。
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
                              <p className="text-[10px] text-editorial-bg/40">定额预算</p>
                              <p className="font-bold text-sm text-white">{item.result}</p>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="border-t border-white/10 pt-3 mt-4 text-[10px] text-editorial-bg/40 font-serif leading-relaxed">
                  * 批量模式下支持对魔术贴、织带、松紧带、橡筋绳、网片、珍珠棉、PP纱依工规折算公式进行自动化、高容错、快读写批量存储。
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
