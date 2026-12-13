import {describe,expect,it} from 'vitest';
import {
  findRadiationCity,
  radiationFromCity,
  radiationFromManual,
  searchRadiationCities,
  validRadiation,
} from './city-radiation';
import {matchCity} from './location-presets';

describe('city radiation search',()=>{
 it('finds a city by Chinese name',()=>{
  expect(searchRadiationCities('南京')[0]?.shortName).toBe('南京');
 });
 it('finds a city by pinyin',()=>{
  expect(searchRadiationCities('nanjing')[0]?.shortName).toBe('南京');
 });
 it('finds a city by initials',()=>{
  expect(searchRadiationCities('nj')[0]?.shortName).toBe('南京');
 });
 it('finds a city by English name',()=>{
  expect(searchRadiationCities('Beijing')[0]?.shortName).toBe('北京');
 });
 it('finds cities inside a province by pinyin',()=>{
  const results=searchRadiationCities('jiangsu');
  expect(results.length).toBeGreaterThan(5);
  expect(results.every(city=>city.province==='江苏省')).toBe(true);
 });
 it('resolves coordinates from a pinyin address',()=>{
  const city=matchCity('nanjing');
  expect(city).toBeDefined();
  expect(city!.latitude).toBeGreaterThan(31);
  expect(city!.latitude).toBeLessThan(33);
 });
});

describe('radiation data',()=>{
 it('provides twelve monthly values for a library city',()=>{
  const city=findRadiationCity('北京市');
  expect(city).toBeDefined();
  const data=radiationFromCity(city!);
  expect(data.monthly).toHaveLength(12);
  expect(validRadiation(data)).toBe(true);
 });
 it('derives annual totals from manual monthly input',()=>{
  const data=radiationFromManual(Array(12).fill(4));
  expect(data.annualDay).toBeCloseTo(4,6);
  expect(data.annualYear).toBeCloseTo(1460,3);
  expect(data.manual).toBe(true);
  expect(validRadiation(data)).toBe(true);
 });
 it('keeps an explicitly entered annual total',()=>{
  const data=radiationFromManual(Array(12).fill(4),1500);
  expect(data.annualYear).toBe(1500);
 });
});
