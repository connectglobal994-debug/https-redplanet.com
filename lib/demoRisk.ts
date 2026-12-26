export type DemoRisk = {riskPerTradePct:number;maxDailyLossPct:number;maxOpenPositions:number};
export function demoRiskPreview(balance:number, input:DemoRisk){
 const {riskPerTradePct:r,maxDailyLossPct:d,maxOpenPositions:n}=input;
 if (![balance,r,d,n].every(Number.isFinite)||balance<1||balance>1e9||r<.01||r>2||d<.1||d>5||d<r||!Number.isInteger(n)||n<1||n>10)return null;
 return {trade:balance*r/100,daily:balance*d/100,combined:balance*r*n/100};
}
