import {describe,expect,it} from 'vitest';
import {blankDocument,documentFromWorkspace,workspaceFromDocument} from './project-document';
import {parseWorkspace} from './workspace-file';
import {defaultModuleCatalog} from './module-library';
import {
 correctedMonthlyGhi,factorsFromReference,hasIrradiation,initialYieldConfig,
 lifetimeGeneration,monthlyGeneration,readYieldConfig,yieldConfigProblem,yieldSummary,yieldFromProjectRadiation,
} from './yield-config';

describe('generation simulation',()=>{
 it('starts empty and validates its inputs',()=>{
  expect(hasIrradiation(initialYieldConfig)).toBe(false);
  expect(yieldConfigProblem(initialYieldConfig)).toBeNull();
  expect(yieldConfigProblem({...initialYieldConfig,performanceRatio:1.2})).not.toBeNull();
  expect(yieldConfigProblem({...initialYieldConfig,correctionFactors:[0.1]})).not.toBeNull();
 });

 it('corrects monthly irradiation and computes annual generation',()=>{
  const c={...initialYieldConfig,monthlyGhi:Array(12).fill(4),correctionFactors:Array(12).fill(1.05),performanceRatio:0.8};
  expect(hasIrradiation(c)).toBe(true);
  expect(correctedMonthlyGhi(c)[0]).toBeCloseTo(4.2,6);
  const monthly=monthlyGeneration(c,100);
  expect(monthly[0]).toBeCloseTo(4.2*31*100*0.8,6);
  const s=yieldSummary(c,100);
  expect(s.annualGeneration).toBeCloseTo(4.2*365*100*0.8,6);
  expect(s.annualIrradiation).toBeCloseTo(4.2*365,6);
  expect(s.specificYield).toBeCloseTo(s.annualGeneration/100,6);
 });

 it('projects 25 years of generation with annual degradation',()=>{
  const p=lifetimeGeneration({...initialYieldConfig,firstYearDegradation:0,degradationRate:0.005},1000);
  expect(p.rows).toHaveLength(25);
  expect(p.rows[0].annual).toBeCloseTo(1000,6);
  expect(p.rows[1].annual).toBeCloseTo(1000*0.995,6);
  expect(p.rows[24].annual).toBeCloseTo(1000*Math.pow(0.995,24),6);
  const plain=lifetimeGeneration({...initialYieldConfig,firstYearDegradation:0,degradationRate:0},1000);
  expect(plain.total).toBeCloseTo(25000,6);
  expect(yieldConfigProblem({...initialYieldConfig,degradationRate:0.1})).not.toBeNull();
 });

 it('applies first-year degradation once, then yearly degradation',()=>{
  const p=lifetimeGeneration({...initialYieldConfig,firstYearDegradation:0.02,degradationRate:0.005},1000);
  expect(p.rows[0].annual).toBeCloseTo(1000,6);
  expect(p.rows[1].annual).toBeCloseTo(1000*0.98*0.995,6);
  expect(p.rows[2].annual).toBeCloseTo(1000*0.98*0.995*0.995,6);
  expect(p.rows[24].annual).toBeCloseTo(1000*0.98*Math.pow(0.995,24),6);
  expect(yieldConfigProblem({...initialYieldConfig,firstYearDegradation:0.2})).not.toBeNull();
 });

 it('persists and sanitizes first-year degradation',()=>{
  expect(readYieldConfig({firstYearDegradation:0.03}).firstYearDegradation).toBeCloseTo(0.03,6);
  expect(readYieldConfig({firstYearDegradation:0.5}).firstYearDegradation).toBe(initialYieldConfig.firstYearDegradation);
 });

 it('derives correction factors from a PVsyst reference series',()=>{
  const ghi=[4,4,0,4,4,4,4,4,4,4,4,4];
  const reference=[4.4,3.6,5,8,4,4,4,4,4,4,4,4];
  expect(factorsFromReference(ghi,reference)).toEqual([1.1,0.9,1,1.5,1,1,1,1,1,1,1,1]);
 });

 it('sanitises a saved config while keeping older files loadable',()=>{
  expect(readYieldConfig(undefined)).toEqual(initialYieldConfig);
  const c=readYieldConfig({
   monthlyGhi:[4,5,99],correctionFactors:[1.2,0.2],performanceRatio:2,
   radiationSource:'PVsyst',location:'南京',
  });
  expect(c.monthlyGhi.slice(0,3)).toEqual([4,5,0]);
  expect(c.monthlyGhi).toHaveLength(12);
  expect(c.correctionFactors.slice(0,2)).toEqual([1.2,1]);
  expect(c.performanceRatio).toBe(0.8);
  expect(c.location).toBe('南京');
  expect(c.radiationSource).toBe('PVsyst');
 });

 it('seeds the simulation from the irradiation captured at project creation',()=>{
  const radiation={monthly:Array(12).fill(4.5),annualDay:4.5,annualYear:1642.5,source:'NASA POWER',manual:false};
  const seeded=yieldFromProjectRadiation(initialYieldConfig,radiation,'南京');
  expect(seeded?.monthlyGhi).toEqual(Array(12).fill(4.5));
  expect(seeded?.radiationSource).toBe('NASA POWER');
  expect(seeded?.location).toBe('南京');
  expect(yieldFromProjectRadiation(initialYieldConfig,undefined,'南京')).toBeNull();
  const manual=yieldFromProjectRadiation(initialYieldConfig,{...radiation,manual:true},'');
  expect(manual?.radiationSource).toBe('手动填写');
 });

 it('round-trips through a saved project file',()=>{
  const items=defaultModuleCatalog();
  const config={...initialYieldConfig,monthlyGhi:Array(12).fill(4.2),correctionFactors:Array(12).fill(1.05),
   radiationSource:'PVsyst 纠偏',location:'南京',performanceRatio:0.82};
  const d={...blankDocument({items,defaultId:items[0].id}),yieldSimulation:config};
  const saved=workspaceFromDocument(d);
  expect(saved.yieldSimulation).toEqual(config);
  expect(parseWorkspace(JSON.stringify(saved)).yieldSimulation).toEqual(config);
  const {yieldSimulation:_old,...without}=saved;
  expect(documentFromWorkspace(parseWorkspace(JSON.stringify(without))).yieldSimulation).toEqual(initialYieldConfig);
 });
});
