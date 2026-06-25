/**
 * calc.test.ts — Unit Tests for Material Calculation Formulas
 * =================================================================
 * This file verifies the correctness of the industrial formulas defined in calc.ts.
 */

import {
  calcWire,
  calcBag,
  calcFabricRegular,
  calcFabricPvc,
  calcPipe,
  calcAccessoryVelcro,
  calcAccessoryElastic,
  calcAccessoryMesh,
  calcAccessoryEpe,
  calcAccessoryElasticTape,
  calcAccessoryPpYarn,
  calcPackageOuterBox,
  calcPackageDivider,
} from './calc';

// Simple lightweight test runner structure
export const runAllTests = () => {
  const results: { name: string; success: boolean; error?: string }[] = [];

  const test = (name: string, fn: () => void) => {
    try {
      fn();
      results.push({ name, success: true });
    } catch (err: any) {
      results.push({ name, success: false, error: err?.message || String(err) });
    }
  };

  const assert = (condition: boolean, msg?: string) => {
    if (!condition) throw new Error(msg || 'Assertion failed');
  };

  // 1. M1 Wire Tests
  test('calcWire - success case', () => {
    const res = calcWire(100, 500);
    assert(res.ok === true, 'Should be ok');
    if (res.ok) {
      // (100 * 2 * 1.75) / 500 = 350 / 500 = 0.7
      assert(res.pcs === 0.7, `Expected 0.7, got ${res.pcs}`);
    }
  });

  test('calcWire - invalid inputs', () => {
    const res1 = calcWire(-10, 500);
    assert(res1.ok === false, 'Negative sewing length should fail');
    const res2 = calcWire(100, 0);
    assert(res2.ok === false, 'Zero roll length should fail');
  });

  // 2. M2 Bag weight Tests
  test('calcBag - success case', () => {
    const res = calcBag(20, 30, 0.05);
    assert(res.ok === true, 'Should be ok');
    if (res.ok) {
      // 20 * 30 * 0.05 * 0.184 = 5.52
      assert(Math.abs(res.grams - 5.52) < 0.0001, `Expected 5.52, got ${res.grams}`);
    }
  });

  test('calcBag - invalid inputs', () => {
    assert(calcBag(0, 30, 0.05).ok === false);
    assert(calcBag(20, -5, 0.05).ok === false);
    assert(calcBag(20, 30, 0).ok === false);
  });

  // 3. M3 Fabric Tests
  test('calcFabricRegular - success case', () => {
    const res = calcFabricRegular(91.44, 30, 40);
    assert(res.ok === true, 'Should be ok');
    if (res.ok) {
      // fabricWidth = 40 * 2.54 = 101.6
      // daoCount = floor(101.6 / 30) = 3
      // yards = 91.44 / 91.44 / 3 = 1/3
      assert(res.daoCount === 3, `Expected daoCount 3, got ${res.daoCount}`);
      assert(Math.abs(res.yards - 1/3) < 0.0001, `Expected yards 0.3333, got ${res.yards}`);
    }
  });

  test('calcFabricRegular - twill case', () => {
    const res = calcFabricRegular(45, 17, 60, true);
    assert(res.ok === true, 'Should be ok');
    if (res.ok) {
      assert(res.daoCount === 5, `Expected daoCount 5, got ${res.daoCount}`);
      assert(res.fabricWidthCm === 100, `Expected fabricWidthCm 100, got ${res.fabricWidthCm}`);
      assert(res.twill === true, `Expected twill to be true`);
      assert(Math.abs(res.yards - (45 / 91.44 / 5)) < 0.0001, `Expected yards around 0.0984, got ${res.yards}`);
    }
  });

  test('calcFabricRegular - over-width fail', () => {
    const res = calcFabricRegular(50, 110, 40);
    assert(res.ok === false, 'Should fail because piece width (110) exceeds fabric width (101.6)');
  });

  test('calcFabricPvc - success case', () => {
    const res = calcFabricPvc(45.72);
    assert(res.ok === true, 'Should be ok');
    if (res.ok) {
      // singleYard = 45.72 / 91.44 = 0.5
      // maxStrips = floor(60 / 0.5) = 120
      // yards = 120 * 0.5 + 1 = 61
      assert(res.singleYard === 0.5, `Expected 0.5, got ${res.singleYard}`);
      assert(res.maxStrips === 120, `Expected 120, got ${res.maxStrips}`);
      assert(res.yards === 61, `Expected 61, got ${res.yards}`);
    }
  });

  // 4. M4 Pipe cutting Tests
  test('calcPipe - success laser case', () => {
    const res = calcPipe(800, true);
    assert(res.ok === true, 'Should be ok');
    if (res.ok) {
      assert(res.cutLoss === 2, 'Laser cut loss should be 2');
      assert(res.endLoss === 50, 'Laser short pipe end loss should be 50');
      // singleActual = 800 + 2 = 802
      // initialN = floor(6000 / 802) = 7
      // initialTotal = 802 * 7 + 50 = 5614 + 50 = 5664 <= 6000
      // finalN should be 7, isRecalculated should be false
      assert(res.initialN === 7, `Expected 7, got ${res.initialN}`);
      assert(res.finalN === 7, `Expected finalN 7, got ${res.finalN}`);
      assert(res.isRecalculated === false, 'Should not need recalculation');
    }
  });

  test('calcPipe - recalculation trigger (safety N-1)', () => {
    const res = calcPipe(990, true); // 990 + 2 = 992. 992 * 6 = 5952. 5952 + 50 = 6002 > 6000. Triggers N-1!
    assert(res.ok === true, 'Should be ok');
    if (res.ok) {
      assert(res.initialN === 6, `Expected initialN 6, got ${res.initialN}`);
      assert(res.finalN === 5, `Expected finalN 5, got ${res.finalN}`);
      assert(res.isRecalculated === true, 'Should trigger safety N-1 calculation');
    }
  });

  // 5. M5 Accessory Tests
  test('calcAccessoryVelcro', () => {
    const res = calcAccessoryVelcro(45.72);
    assert(res.ok === true);
    if (res.ok) {
      assert(res.yards === 0.5);
    }
  });

  test('calcAccessoryElastic', () => {
    const res = calcAccessoryElastic(100, 5);
    assert(res.ok === true);
    if (res.ok) {
      // (100 / 100) * 5 / 1000 = 0.005 KG
      assert(res.kg === 0.005);
    }
  });

  test('calcAccessoryMesh', () => {
    const res = calcAccessoryMesh(15, 200);
    assert(res.ok === true);
    if (res.ok) {
      // (15 * 200) / 1000 = 3 KG
      assert(res.kg === 3);
    }
  });

  test('calcAccessoryEpe', () => {
    const res = calcAccessoryEpe(60, 30, 40);
    assert(res.ok === true);
    if (res.ok) {
      // widthCm = 101.6
      // strips = floor(30 / 10) = 3
      // yards = 60 / 101.6 / 3 = 0.19685
      assert(res.strips === 3);
      assert(Math.abs(res.yards - (60 / 101.6 / 3)) < 0.0001);
    }
  });

  test('calcAccessoryElasticTape', () => {
    const res1 = calcAccessoryElasticTape(22, 2.54, 1);
    assert(res1.ok === true);
    if (res1.ok) {
      assert(res1.baseCm === 22);
      assert(res1.firstStageQty === 1);
      assert(Math.abs(res1.yards - (22 / 91.44)) < 0.0001);
    }

    const res2 = calcAccessoryElasticTape(22, 2.54, 2);
    assert(res2.ok === true);
    if (res2.ok) {
      assert(Math.abs(res2.yards - ((22 / 91.44) * 2)) < 0.0001);
    }
  });

  test('calcAccessoryPpYarn', () => {
    const res = calcAccessoryPpYarn(13);
    assert(res.ok === true);
    if (res.ok) {
      assert(res.weightKg === 13);
      assert(Math.abs(res.tons - 0.013) < 0.0001);
    }
  });

  // 6. M6 Packaging Tests
  test('calcPackageOuterBox', () => {
    const res = calcPackageOuterBox(40, 30, 20, 12);
    assert(res.ok === true);
    if (res.ok) {
      // box margin is +1.5, rounded
      assert(res.boxLength === 42, `Expected 42, got ${res.boxLength}`);
      assert(res.boxWidth === 32, `Expected 32, got ${res.boxWidth}`);
      assert(res.boxHeight === 22, `Expected 22, got ${res.boxHeight}`);
      assert(res.usagePerPiece === 1 / 12);
    }
  });

  test('calcPackageDivider', () => {
    const res = calcPackageDivider(120, 2400);
    assert(res.ok === true);
    if (res.ok) {
      assert(res.usagePerPiece === 0.05);
    }
  });

  return results;
};
