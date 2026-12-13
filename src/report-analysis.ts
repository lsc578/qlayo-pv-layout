import {cabinetCapacityList,cabinetCapacityIssue,dcAcRatio,inverterSelectionCount,inverterSelectionFormula,inverterSelectionPower,type ElectricalConfig} from './electrical-config';
import {formatOrientation,projectStatistics,type GenerationGroup} from './project-statistics';
import type {RoofDesign} from './roof-project';
import {hasIrradiation,lifetimeGeneration,yieldSummary,type YieldConfig} from './yield-config';

export type LifetimeRow={year:number;annual:number;cumulative:number};
import {tx} from './i18n';

export type ReportFinding={tone:'info'|'warning'|'success';text:string};
export type ReportAnalysis={
 statistics:ReturnType<typeof projectStatistics>;
 generation:{available:boolean;annual:number;specific:number;irradiation:number;monthly:number[];lifetimeTotal:number;firstYearMonthly:number[];lifetimeRows:LifetimeRow[]}|null;
 electrical:{inverterPower:number;inverterCount:number;formula:string;cabinets:number[];gridVoltage:number;gridPoint:string;ratio:number;issue:string|null};
 coverage:{roofUtilization:number;carportUtilization:number};
 findings:ReportFinding[];
};

const f1=(v:number)=>Math.round(v*10)/10;
const f2=(v:number)=>Math.round(v*100)/100;

/** Derives the analytical content of the scheme report from the current project state. */
export function analyzeReport(roofs:RoofDesign[],electrical:ElectricalConfig,yieldConfig:YieldConfig,dcCapacity:number,pending:string[]):ReportAnalysis{
 const statistics=projectStatistics(roofs);
 const t=statistics.total;
 const invPower=inverterSelectionPower(electrical);
 const invCount=inverterSelectionCount(electrical);
 const cabinets=cabinetCapacityList(electrical);
 const ratio=dcAcRatio(dcCapacity,electrical);
 const issue=cabinetCapacityIssue(electrical);

 const generation=hasIrradiation(yieldConfig)?(()=>{
  const s=yieldSummary(yieldConfig,dcCapacity);
  const lifetime=lifetimeGeneration(yieldConfig,s.annualGeneration);
  let running=0;
  const lifetimeRows:LifetimeRow[]=lifetime.rows.map(row=>{
   running+=row.annual;
   return {year:row.year,annual:row.annual,cumulative:running};
  });
  return {
   available:true,annual:s.annualGeneration,specific:s.specificYield,irradiation:s.annualIrradiation,monthly:s.monthly,
   lifetimeTotal:lifetime.total,
   firstYearMonthly:s.monthly.map(v=>f1(v)),
   lifetimeRows,
  };
 })():null;

 const roofUtilization=t.slopeArea>0?t.occupiedArea/t.slopeArea:0;
 const carportUtilization=t.carportArea>0?t.capacity/(t.carportArea*0.2):0;
 const findings:ReportFinding[]=[];

 if(!roofs.length){
  findings.push({tone:'warning',text:tx('当前项目没有可布置区域，报告仅包含汇总口径说明。')});
 }
 if(invPower>0&&dcCapacity>0){
  if(ratio>1.3){
   findings.push({tone:'warning',text:tx('直流/交流容配比 {0} 偏高，建议增加逆变器容量或复核组件配置，以降低限电风险。',f2(ratio))});
  }else if(ratio<0.8){
   findings.push({tone:'warning',text:tx('直流/交流容配比 {0} 偏低，逆变器容量利用率不足，可复核经济性。',f2(ratio))});
  }else{
   findings.push({tone:'success',text:tx('直流/交流容配比 {0} 处于常见方案区间，配置基本合理。',f2(ratio))});
  }
 }
 if(issue){
  findings.push({tone:'warning',text:issue});
 }
 if(generation){
  findings.push({tone:'info',text:tx('按当前辐照与系统效率测算，首年等效利用小时约 {0} h；25 年累计发电量约 {1} kWh。',Math.round(generation.specific),Math.round(generation.lifetimeTotal))});
 }
 if(roofUtilization>0){
  findings.push({tone:'info',text:tx('屋面组件占用面积占展开面积 {0}%，其余空间可用于检修通道与运维。',Math.round(roofUtilization*100))});
 }
 if(t.lightweightCapacity>0&&t.capacity>0){
  findings.push({tone:'info',text:tx('轻质组件装机 {0} kWp，占总量 {1}%，适用于承重受限区域。',f1(t.lightweightCapacity),Math.round(t.lightweightCapacity/t.capacity*100))});
 }

 return {statistics,generation,electrical:{inverterPower:invPower,inverterCount:invCount,formula:inverterSelectionFormula(electrical),cabinets,gridVoltage:electrical.gridVoltage,gridPoint:electrical.gridPoint,ratio,issue},coverage:{roofUtilization,carportUtilization},findings};
}

/** Human-readable label for a generation group (module + tilt + orientation). */
export function groupLabel(g:GenerationGroup):string{
 const spec=`${f1(g.module.power)} W · ${f2(g.module.width)}×${f2(g.module.length)} m`;
 const tilt=`${f1(g.tilt)}°`;
 const azimuth=g.azimuth===null?tx('水平'):formatOrientation(g.azimuth);
 return `${spec} · ${tx('倾角')} ${tilt} · ${azimuth}`;
}
