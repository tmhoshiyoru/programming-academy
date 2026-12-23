import test from 'node:test';
import assert from 'node:assert/strict';
import {parseList,parseTasks,indexFor,dartScore} from '../src/lib/lucky-draw.mjs';

test('roster recognizes classroom separators and reports repeated names',()=>{
  assert.deepEqual(parseList(' 01,02、03，01\n04 05;05；06\t07',true),{
    entries:['01','02','03','04','05','06','07'],duplicates:2
  });
  assert.deepEqual(parseList('Ada L.\nGrace Hopper，  張 三  ',false).entries,['Ada L.','Grace Hopper','張 三']);
  assert.deepEqual(parseList(' \n，，',true).entries,[]);
});
test('tasks preserve spaces, repeated roles, and order',()=>{
  assert.deepEqual(parseTasks('拍攝 A 組\n記錄員、記錄員\r\n'),['拍攝 A 組','記錄員','記錄員']);
});
test('large pools can be drawn down to the last unique entry',()=>{
  const pool=Array.from({length:1000},(_,i)=>i);
  const winners=new Set();
  while(pool.length){
    const i=indexFor(pool.length);
    assert.ok(Number.isInteger(i)&&i>=0&&i<pool.length);
    winners.add(pool.splice(i,1)[0]);
  }
  assert.equal(winners.size,1000);
  assert.throws(()=>indexFor(0),RangeError);
});
test('dartboard uses the displayed bullseye, clockwise sectors and rings',()=>{
  assert.deepEqual([[0,0],[0,13],[0,-70],[0,-115],[80,0],[-80,0],[0,85],[0,122]].map(v=>dartScore(...v)),[50,25,60,40,6,11,3,0]);
});

import { dealSticks } from '../src/lib/lucky-draw.mjs';
test('each visible stick represents a different name without consuming the list', () => {
  for (const length of [0, 1, 3, 7, 8, 300]) {
    const people = Array.from({length}, (_, i) => String(i));
    const original = people.slice();
    const dealt = dealSticks(people);
    assert.equal(dealt.length, Math.min(7,length));
    assert.equal(new Set(dealt).size, dealt.length);
    assert.ok(dealt.every(name => people.includes(name)));
    assert.deepEqual(people, original);
  }
});
