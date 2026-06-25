export interface WireItem {
  id: string;
  name: string;
  length: number; // in meters
}

export interface PEBagInput {
  width: string; // Open width in CM
  length: string; // Length in CM
  thickness: string; // Thickness in MM
}

export interface CalculationHistoryItem {
  id: string;
  timestamp: string;
  type: 'wire' | 'bag' | 'fabric' | 'pipe' | 'accessory' | 'package';
  materialName: string;
  inputDescription: string;
  formulaUsed: string;
  result: string;
  details: { [key: string]: string | number };
  note?: string;
}
