'use client';
import { useEffect, useState } from 'react';
import { api, downloadFile } from '@/lib/api';
export function InventoryCalendar({ properties }: { properties: any[] }) {
  const [propertyId, setPropertyId] = useState('');
  const [start, setStart] = useState(new Date().toISOString().slice(0,10));
  const [inventory, setInventory] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const selectedId = propertyId || properties[0]?.id;
  const load = () => { if (selectedId) api.getInventory(selectedId, start).then(r => { setInventory(r.data); setError(''); }).catch(e => setError(e.message)); };
  useEffect(load, [selectedId, start]);
  const rows = inventory.flatMap(i => i.dates);
  const capacity = rows.reduce((a,r) => a+r.total,0), booked = rows.reduce((a,r) => a+r.booked,0);
  return <section className="bg-white rounded-3xl p-6 border border-ivory-300 space-y-4">
    <h2 className="font-serif text-xl font-bold">Inventory calendar</h2>
    <div className="flex flex-wrap gap-3 text-xs"><select aria-label="Calendar property" value={selectedId || ''} onChange={e => setPropertyId(e.target.value)} className="p-2 border rounded-xl w-full sm:w-auto max-w-full">{properties.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select><input aria-label="Calendar start date" type="date" min={new Date().toISOString().slice(0,10)} value={start} onChange={e => setStart(e.target.value)} className="border rounded-xl p-2"/><button onClick={() => downloadFile('/reports/bookings.csv','tripsphere-bookings.csv').catch(e => setError(e.message))} className="underline">Export bookings CSV</button></div>
    <p className="text-xs">Occupancy for displayed fortnight: {capacity ? (booked/capacity*100).toFixed(1) : '0.0'}%. Select a day to update capacity and its base rate.</p>
    {error && <p role="alert" className="text-rose-700 text-sm">{error}</p>}
    <div className="overflow-x-auto"><table className="text-xs w-full"><thead><tr><th className="p-2 text-left">Room</th>{inventory[0]?.dates.map((d:any) => <th className="p-2" key={d.date}>{d.date.slice(5)}</th>)}</tr></thead><tbody>{inventory.map(i => <tr key={i.room.id}><th className="text-left p-2">{i.room.name}</th>{i.dates.map((d:any) => <td key={d.date} className="p-1"><button aria-label={`Edit ${i.room.name} ${d.date}`} onClick={() => setEdit({ roomTypeId:i.room.id, date:d.date, totalInventory:d.total, basePrice:d.basePrice })} className="bg-forest-50 rounded-lg p-2 min-w-12">{d.available}/{d.total}<span className="block text-gray-500">{d.booked} booked</span></button></td>)}</tr>)}</tbody></table></div>
    {edit && <div role="dialog" aria-modal="true" aria-label="Edit inventory" className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4"><form className="bg-white rounded-3xl p-6 space-y-4 w-full max-w-sm" onSubmit={async e => { e.preventDefault(); setSaving(true); try { await api.updateInventory(selectedId,edit); setEdit(null); load(); } catch(err:any) {setError(err.message);} finally {setSaving(false);} }}><h3 className="font-bold">Inventory for {edit.date}</h3><label className="block text-xs">Capacity<input aria-label="Capacity" className="block border p-2 w-full" type="number" min="0" max="1000" required value={edit.totalInventory} onChange={e => setEdit({...edit,totalInventory:Number(e.target.value)})}/></label><label className="block text-xs">Base rate (USD)<input aria-label="Base rate" className="block border p-2 w-full" type="number" min="0.01" step="0.01" required value={edit.basePrice} onChange={e => setEdit({...edit,basePrice:Number(e.target.value)})}/></label><div className="flex gap-4"><button disabled={saving} className="bg-forest-900 text-white rounded-xl px-4 py-2">{saving ? 'Saving...' : 'Save inventory'}</button><button type="button" onClick={() => setEdit(null)}>Close</button></div>{error && <p role="alert" className="text-xs text-rose-700">{error}</p>}</form></div>}
  </section>;
}
