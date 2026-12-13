import {expect,it} from 'vitest';
import {parseAngleDraft} from './angle-input';

it('角度草稿解析支持负号、全角符号与小数中间态，并拒绝无效文本',()=>{
 expect(parseAngleDraft('45')).toBe(45);
 expect(parseAngleDraft('-12.5')).toBe(-12.5);
 expect(parseAngleDraft('−30')).toBe(-30);
 expect(parseAngleDraft('－18．25')).toBe(-18.25);
 expect(parseAngleDraft('12,5')).toBe(12.5);
 expect(parseAngleDraft('.5')).toBe(.5);
 expect(parseAngleDraft('12.')).toBe(12);
 expect(parseAngleDraft('  +0.25  ')).toBe(.25);
 expect(parseAngleDraft('')).toBeNull();
 expect(parseAngleDraft('-')).toBeNull();
 expect(parseAngleDraft('.')).toBeNull();
 expect(parseAngleDraft('12..3')).toBeNull();
 expect(parseAngleDraft('abc')).toBeNull();
});
