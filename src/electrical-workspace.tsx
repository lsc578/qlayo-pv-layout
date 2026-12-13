import {useState} from 'react';
import {ElectricalPanel} from './electrical-panel';
import {YieldPanel} from './yield-panel';
import {Icon} from './workbench-ui';
import {tx} from './i18n';
import type {ElectricalConfig} from './electrical-config';
import type {YieldConfig} from './yield-config';
import type {SunSettings} from './sun-position';
import './electrical-workspace.css';

type Props={
 dcCapacity:number;
 config:ElectricalConfig;
 yieldConfig:YieldConfig;
 sunSettings:SunSettings;
 address:string;
 disabled?:boolean;
 onChange:(config:ElectricalConfig)=>void;
 onYieldChange:(config:YieldConfig)=>void;
};

/** The AC configuration step now hosts two pages: equipment configuration and generation simulation. */
export function ElectricalWorkspace({dcCapacity,config,yieldConfig,sunSettings,address,disabled,onChange,onYieldChange}:Props){
 const [tab,setTab]=useState<'ac'|'yield'>('ac');
 return <div className="electrical-workspace">
  <div className="electrical-workspace-tabs" role="tablist" aria-label={tx('交流配置功能')}>
   <button type="button" role="tab" aria-selected={tab==='ac'} className={tab==='ac'?'is-active':''} onClick={()=>setTab('ac')}><Icon name="ac-config"/>{tx('交流配置')}</button>
   <button type="button" role="tab" aria-selected={tab==='yield'} className={tab==='yield'?'is-active':''} onClick={()=>setTab('yield')}><Icon name="chart"/>{tx('发电量模拟')}</button>
  </div>
  {tab==='ac'
   ?<ElectricalPanel dcCapacity={dcCapacity} config={config} disabled={disabled} onChange={onChange}/>
   :<YieldPanel dcCapacity={dcCapacity} config={yieldConfig} sunSettings={sunSettings} address={address} disabled={disabled} onChange={onYieldChange}/>}
 </div>;
}
