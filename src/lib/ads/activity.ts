export function latestActivity(
  account: string | undefined,
  plans: {id:string;account:string;config:string}[] = [],
  logs: {id:string;msg:string;created:string}[] = [],
) {
  if (!account) return;
  const names = new Map(plans.filter(p=>p.account===account).map(p=>[p.id,p.config]));
  // API returns newest first. A message can also be a recommendation or failure.
  const log = logs.find(l=>names.has(l.id));
  if (log) return {...log, name: JSON.parse(names.get(log.id)!).name};
}
