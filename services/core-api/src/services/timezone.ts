// Convert a property's local check-in time using the IANA zone rules, including DST.
export function checkInInstant(date: string, time: string, timezone = 'UTC') {
  const [year,month,day] = date.split('-').map(Number);
  const [hour,minute] = time.split(':').map(Number);
  const desired = Date.UTC(year,month-1,day,hour,minute);
  let instant = desired;
  const formatter = new Intl.DateTimeFormat('en-GB',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  for(let i=0;i<3;i++) {
    const p = Object.fromEntries(formatter.formatToParts(new Date(instant)).map(v=>[v.type,v.value]));
    instant += desired-Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day),Number(p.hour),Number(p.minute));
  }
  return new Date(instant);
}
