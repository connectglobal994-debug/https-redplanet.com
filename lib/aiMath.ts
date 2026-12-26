/** Bounded deterministic maths for complete, supported expressions. No eval or model requests. */
type Affine = {x:number; c:number};
const scalar=(c:number):Affine=>({x:0,c});
const bounded=(v:Affine):Affine=>{
  if(!Number.isFinite(v.x)||!Number.isFinite(v.c)||Math.abs(v.x)>1e15||Math.abs(v.c)>1e15)throw Error('Result is outside the calculator range.');
  return v;
};
function parse(expression:string):Affine {
  const compact=expression.replace(/\s+/g,'').toLowerCase().replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');
  const raw=compact.match(/sqrt|(?:\d+(?:\.\d*)?|\.\d+)|[x()+*/^%-]/g)||[];
  if(!raw.length||raw.join('')!==compact||raw.length>96)throw Error('Unsupported expression.');
  const tokens:string[]=[];
  const ends=(v:string)=>/^(?:\d|\.)/.test(v)||v==='x'||v===')';
  const starts=(v:string)=>v==='x'||v==='('||v==='sqrt';
  for(const t of raw){if(tokens.length&&ends(tokens.at(-1)!)&&starts(t))tokens.push('*'); tokens.push(t);}
  let i=0;
  const take=(t:string)=>tokens[i]===t?(i++,true):false;
  function add():Affine{let a=mul();while(i<tokens.length&&['+','-'].includes(tokens[i]??'')){const op=tokens[i++];const b=mul();a=bounded({x:a.x+(op==='+'?b.x:-b.x),c:a.c+(op==='+'?b.c:-b.c)});}return a;}
  function mul():Affine{let a=unary();while(i<tokens.length&&['*','/'].includes(tokens[i]??'')){const op=tokens[i++];const b=unary();if(op==='*'){if(a.x&&b.x)throw Error('Only linear equations are supported.');a=bounded({x:a.x*b.c+a.c*b.x,c:a.c*b.c});}else{if(b.x||b.c===0)throw Error(b.c===0?'Division by zero is undefined.':'Variable denominators are not supported.');a=bounded({x:a.x/b.c,c:a.c/b.c});}}return a;}
  function unary():Affine{if(take('+'))return unary();if(take('-')){const a=unary();return {x:-a.x,c:-a.c};}return power();}
  function power():Affine{let a=atom();if(take('%'))a=bounded({x:a.x/100,c:a.c/100});if(take('^')){const b=unary();if(a.x||b.x||Math.abs(b.c)>100)throw Error('Only bounded numeric powers are supported.');a=bounded(scalar(a.c**b.c));}return a;}
  function atom():Affine{if(take('(')){const a=add();if(!take(')'))throw Error('Unclosed parentheses.');return a;}if(take('sqrt')){if(!take('('))throw Error('Use sqrt(number).');const a=add();if(!take(')')||a.x||a.c<0)throw Error('Square roots require a nonnegative number.');return bounded(scalar(Math.sqrt(a.c)));}if(take('x'))return {x:1,c:0};const t=tokens[i++];if(!t||! /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(t))throw Error('Expected a number.');return bounded(scalar(Number(t)));}
  const a=add();if(i!==tokens.length)throw Error('Unsupported expression.');return a;
}
const fmt=(n:number)=>String(Number(n.toPrecision(12)));
export function solveMathQuestion(question:string):{reply:string}|null {
  // Only accept an entire, recognizable numeric question. Never guess at prose or extract arbitrary numbers.
  const normalized=question.trim().replace(/^(?:please\s+)?(?:what is|calculate|evaluate|solve|simplify)\s+/i,'').replace(/[?]$/,'').trim();
  if(!normalized||normalized.length>240)return null;
  const expression=normalized.replace(/\bpercent\s+of\b/gi,'% *').replace(/%\s+of\b/gi,'% *');
  if(!/^(?:[\d.\s()+*/^%=×÷−x-]|sqrt)+$/i.test(expression)||! /\d/.test(expression))return null;
  try{
    const sides=expression.split('=');
    if(sides.length===1){const v=parse(sides[0]!);if(v.x)return null;return {reply:`${fmt(v.c)}\n\nCalculation: ${normalized} = ${fmt(v.c)}.\nOrder of operations: parentheses, powers, multiplication/division, then addition/subtraction. Numerical results are rounded to 12 significant digits when necessary.`};}
    if(sides.length!==2||! /x/i.test(expression))return null;
    const a=parse(sides[0]!), b=parse(sides[1]!);const coefficient=a.x-b.x, constant=b.c-a.c;
    if(coefficient===0)return {reply:constant===0?'Every real value of x satisfies this equation.':'There is no solution: the variable terms cancel but the constants do not match.'};
    const result=bounded(scalar(constant/coefficient)).c;
    return {reply:`x = ${fmt(result)}\n\n1. Collect variable terms and constants: ${fmt(coefficient)}x = ${fmt(constant)}.\n2. Divide both sides by ${fmt(coefficient)}: x = ${fmt(result)}.\n3. Check by substitution: left = ${fmt(a.x*result+a.c)}, right = ${fmt(b.x*result+b.c)}. Values are rounded when necessary.`};
  }catch(e){return {reply:(e instanceof Error?e.message:'This expression is unsupported.')+' Try a numeric expression or a linear equation in x, or choose model answers for a more complex problem.'};}
}
