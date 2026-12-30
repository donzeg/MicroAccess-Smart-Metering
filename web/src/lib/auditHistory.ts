import { changeLabels, roleLabels, type AuditEntry, type StaffRole } from './administration.js';

const labels: Record<string,string> = {
  'staff.saved':'Staff account saved', 'staff.email_verified':'Work email verified',
  'staff.security':'Sign-in details updated', 'staff.notifications_assigned':'Group notifications assigned',
  'staff.subscription_updated':'Subscription updated', 'staff.subscriptions_paused':'Subscriptions paused',
  'staff.subscriptions_resumed':'Subscriptions resumed', 'site.saved':'Site saved',
  'aedc.bill':'AEDC bill recorded', 'aedc.corrected':'AEDC bill corrected',
  'transfer.approved':'Bank transfer approved', 'payment.correction':'Payment correction requested',
  'payment.close':'Payment closed', 'refund.bank':'Bank refund recorded', 'refund.meter':'Meter reversal recorded',
  'branding.updated':'Customer branding updated', 'settings.sender_name':'Sender name updated',
  'customer.revoke':'Customer sessions revoked', 'customer.suspend':'Customer access suspended',
  'customer.restore':'Customer access restored', 'meter.issued':'Meter assigned', 'meter.ended':'Meter assignment ended',
  'support.reply':'Customer reply sent', 'support.assigned':'Conversation assigned', 'support.sent':'Customer message sent', 'notice.published':'Customer notice published',
  'bank.import':'Deposits imported', 'bank.debits':'Debits imported', 'bank.closed':'Bank day closed',
  'finance.payment':'AEDC payment recorded', 'finance.confirm':'Payment confirmed', 'finance.void':'Payment voided',
  'finance.payout':'Payout matched', 'finance.undoPayout':'Payout match removed', 'finance.exclude':'Bank entry excluded',
  'finance.restore':'Bank entry restored', 'finance.statement':'Statement recorded',
  'finance.close':'Reconciliation closed', 'finance.reopen':'Reconciliation reopened'
};
const fields: Record<string,string> = {
  accountEnding:'Account ending', active:'Account status', sites:'Site access', roles:'Roles', passwordReset:'Password reset',
  invitationSent:'Email invitation sent', passwordChanged:'Password changed', method:'Verification method',
  announcement:'Announcement', assignee:'Assigned to', recipients:'Recipients', pendingVerification:'Awaiting email verification', number:'Bill number', due:'Total amount due',
  amountKobo:'Amount', reviewer:'Reviewed by', note:'Decision note', reference:'Reference',
  topic:'Notification', frequency:'Delivery', time:'Time (WAT)', attachment:'Attachment',
  from:'From', to:'To', effectiveAt:'Effective from', minimumKobo:'Minimum purchase',
  maximumKobo:'Maximum purchase', secondApprovalKobo:'Second approval threshold', manualEnabled:'Bank transfers',
  gatewayEnabled:'Online payments', tariffKobo:'Tariff per kWh', tariffNgnPerKwh:'Tariff per kWh',
  vatRatePercent:'VAT rate', previousActualReadingKwh:'Previous reading',latestActualReadingKwh:'Latest reading',
  currentBillNgn:'Current bill', netArrearsNgn:'Net arrears', paymentNgn:'Payment shown',
  totalAmountDueNgn:'Total amount due', vatAmountNgn:'VAT', energyChargeNgn:'Energy charge',
  billedUnitsKwh:'Billed energy', fee:'Fee', added:'Imported', duplicates:'Duplicates skipped',
  suspended:'Customer access', bank:'Bank entry', debit:'Debit entry', deposit:'Deposit entry'
};
const values: Record<string,string> = {
  invitation:'Email invitation', off:'In-app only', immediate:'Immediate', daily:'Daily', weekly:'Weekly',
  monthly:'Monthly', recorded:'On bill entry', none:'No attachment', pdf:'PDF', excel:'Excel', both:'PDF and Excel'
};
const money = new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'});
const date = new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lagos'});
const words = (key:string) => key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_.]/g,' ')
  .replace(/^./,letter=>letter.toUpperCase());
const record = (v:unknown):Record<string,unknown> =>
  v && typeof v==='object' && !Array.isArray(v) ? v as Record<string,unknown> : {};

export function actionLabel(action:string, detail?:Record<string,unknown>) {
  if (action==='staff.saved' && detail) return detail.before===null ? 'Staff account created' : 'Staff account updated';
  if (action==='site.saved' && detail) return detail.before===null ? 'Site created' : 'Site updated';
  const [category,kind] = action.split('.');
  if (category==='settings' && changeLabels[kind]) return changeLabels[kind]+' updated';
  if (kind==='requested' && changeLabels[category]) return changeLabels[category]+' requested';
  if (category==='approval' && detail) return (changeLabels[String(detail.kind)] || 'Request')+' '+kind;
  return labels[action] ?? words(action);
}

function format(key:string,value:unknown):string {
  if (value===null && key==='sites') return 'All sites';
  if (value===null || value===undefined || value==='') return '—';
  if (key==='active') return value ? 'Active' : 'Inactive';
  if (key==='manualEnabled' || key==='gatewayEnabled') return value ? 'Enabled' : 'Disabled';
  if (key==='suspended') return value ? 'Suspended' : 'Active';
  if (typeof value==='boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map(v=>format(key,v)).join(', ') || 'None';
  if (key==='roles') return roleLabels[value as StaffRole] ?? words(String(value));
  if (key==='accountNumber') return 'Ending in '+String(value).slice(-4);
  if (key.endsWith('Kobo') || key==='fee') return money.format(Number(value)/100);
  if (key.endsWith('Ngn') || key==='due' || key==='tariffNgnPerKwh') return money.format(Number(value));
  if (key.endsWith('Kwh')) return value+' kWh';
  if (key==='vatRatePercent') return value+'%';
  if (key==='time') return value+' WAT';
  if (typeof value==='string' && /^\d{4}-\d\d-\d\d$/.test(value)) return new Date(value).toLocaleDateString('en-GB',{dateStyle:'medium',timeZone:'Africa/Lagos'});
  if (key==='effectiveAt') return date.format(new Date(String(value)))+' WAT';
  if (key==='kind') return changeLabels[String(value)] ?? words(String(value));
  if (['frequency','method','attachment','status','direction'].includes(key)) return values[String(value)] ?? words(String(value));
  return String(value);
}

export function formatAuditFields(input:unknown, prefix=''):Record<string,string> {
  const result:Record<string,string> = {};
  const item = record(input);
  for (const [raw,value] of Object.entries(item)) {
    if (['id','changeId','proof','recordedBy','createdAt','updatedAt','payment','period','before','after','schedules'].includes(raw)) continue;
    const key = ({permissions:'roles',display_name:'displayName'} as Record<string,string>)[raw] ?? raw;
    const label = prefix + (fields[key] ?? words(key));
    if (key==='orders' && Array.isArray(value)) result['Purchases matched'] = String(value.length);
    else if (key==='allocations' && Array.isArray(value)) {
      value.forEach((allocation,i)=>{result['Bill allocation '+(i+1)] = format('amountKobo',record(allocation).amount);});
    } else if (Array.isArray(value) && value.some(v=>typeof v==='object')) {
      value.forEach((v,i)=>Object.assign(result,formatAuditFields(v,label+' '+(i+1)+' · ')));
    } else if (value && typeof value==='object' && !Array.isArray(value)) {
      Object.assign(result,formatAuditFields(value,label+' · '));
    } else if (key!=='time' || !['off','immediate','recorded'].includes(String(item.frequency))) {
      result[label] = format(key,value);
    }
  }
  return result;
}

export function describe(entry:AuditEntry, topics:Record<string,string>) {
  const {action,detail,target,order_reference} = entry;
  const bill = action.startsWith('aedc.');
  const title = actionLabel(action,detail);
  const when = date.format(new Date(entry.created_at))+' WAT';
  const amount = detail.amountKobo != null ? format('amountKobo',detail.amountKobo) : '';
  let subject = target==='all-sites' ? 'All sites' : target==='customer-portal' ? 'Customer portal' : target;
  if (bill) subject = 'Bill '+(detail.number ?? record(detail.after).billNumber ?? '');
  else if (order_reference) subject = order_reference.length > 24
    ? 'Purchase ending in '+order_reference.slice(-8) : order_reference;
  else if (action==='staff.subscription_updated') subject = String(detail.topic);
  else if (action==='site.saved') subject = String(record(detail.after).displayName ?? target);
  else if (action.startsWith('bank.') && action!=='bank.closed') subject = 'Bank statement';
  else if (action.startsWith('finance.') && detail.from) subject = format('from',detail.from)+' – '+format('to',detail.to);
  else if (action.startsWith('finance.') && detail.reference) subject = String(detail.reference);
  else if (/^[0-9a-f-]{36}$/i.test(target)) subject = action.startsWith('support.') ? 'Support case' :
    action.startsWith('notice.') ? 'Customer notice' : 'Reference '+target.slice(0,8);
  const facts = formatAuditFields(detail);
  if (order_reference) {
    facts['Order reference'] = order_reference;
    if (action==='transfer.approved' && facts.Reference) {
      facts['Bank reference'] = facts.Reference;
      delete facts.Reference;
    }
  }
  if (action.startsWith('approval.')) {
    facts['Requested by'] = facts['Reviewed by'];
    delete facts['Reviewed by'];
  }
  if (action==='staff.saved' && detail.before===null && facts['Password reset']) {
    facts['Initial password set'] = facts['Password reset'];
    delete facts['Password reset'];
  }
  if (action==='staff.email_verified' && !detail.method) facts['Verification method'] = 'Email confirmation code';
  if (action==='staff.subscriptions_paused' || action==='staff.subscriptions_resumed') {
    facts['Personal email subscriptions'] = action.endsWith('paused') ? 'Paused' : 'Active';
  }
  const before = formatAuditFields(detail.before);
  const after = formatAuditFields(detail.after);
  const compare = Object.keys(before).length>0 && Object.keys(after).length>0;
  if (!compare) Object.assign(facts,before,after);
  const changes = compare ? [...new Set([...Object.keys(before),...Object.keys(after)])]
    .filter(label=>before[label]!==after[label])
    .map(label=>({label,before:before[label] ?? '—',after:after[label] ?? '—'})) : [];
  const schedules = Array.isArray(detail.schedules) ? detail.schedules.map(value=>{
    const schedule = record(value);
    return formatAuditFields({...schedule,topic:topics[String(schedule.topic)] ?? words(String(schedule.topic))});
  }) : [];
  return {title,when,subject,amount,facts,changes,schedules,compare,bill};
}
