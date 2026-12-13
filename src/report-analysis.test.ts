import {describe,expect,it} from 'vitest';
import {analyzeReport,groupLabel} from './report-analysis';
import {initialElectricalConfig,type ElectricalConfig} from './electrical-config';
import {initialYieldConfig,type YieldConfig} from './yield-config';
import {newRoof} from './roof-project';
import type {RoofDesign} from './roof-project';

const roof=(count:number,power=550):RoofDesign=>{
 const r=newRoof('屋面 1');
 return {...r,roof:{width:20,depth:10},moduleSpec:{kind:'standard',width:1,length:2,power,gap:0.02},
  arrays:[{id:'a1',name:'阵列 1',rows:count,columns:1,x:0,z:0,tilt:0,azimuth:180,portrait:true,
   module:{kind:'standard',width:1,length:2,power,gap:0.02}}]};
};

const electrical=(patch:Partial<ElectricalConfig>={}):ElectricalConfig=>({...initialElectricalConfig,...patch});

describe('report analysis',()=>{
 const yieldConfig:YieldConfig={...initialYieldConfig,monthlyGhi:Array(12).fill(4),performanceRatio:0.8};

 it('reports a capacity ratio warning when the DC side is much larger than the inverter',()=>{
  const analysis=analyzeReport([roof(10)],electrical({inverterSelection:[{id:'i',power:10,count:1}]}),initialYieldConfig,55,[]);
  expect(analysis.electrical.ratio).toBeGreaterThan(1.3);
  expect(analysis.findings.some(f=>f.tone==='warning'&&f.text.includes('容配比'))).toBe(true);
 });

 it('includes generation metrics only when irradiation data is available',()=>{
  const noData=analyzeReport([roof(10)],electrical(),initialYieldConfig,55,[]);
  expect(noData.generation).toBeNull();
  const withData=analyzeReport([roof(10)],electrical(),yieldConfig,55,[]);
  expect(withData.generation?.annual).toBeGreaterThan(0);
  expect(withData.generation?.monthly).toHaveLength(12);
  expect(withData.generation?.lifetimeTotal).toBeGreaterThan(withData.generation!.annual);
  expect(withData.findings.some(f=>f.text.includes('等效利用小时'))).toBe(true);
 });

 it('exposes 25 yearly rows with monotonically growing cumulative generation',()=>{
  const withData=analyzeReport([roof(10)],electrical(),yieldConfig,55,[]);
  const rows=withData.generation!.lifetimeRows;
  expect(rows).toHaveLength(25);
  expect(rows[0].year).toBe(1);
  expect(rows[24].year).toBe(25);
  expect(rows[0].annual).toBeCloseTo(withData.generation!.annual,6);
  expect(rows[24].annual).toBeLessThan(rows[0].annual);
  for(let i=1;i<rows.length;i++){
   expect(rows[i].cumulative).toBeGreaterThan(rows[i-1].cumulative);
   expect(rows[i].cumulative).toBeCloseTo(rows[i-1].cumulative+rows[i].annual,6);
  }
  expect(rows[24].cumulative).toBeCloseTo(withData.generation!.lifetimeTotal,4);
 });

 it('does not surface pending-layout warnings in the report, but still flags cabinet capacity mismatch',()=>{
  const analysis=analyzeReport([roof(10)],electrical({cabinetPowerMode:'manual',cabinetCapacities:[50],cabinetTotalPower:50}),initialYieldConfig,55,['屋面 1']);
  expect(analysis.findings.some(f=>f.text.includes('尚未完成布置')||f.text.includes('区域待更新'))).toBe(false);
  expect(analysis.electrical.issue).not.toBeNull();
 });

 it('builds a readable group label with tilt and orientation',()=>{
  const analysis=analyzeReport([roof(10)],electrical(),initialYieldConfig,55,[]);
  const label=groupLabel(analysis.statistics.groups[0]);
  expect(label).toContain('550 W');
  expect(label).toContain('倾角');
 });
});
