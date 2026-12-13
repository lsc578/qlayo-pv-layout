import {valid,type PVArray} from './domain';
import {MAX_PROJECT_PANELS} from './project-limits';
import {tx} from './i18n';

/** Apply a parameter patch to one array, keeping its identity and trimming its name. */
export function applyArrayEdit(base:PVArray,patch:Partial<PVArray>):PVArray{
 return {...base,...patch,name:(patch.name??base.name).trim()};
}

/** Validate an edited array before it is written to the project. */
export function validateArrayEdit(a:PVArray):string|null{
 if(!a.name.trim())return tx('请输入阵列名称');
 if(!Number.isInteger(a.rows)||a.rows<1||a.rows>100)return tx('行数需为 1–100 的整数');
 if(!Number.isInteger(a.columns)||a.columns<1||a.columns>100)return tx('列数需为 1–100 的整数');
 if(a.rows*a.columns>MAX_PROJECT_PANELS)return tx('单个阵列最多 {0} 块组件',MAX_PROJECT_PANELS);
 if(![a.x,a.z,a.tilt,a.azimuth].every(Number.isFinite))return tx('位置和角度必须是数字');
 if(!valid(a))return tx('阵列参数无效，请检查组件规格与间距');
 return null;
}
