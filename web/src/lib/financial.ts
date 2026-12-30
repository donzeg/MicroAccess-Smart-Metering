import type { AedcBillCheck, AedcBillInput } from './types.js';

export interface BillHistory {
  kind:'bill'|'payment'; date:string; amountKobo:number;
}
export interface InvoiceDraft {
  id:string; bill:Partial<AedcBillInput>; history:BillHistory[]; complete:boolean; checks?:AedcBillCheck[];
}
export interface Register {
  bills:{id:string; document:string|null; paid:number; pending:number}[];
  history:{bill:string; account:string; kind:string; date:string; amount:number}[];
  owner:boolean;
}
interface Transaction {
  id:string; reference:string; date:string; amount:number;
}
interface Period {
  id:string; start:string; end:string; actor:string; date:string;
}
export interface Report {
  from:string; to:string; missing:string[]; issues:number;
  periods:Period[]; closed?:Period; approve:boolean; record:boolean;
  totals:{receipts:number; returned:number; net:number; paid:number; balance:number; outstanding:number; units:number; billed:number};
  bills:{id:string; number:string; account:string; cycle:string; start:string; end:string; due:string|null; units:number;
    charge:number; total:number; arrears:number; paid:number; pending:number; document:string|null; in_period:boolean; outstanding?:number}[];
  payments:(Transaction & {actor:string; reviewer:string|null; proof:string; allocations:{bill:string; id:string; amount:number}[]})[];
  credits:(Transaction & {payer:string; account:string; fee:number|null; kind:string; orders:string[]|null})[];
  debits:(Transaction & {beneficiary:string})[];
  refunds:(Transaction & {purchase:string})[];
  outstandingOrders:(Transaction & {method:string})[];
  excluded:{bank_id:string; reference:string; direction:string; date:string; reason:string; actor:string}[];
  changes:{actor:string; action:string; target:string; detail:{reason?:string;reference?:string}; created_at:string}[];
}
export const currency = (kobo:number) => new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(kobo/100);
export const documentLink = (id:string) => '/financial-reconciliation/document/'+id;
export const today = () => new Date(Date.now()+3600000).toISOString().slice(0,10);
export function period(day:string,quarter:boolean) {
  const year=Number(day.slice(0,4));
  const month=Number(day.slice(5,7))-1;
  const start=quarter ? month-month%3 : month;
  const end=new Date(Date.UTC(year,start+(quarter?3:1),0)).toISOString().slice(0,10);
  return {from:new Date(Date.UTC(year,start,1)).toISOString().slice(0,10),to:end>today()?today():end};
}
