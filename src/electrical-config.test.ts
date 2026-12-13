import {describe,expect,it} from 'vitest';
import {blankDocument,documentFromWorkspace,workspaceFromDocument} from './project-document';
import {parseWorkspace} from './workspace-file';
import {defaultModuleCatalog} from './module-library';
import {
 autoCabinetCapacities,cabinetAllocations,cabinetCapacityIssue,cabinetCapacityList,cabinetCountFromLimit,
 cabinetTotalPower,dcAcRatio,electricalConfigProblem,GRID_VOLTAGES,initialElectricalConfig,
 inverterSelectionCount,inverterSelectionFormula,inverterSelectionPower,readElectricalConfig,
 recommendCabinets,recommendInverters,resizeCabinetCapacities,withAutoCabinetLayout,
} from './electrical-config';

const lib=()=>{const items=defaultModuleCatalog();return {items,defaultId:items[0].id};};

describe('electrical AC configuration',()=>{
 it('recommends enough inverters and cabinets for the installed capacity',()=>{
  expect(recommendInverters(920.4,110)).toBe(9);
  expect(recommendInverters(452.4,110)).toBe(5);
  expect(recommendInverters(0,110)).toBe(1);
  expect(recommendInverters(100,0)).toBe(1);
  expect(recommendCabinets(9)).toBe(9);
  expect(recommendCabinets(0)).toBe(1);
 });

 it('computes the DC/AC ratio from the detailed inverter selection',()=>{
  expect(dcAcRatio(920.4,{...initialElectricalConfig,inverterSelection:[{id:'a',power:110,count:9}]})).toBeCloseTo(0.93,2);
  expect(dcAcRatio(430,{...initialElectricalConfig,inverterSelection:[{id:'a',power:110,count:3},{id:'b',power:50,count:2}]})).toBe(1);
  expect(dcAcRatio(100,{...initialElectricalConfig,inverterSelection:[],inverterPower:0})).toBe(0);
 });

 it('aggregates mixed inverter models and their formula',()=>{
  const c={...initialElectricalConfig,cabinetCount:5,inverterSelection:[{id:'a',power:110,count:3},{id:'b',power:50,count:2}]};
  expect(inverterSelectionPower(c)).toBe(430);
  expect(inverterSelectionCount(c)).toBe(5);
  expect(inverterSelectionFormula(c)).toBe('110 kW × 3 台 + 50 kW × 2 台');
  expect(cabinetTotalPower({...c,cabinetPowerMode:'from-inverters'})).toBe(430);
  expect(cabinetTotalPower({...initialElectricalConfig,cabinetPowerMode:'manual',cabinetCapacities:[500],cabinetTotalPower:500})).toBe(500);
 });

 it('assigns one cabinet per inverter and resizes the capacity list',()=>{
  const c={...initialElectricalConfig,inverterSelection:[{id:'a',power:110,count:2}],cabinetCount:2};
  expect(autoCabinetCapacities(c)).toEqual([110,110]);
  expect(cabinetCapacityList(c)).toEqual([110,110]);
  expect(cabinetTotalPower(c)).toBe(220);
  expect(resizeCabinetCapacities([110,110],3,50)).toEqual([110,110,50]);
  expect(resizeCabinetCapacities([110,110],1,50)).toEqual([110]);
  const manual={...c,cabinetPowerMode:'manual' as const,cabinetCapacities:[120,100]};
  expect(cabinetCapacityList(manual)).toEqual([120,100]);
  expect(cabinetTotalPower(manual)).toBe(220);
 });

 it('adds a cabinet and distributes the load when the manual capacity limit is exceeded',()=>{
  const c={...initialElectricalConfig,
   inverterSelection:[{id:'a',power:110,count:5},{id:'b',power:30,count:2},{id:'c',power:40,count:1}],
   inverterPower:650,inverterCount:8,cabinetCount:1,cabinetMaxCapacity:400,
  };
  expect(inverterSelectionPower(c)).toBe(650);
  expect(cabinetCountFromLimit(650,400)).toBe(2);
  const laid=withAutoCabinetLayout(c);
  expect(laid.cabinetCount).toBe(2);
  expect(laid.cabinetNames).toEqual(['并网柜 1','并网柜 2']);
  expect(laid.cabinetCapacities).toHaveLength(2);
  expect(laid.cabinetCapacities.every(v=>v<=400)).toBe(true);
  expect(laid.cabinetCapacities.reduce((a,b)=>a+b,0)).toBe(650);
  expect(cabinetCapacityIssue(laid)).toBeNull();
  expect(cabinetCountFromLimit(650,0)).toBe(0);
 });

 it('keeps per-cabinet calculation terms for the displayed formula',()=>{
  const c={...initialElectricalConfig,
   inverterSelection:[{id:'a',power:110,count:5},{id:'b',power:30,count:2}],
   inverterPower:610,inverterCount:7,cabinetCount:2,cabinetMaxCapacity:400,
  };
  const allocations=cabinetAllocations(c);
  expect(allocations).toEqual([
   {capacity:330,terms:[{power:110,count:3}]},
   {capacity:280,terms:[{power:110,count:2},{power:30,count:2}]},
  ]);
  expect(allocations[0].capacity+allocations[1].capacity).toBe(inverterSelectionPower(c));
 });

 it('warns about manual capacities that do not match the inverter capacity or exceed the limit',()=>{
  const base={...initialElectricalConfig,
   inverterSelection:[{id:'a',power:110,count:5},{id:'b',power:30,count:2},{id:'c',power:40,count:1}],
   inverterPower:650,cabinetCount:2,cabinetMaxCapacity:400,cabinetPowerMode:'manual' as const,
   cabinetNames:['低压柜 A','低压柜 B'],
  };
  expect(cabinetCapacityIssue({...base,cabinetCapacities:[400,250]})).toBeNull();
  expect(cabinetCapacityIssue({...base,cabinetCapacities:[400,200]})).toContain('不匹配');
  expect(cabinetCapacityIssue({...base,cabinetCapacities:[500,150]})).toContain('超限');
  expect(cabinetCapacityIssue({...base,cabinetCapacities:[500,150]})).toContain('低压柜 A');
  expect(cabinetCapacityIssue({...base,cabinetMaxCapacity:100,cabinetCapacities:[100,100]})).toContain('单台逆变器功率');
 });

 it('reads a config while dropping invalid fields',()=>{
  expect(readElectricalConfig(undefined)).toEqual(initialElectricalConfig);
  expect(readElectricalConfig({inverterPower:110,inverterCount:-1,cabinetCount:2,gridVoltage:10,gridPoint:'并网点 A'})).toEqual(
   {...initialElectricalConfig,inverterCount:1,cabinetCount:2,gridVoltage:10,gridPoint:'并网点 A',
    cabinetCapacities:[55,55],cabinetNames:['并网柜 1','并网柜 2'],cabinetTotalPower:110});
  expect(readElectricalConfig({gridVoltage:7}).gridVoltage).toBe(0.4);
  expect(GRID_VOLTAGES).toContain(35);
 });

 it('loads and sanitises the inverter schedule from a file',()=>{
  const c=readElectricalConfig({
   inverterSelection:[{id:'a',power:110,count:3},{id:'b',power:-5,count:2},{id:'c',power:50,count:1.5}],
   cabinetPowerMode:'manual',cabinetTotalPower:500,
  });
  expect(c.inverterSelection).toEqual([
   {id:'a',power:110,count:3},{id:'b',power:110,count:2},{id:'c',power:50,count:2},
  ]);
  expect(c.cabinetCapacities).toEqual([500]);
  expect(c.cabinetNames).toEqual(['并网柜 1']);
  // Legacy projects without the schedule keep their quick power/count as the first row.
  expect(readElectricalConfig({inverterPower:80,inverterCount:6}).inverterSelection).toEqual([{id:'inv-1',power:80,count:6}]);
  expect(readElectricalConfig({cabinetTotalPower:-1}).cabinetTotalPower).toBe(110);
 });

 it('normalises the top power and count from the inverter selection',()=>{
  const c=readElectricalConfig({
   inverterPower:110,inverterCount:5,
   inverterSelection:[{id:'a',power:110,count:3},{id:'b',power:30,count:2}],
  });
  expect(c.inverterPower).toBe(390);
  expect(c.inverterCount).toBe(5);
  expect(c.inverterSelection).toHaveLength(2);
  // Very old files without a selection keep their legacy power × count as the total.
  const legacy=readElectricalConfig({inverterPower:110,inverterCount:5});
  expect(legacy.inverterPower).toBe(550);
  expect(legacy.inverterSelection).toEqual([{id:'inv-1',power:110,count:5}]);
  expect(legacy.cabinetCount).toBe(2);
 });

 it('validates a configuration',()=>{
  expect(electricalConfigProblem(initialElectricalConfig)).toBeNull();
  expect(electricalConfigProblem({...initialElectricalConfig,inverterPower:-1})).not.toBeNull();
  expect(electricalConfigProblem({...initialElectricalConfig,inverterCount:1.5})).not.toBeNull();
  expect(electricalConfigProblem({...initialElectricalConfig,inverterSelection:[{id:'x',power:0,count:1}]})).not.toBeNull();
  expect(electricalConfigProblem({...initialElectricalConfig,cabinetTotalPower:2000000})).not.toBeNull();
  expect(electricalConfigProblem({...initialElectricalConfig,cabinetCapacities:[1000001]})).not.toBeNull();
  expect(electricalConfigProblem({...initialElectricalConfig,cabinetMaxCapacity:-1})).not.toBeNull();
  expect(electricalConfigProblem({...initialElectricalConfig,cabinetNames:['X'.repeat(41)]})).not.toBeNull();
 });

 it('round-trips through the saved project file and stays loadable for old files',()=>{
  const d={...blankDocument(lib()),electrical:{
   inverterPower:1000,inverterCount:12,cabinetCount:3,gridVoltage:10 as const,gridPoint:'10kV 配电房',
   inverterSelection:[{id:'a',power:100,count:8},{id:'b',power:50,count:4}],
   cabinetPowerMode:'manual' as const,cabinetCapacities:[400,300,300],cabinetTotalPower:1000,
   cabinetMaxCapacity:400,cabinetNames:['并网柜 A','并网柜 B','并网柜 C'],
  }};
  const saved=workspaceFromDocument(d);
  expect(saved.electrical).toEqual(d.electrical);
  expect(parseWorkspace(JSON.stringify(saved)).electrical).toEqual(d.electrical);
  // A project file saved before the AC configuration existed must still open with defaults.
  const {electrical:_old,...without}=saved;
  expect(documentFromWorkspace(parseWorkspace(JSON.stringify(without))).electrical).toEqual(initialElectricalConfig);
 });
});
