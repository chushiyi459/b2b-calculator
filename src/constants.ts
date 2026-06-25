import { WireItem } from './types';

// 线材标准长度 (单位: 米/M)
export const WIRE_DICTIONARY: WireItem[] = [
  { id: '10_nylon', name: '10#尼龙线', length: 391.60 },
  { id: '30_nylon', name: '30#尼龙线', length: 892.60 },
  { id: '20_nylon', name: '20#尼龙线', length: 804.80 },
  { id: '203_sp', name: '203#SP线', length: 1136.35 },
  { id: '604_sp', name: '604#SP线', length: 1890.07 },
  { id: '402_sp', name: '402#SP线', length: 2741.53 },
  { id: 'transparent_fish', name: '透明鱼丝线', length: 2285.00 },
  { id: '20_elastic_nylon', name: '20#弹力尼龙线', length: 650.00 },
  { id: '10_elastic_nylon', name: '10#弹力尼龙线', length: 580.00 },
];

// 长度换算关系: 1Y(码) = 91.44 CM | 1寸 = 2.54 CM | 1尺 = 30.48 CM
export const CONVERSIONS = {
  Y_TO_CM: 91.44,
  INCH_TO_CM: 2.54,
  FEET_TO_CM: 30.48,
};
