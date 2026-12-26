import test from 'node:test';
import assert from 'node:assert/strict';
import {solveMathQuestion} from '../lib/aiMath.ts';
test('arithmetic precedence, parentheses, signed powers and roots',()=>{
  for(const [q,n] of [['What is 2 + 3 * 4?','14'],['calculate (2+3)*4','20'],['-2^2','-4'],['2^3^2','512'],['sqrt(81)+1','10'],['8÷2×3','12']])assert.equal(solveMathQuestion(q)?.reply.split('\n')[0],n);
});
test('percentages and linear equations have verifiable answers',()=>{
  assert.match(solveMathQuestion('what is 17% of 250?').reply,/^42\.5/);
  assert.match(solveMathQuestion('solve 2x + 3 = 11').reply,/^x = 4\n/);
  assert.match(solveMathQuestion('solve 2(x+3)=14').reply,/^x = 4\n/);
  assert.match(solveMathQuestion('x+1=x+1').reply,/Every real/);
  assert.match(solveMathQuestion('x+1=x+2').reply,/no solution/);
});
test('rejects prose, unsafe input and unsupported non-linear maths honestly',()=>{
  for(const q of ['My account is 1234','2+3;fetch()','how old is x in 2024','x^2=4 with working','3'.repeat(241)])assert.equal(solveMathQuestion(q),null);
  assert.match(solveMathQuestion('1/0').reply,/Division by zero/);
  assert.match(solveMathQuestion('x*x=4').reply,/linear equations/);
  assert.match(solveMathQuestion('2^999999').reply,/bounded/);
});
