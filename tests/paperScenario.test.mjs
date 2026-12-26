import test from 'node:test';
import assert from 'node:assert/strict';
import {paperScenario} from '../lib/paperScenario.ts';
const sample={side:'long',entry:100,stop:98,target:104,units:10,costs:2};
test('hypothetical long and short scenarios include costs',()=>{
  assert.deepEqual(paperScenario(sample),{loss:22,gain:38,exposure:1000,ratio:38/22});
  assert.deepEqual(paperScenario({...sample,side:'short',stop:102,target:96}),{loss:22,gain:38,exposure:1000,ratio:38/22});
});
test('invalid, nonfinite, reversed and excessive values fail closed',()=>{
  for(const patch of [{entry:0},{units:0},{stop:102},{target:98},{side:'short'},{costs:-1},{entry:NaN},{units:Infinity},{side:'live'},{units:1e9,entry:10000000,stop:2,target:10000001}])assert.equal(paperScenario({...sample,...patch}),null);
});
test('costs can outweigh a target gain and must not be concealed',()=>assert.equal(paperScenario({...sample,costs:50}).gain,-10));
