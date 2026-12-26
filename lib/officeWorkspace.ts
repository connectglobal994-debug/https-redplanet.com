export const TASK_STATUSES=['todo','doing','blocked','done'] as const;
export const PRIORITIES=['low','normal','high','urgent'] as const;
export type TaskStatus=typeof TASK_STATUSES[number];
export type Priority=typeof PRIORITIES[number];
export type OfficeTask={id:string;title:string;description:string|null;status:TaskStatus;priority:Priority;due_at:string|null;created_at:string;updated_at:string};
export function nairobiDate(now=new Date()){return new Date(now.getTime()+3*60*60*1000).toISOString().slice(0,10);}
export function validDate(v:unknown):v is string {
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const date=new Date(v+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===v;
}
export function taskInput(v:unknown){
 if(!v||typeof v!=='object'||Array.isArray(v))return null;
 const b=v as Record<string,unknown>;
 if(typeof b.title!=='string'||!b.title.trim()||b.title.length>140||typeof b.description!=='string'||b.description.length>1000||!PRIORITIES.includes(b.priority as Priority)||!(b.dueDate===null||validDate(b.dueDate)))return null;
 return {title:b.title.trim(),description:b.description.trim()||null,priority:b.priority as Priority,due_at:b.dueDate as string|null};
}
export function officeSummary(tasks:OfficeTask[],today:string){
 const open=tasks.filter(t=>t.status!=='done');
 const overdue=open.filter(t=>t.due_at&&t.due_at<today);
 const blocked=open.filter(t=>t.status==='blocked');
 const priority=[...open].sort((a,b)=>Number(!!b.due_at&&b.due_at<today)-Number(!!a.due_at&&a.due_at<today)||Number(b.status==='blocked')-Number(a.status==='blocked')||PRIORITIES.indexOf(b.priority)-PRIORITIES.indexOf(a.priority)||(a.due_at||'9999').localeCompare(b.due_at||'9999'));
 return {open:open.length,done:tasks.length-open.length,overdue:overdue.length,blocked:blocked.length,next:priority.slice(0,3)};
}
