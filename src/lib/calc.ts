/**
 * calc.ts — 物料用量核算的「单一数据源」
 * =================================================================
 * 此文件集中存放所有工规常数与计算公式，并以「纯函数」形式导出。
 *
 * 设计原则：
 *  1. 常数全部带来源注释。任何一个数字改动只需改这里一处，全站同步。
 *  2. 计算逻辑与 UI 完全解耦，便于单元测试（见 calc.test.ts）。
 *  3. 每个函数返回「可判别联合类型」CalcResult：成功带数值，失败带原因，
 *     不抛异常、不返回 NaN，调用方据此渲染结果或告警。
 *
 * ⚠️ 这些常数为示例企业工规值，正式投产前必须由工艺/采购部门书面核定。
 */

// ───────────────────────── 工规常数 ─────────────────────────

/** 1 码(Yard) = 91.44 厘米。国际标准长度换算。 */
export const YARD_CM = 91.44;
/** 1 寸(Inch) = 2.54 厘米。 */
export const INCH_CM = 2.54;

/** 线材：车缝为双线，故 ×2。 */
export const WIRE_DOUBLE_THREAD = 2;
/** 线材：综合损耗系数（含回针、打结、机损）。企业工规值，需工艺核定。 */
export const WIRE_LOSS_RATIO = 1.75;

/**
 * PE 胶袋克重系数 0.184。
 * 推导：双层(2) × PE密度(0.92 g/cm³) × 厚度单位换算(mm→cm, 0.1) = 0.184。
 * 故 克重(g) = 宽(cm) × 长(cm) × 厚(mm) × 0.184。
 */
export const PE_BAG_COEFFICIENT = 0.184;

/** PVC 夹网布整卷长度上限 60 码。 */
export const PVC_ROLL_YARDS = 60;
/** PVC 夹网布尾部固定损耗 +1 码。 */
export const PVC_TAIL_LOSS_Y = 1;

/** 斜纹布料排刀固定幅宽 100 CM */
export const TWILL_FIXED_WIDTH_CM = 100;

/** 铁管标准原材总长 6000 MM。 */
export const STOCK_PIPE_LENGTH_MM = 6000;
/** 激光切割单刀口损耗 2 MM。 */
export const PIPE_CUT_LOSS_LASER = 2;
/** 砂轮/普通切割单刀口损耗 3 MM。 */
export const PIPE_CUT_LOSS_NORMAL = 3;
/** 普通切割两端卡具损耗 30 MM。 */
export const PIPE_END_LOSS_NORMAL = 30;
/** 激光切割两端损耗：短管(≤1000MM)50MM，长管 70MM。 */
export const PIPE_END_LOSS_LASER_SHORT = 50;
export const PIPE_END_LOSS_LASER_LONG = 70;
export const PIPE_LASER_SHORT_THRESHOLD_MM = 1000;

/** 珍珠棉裁片按 10CM 一条排布。 */
export const EPE_STRIP_WIDTH_CM = 10;
/** 外箱单边放量：实物尺寸 +1.5CM 再四舍五入。 */
export const BOX_MARGIN_CM = 1.5;

// ───────────────────────── 通用类型 ─────────────────────────

export type CalcResult<T> =
  | ({ ok: true } & T)
  | { ok: false; reason: string };

const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

/** 是否为有效正数 */
export function isPositiveNumber(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0;
}

// ───────────────────── M1 线材用量 ─────────────────────
// 用量(PCS) = (车缝米数 × 2 × 1.75) / 单卷卷长(M)

export function calcWire(
  sewingMeters: number,
  rollLengthMeters: number,
): CalcResult<{ pcs: number }> {
  if (!isPositiveNumber(sewingMeters)) return fail('车缝米数需为大于 0 的数值');
  if (!isPositiveNumber(rollLengthMeters)) return fail('线材单卷卷长无效');
  const pcs = (sewingMeters * WIRE_DOUBLE_THREAD * WIRE_LOSS_RATIO) / rollLengthMeters;
  return { ok: true, pcs };
}

// ───────────────────── M2 PE 胶袋克重 ─────────────────────
// 克重(g) = 宽(cm) × 长(cm) × 厚(mm) × 0.184

export function calcBag(
  widthCm: number,
  lengthCm: number,
  thicknessMm: number,
): CalcResult<{ grams: number }> {
  if (!isPositiveNumber(widthCm)) return fail('开口宽度需为大于 0 的数值');
  if (!isPositiveNumber(lengthCm)) return fail('袋长需为大于 0 的数值');
  if (!isPositiveNumber(thicknessMm)) return fail('厚度需为大于 0 的数值');
  const grams = widthCm * lengthCm * thicknessMm * PE_BAG_COEFFICIENT;
  return { ok: true, grams };
}

// ───────────────────── M3 布料核算 ─────────────────────

/** 常规/斜纹布料：用量(Y) = (裁片长/91.44) / 排刀数。
 * - 常规：可排幅宽(cm) = 宽幅(寸) × 2.54
 * - 斜纹：固定按 100CM 幅宽计算排刀数
 */
export function calcFabricRegular(
  pieceLengthCm: number,
  pieceWidthCm: number,
  widthInches: number,
  twill: boolean = false,
): CalcResult<{
  yards: number;
  daoCount: number;
  fabricWidthCm: number;
  twill: boolean;
}> {
  if (!isPositiveNumber(pieceLengthCm)) return fail('裁片长度无效');
  if (!isPositiveNumber(pieceWidthCm)) return fail('裁片宽度无效');
  if (!twill && !isPositiveNumber(widthInches)) return fail('幅宽寸数无效');

  const fabricWidthCm = twill ? TWILL_FIXED_WIDTH_CM : widthInches * INCH_CM;
  const daoCount = Math.floor(fabricWidthCm / pieceWidthCm);

  if (daoCount <= 0) {
    return fail(
      `裁片宽度（${pieceWidthCm} CM）已超出${twill ? '斜纹固定' : '布料'}幅宽（${fabricWidthCm.toFixed(1)} CM），无法排刀`
    );
  }

  const yards = pieceLengthCm / YARD_CM / daoCount;

  return {
    ok: true,
    yards,
    daoCount,
    fabricWidthCm,
    twill,
  };
}

/** PVC 夹网布：订码数(Y) = floor(60 / 单条码数) × 单条码数 + 1 */
export function calcFabricPvc(
  pieceLengthCm: number,
): CalcResult<{ yards: number; maxStrips: number; singleYard: number }> {
  if (!isPositiveNumber(pieceLengthCm)) return fail('裁片长度无效');
  const singleYard = pieceLengthCm / YARD_CM;
  if (singleYard > PVC_ROLL_YARDS) {
    return fail(`单条折合 ${singleYard.toFixed(2)} Y，已超过整卷 ${PVC_ROLL_YARDS} Y 上限`);
  }
  const maxStrips = Math.floor(PVC_ROLL_YARDS / singleYard);
  const yards = maxStrips * singleYard + PVC_TAIL_LOSS_Y;
  return { ok: true, yards, maxStrips, singleYard };
}

// ───────────────────── M4 铁管切割 ─────────────────────
// 含原材 6000MM 限位、刀口损耗、两端损耗，以及「超长触发 N-1 安全自检」

export function calcPipe(
  reqLengthMm: number,
  isLaser: boolean,
): CalcResult<{
  finalN: number;
  finalSafeLength: number;
  initialN: number;
  cutLoss: number;
  endLoss: number;
  isRecalculated: boolean;
}> {
  if (!isPositiveNumber(reqLengthMm)) return fail('单管需求长度无效');
  if (reqLengthMm > STOCK_PIPE_LENGTH_MM) {
    return fail(`需求长度已超出 ${STOCK_PIPE_LENGTH_MM} MM 原材上限`);
  }
  const cutLoss = isLaser ? PIPE_CUT_LOSS_LASER : PIPE_CUT_LOSS_NORMAL;
  const singleActual = reqLengthMm + cutLoss;
  if (singleActual > STOCK_PIPE_LENGTH_MM) {
    return fail(`需求 ${reqLengthMm} MM 加刀口损耗 ${cutLoss} MM 已超出原材总长`);
  }
  const initialN = Math.floor(STOCK_PIPE_LENGTH_MM / singleActual);
  if (initialN <= 0) return fail('加损耗后无法切出任何一根');

  const endLoss = !isLaser
    ? PIPE_END_LOSS_NORMAL
    : reqLengthMm <= PIPE_LASER_SHORT_THRESHOLD_MM
      ? PIPE_END_LOSS_LASER_SHORT
      : PIPE_END_LOSS_LASER_LONG;

  const initialTotal = singleActual * initialN + endLoss;
  let finalN = initialN;
  let isRecalculated = false;
  if (initialTotal > STOCK_PIPE_LENGTH_MM) {
    isRecalculated = true;
    finalN = initialN - 1;
    if (finalN <= 0) {
      return fail(`扣除端损 ${endLoss} MM 后仅余 1 根仍超安全余量，无法投产`);
    }
  }
  const finalSafeLength = singleActual * finalN + endLoss;
  return { ok: true, finalN, finalSafeLength, initialN, cutLoss, endLoss, isRecalculated };
}

// ───────────────────── M5 辅料用量 ─────────────────────

/** 魔术贴/织带：用量(Y) = 长度(cm) / 91.44 */
export function calcAccessoryVelcro(lengthCm: number): CalcResult<{ yards: number }> {
  if (!isPositiveNumber(lengthCm)) return fail('成品长度无效');
  return { ok: true, yards: lengthCm / YARD_CM };
}

/** 橡筋绳：用量(KG) = (长度cm / 100) × 每码克重 / 1000 */
export function calcAccessoryElastic(
  lengthCm: number,
  weightPerYardG: number,
): CalcResult<{ kg: number }> {
  if (!isPositiveNumber(lengthCm)) return fail('长度无效');
  if (!isPositiveNumber(weightPerYardG)) return fail('每码克重无效');
  return { ok: true, kg: (lengthCm / 100) * weightPerYardG / 1000 };
}

/** 无结网片：用量(KG) = 单件克重(g) × 数量 / 1000 */
export function calcAccessoryMesh(
  singleWeightG: number,
  quantityPcs: number,
): CalcResult<{ kg: number }> {
  if (!isPositiveNumber(singleWeightG)) return fail('单件克重无效');
  if (!isPositiveNumber(quantityPcs)) return fail('数量无效');
  return { ok: true, kg: (singleWeightG * quantityPcs) / 1000 };
}

/** 珍珠棉：用量(Y) = 裁片长 / (幅宽寸×2.54) / floor(裁片宽 / 10) */
export function calcAccessoryEpe(
  pieceLengthCm: number,
  pieceWidthCm: number,
  widthInches: number,
): CalcResult<{ yards: number; strips: number }> {
  if (!isPositiveNumber(pieceLengthCm)) return fail('裁片长度无效');
  if (!isPositiveNumber(pieceWidthCm)) return fail('裁片宽度无效');
  if (!isPositiveNumber(widthInches)) return fail('幅宽寸数无效');
  const widthCm = widthInches * INCH_CM;
  const strips = Math.floor(pieceWidthCm / EPE_STRIP_WIDTH_CM);
  if (strips <= 0) return fail(`裁片宽 ${pieceWidthCm} CM 不足 ${EPE_STRIP_WIDTH_CM} CM，条数为 0`);
  return { ok: true, yards: pieceLengthCm / widthCm / strips, strips };
}

/**
 * 松紧带：用量(Y) = 大数(cm) / 91.44 * 第一阶用量
 */
export function calcAccessoryElasticTape(
  lengthCm: number,
  widthCm: number,
  firstStageQty: number = 1,
): CalcResult<{
  yards: number;
  baseCm: number;
  firstStageQty: number;
}> {
  if (!isPositiveNumber(lengthCm)) return fail('松紧带长度需为大于 0 的数值');
  if (!isPositiveNumber(widthCm)) return fail('松紧带宽度需为大于 0 的数值');
  if (!isPositiveNumber(firstStageQty)) return fail('第一阶用量需为大于 0 的数值');

  const baseCm = Math.max(lengthCm, widthCm);
  const yards = (baseCm / YARD_CM) * firstStageQty;

  return {
    ok: true,
    yards,
    baseCm,
    firstStageQty,
  };
}

/**
 * PP纱：用量(T) = 重量(KG) / 1000
 */
export function calcAccessoryPpYarn(
  weightKg: number,
): CalcResult<{
  tons: number;
  weightKg: number;
}> {
  if (!isPositiveNumber(weightKg)) return fail('PP纱重量需为大于 0 的数值');

  const tons = weightKg / 1000;

  return {
    ok: true,
    tons,
    weightKg,
  };
}

// ───────────────────── M6 包装与外箱 ─────────────────────

/** 外箱：外箱尺寸 = round(实物 + 1.5)；单件用量 = 1 / 每箱装数 */
export function calcPackageOuterBox(
  itemLengthCm: number,
  itemWidthCm: number,
  itemHeightCm: number,
  packQty: number,
): CalcResult<{
  boxLength: number;
  boxWidth: number;
  boxHeight: number;
  usagePerPiece: number;
}> {
  if (!isPositiveNumber(itemLengthCm)) return fail('实物长度无效');
  if (!isPositiveNumber(itemWidthCm)) return fail('实物宽度无效');
  if (!isPositiveNumber(itemHeightCm)) return fail('实物高度无效');
  if (!isPositiveNumber(packQty)) return fail('每箱装数需大于 0');
  return {
    ok: true,
    boxLength: Math.round(itemLengthCm + BOX_MARGIN_CM),
    boxWidth: Math.round(itemWidthCm + BOX_MARGIN_CM),
    boxHeight: Math.round(itemHeightCm + BOX_MARGIN_CM),
    usagePerPiece: 1 / packQty,
  };
}

/** 隔板：单件用量 = 总隔板数 / 订单总数 */
export function calcPackageDivider(
  dividerCount: number,
  orderQty: number,
): CalcResult<{ usagePerPiece: number }> {
  if (!isPositiveNumber(dividerCount)) return fail('总隔板数无效');
  if (!isPositiveNumber(orderQty)) return fail('订单总数需大于 0');
  return { ok: true, usagePerPiece: dividerCount / orderQty };
}

/**
 * calculateWireUsage — 工厂函数包装
 */
export function calculateWireUsage(sewingMeters: number, rollLengthMeters: number): { ok: true; value: number; formula: string } | { ok: false; error: string } {
  const res = calcWire(sewingMeters, rollLengthMeters);
  if (res.ok === true) {
    return { ok: true, value: res.pcs, formula: `(${sewingMeters} * ${WIRE_DOUBLE_THREAD} * ${WIRE_LOSS_RATIO}) / ${rollLengthMeters}` };
  } else {
    return { ok: false, error: res.reason };
  }
}

/**
 * calculateBagWeight — 工厂函数包装
 */
export function calculateBagWeight(widthCm: number, lengthCm: number, thicknessMm: number): { ok: true; value: number; formula: string } | { ok: false; error: string } {
  const res = calcBag(widthCm, lengthCm, thicknessMm);
  if (res.ok === true) {
    return { ok: true, value: res.grams, formula: `(${widthCm} * ${lengthCm} * ${thicknessMm}) * ${PE_BAG_COEFFICIENT}` };
  } else {
    return { ok: false, error: res.reason };
  }
}
