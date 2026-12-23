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

import { readFlick, dartLanding } from '../src/lib/lucky-draw.mjs';
test('a tap, reverse gesture, small jitter or letting go after stopping never fires',()=>{
  for(const [dx,dy,at] of [[0,0,100],[30,5,100],[4,-3,100],[80,0,100],[0,-90,260]]){
    assert.equal(readFlick([{x:0,y:0,t:0},{x:dx,y:dy,t:100}],at,300),null);
  }
});
test('identical endpoints with different speeds land low, high or off the board',()=>{
  const up=ms=>readFlick(Array.from({length:9},(_,i)=>({x:100,y:200-i*9,t:i*ms/8})),ms,300);
  assert.equal(dartScore(up(100).x,up(100).y),50);
  assert.ok(up(150).y>0 && up(80).y<0);
  assert.ok(up(220).y>120 && up(25).y< -120);
  assert.equal(dartScore(0,up(220).y),0);
  assert.ok(dartLanding(-.2,1).x<0 && dartLanding(.2,1).x>0);
});
test('flick uses final stroke, independent of initial hold, position and screen size',()=>{
  const samples=[{x:0,y:0,t:0},{x:100,y:400,t:400},{x:100,y:400,t:700},{x:106,y:380,t:720},{x:112,y:360,t:740},{x:118,y:340,t:760}];
  const a=readFlick(samples,760,300);
  const b=readFlick(samples.map(s=>({...s,x:s.x*2+20,y:s.y*2-9})),760,600);
  assert.deepEqual(a,b);assert.ok(a.x>0);
  const mid=Array.from({length:7},(_,i)=>({x:0,y:-12*i,t:i*20+(i?500:0)}));
  assert.deepEqual(readFlick(mid,625,300),readFlick(mid.map((s,i)=>({...s,t:20*i})),125,300));
});
