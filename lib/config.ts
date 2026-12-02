import raw from '../campus.json';
import type { Block } from './types';

export const campus = raw;
export const directory: Block[] = campus.blocks.map(block => ({
  id:block.id, name:block.name, floors:block.floors.map(floor => ({
    id:floor.id, name:floor.name, rooms:floor.rooms.map(room => {
      return { id:room.id, name:room.name, active:!campus.inactiveRoomIds.includes(room.id) };
    })
  }))
}));

export function findRoom(blockId:string, floorId:string, roomId:string) {
  const block=directory.find(x=>x.id===blockId);
  const floor=block?.floors.find(x=>x.id===floorId);
  const room=floor?.rooms.find(x=>x.id===roomId && x.active);
  return room && floor && block ? { block, floor, room, label:`${block.name} · ${room.name}` } : null;
}

export function istMinutes(date=new Date()) {
  const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
  return Number(p.find(x=>x.type==='hour')?.value)*60+Number(p.find(x=>x.type==='minute')?.value);
}
export function toMinutes(time:string) { const [h,m]=time.split(':').map(Number); return h*60+m; }
export function isOpen(date=new Date()) { const m=istMinutes(date); return m>=toMinutes(campus.hours.open) && m<toMinutes(campus.hours.close); }
export function windows(date=new Date()) {
  const m=istMinutes(date);
  return campus.breaks.map(x=>({ ...x, available:isOpen(date) && m<toMinutes(x.start)-5 }));
}
export function windowLabel(id:string, date=new Date()) {
  if(id==='asap') return isOpen(date) ? `As soon as available · ${campus.delivery.etaMin}–${campus.delivery.etaMax} min` : null;
  const w=windows(date).find(x=>x.id===id && x.available);
  return w ? `${w.label} · ${w.start}–${w.end}` : null;
}
export function nextWindow(date=new Date()) {
  const m=istMinutes(date);
  if(m<toMinutes(campus.hours.open)) return `today at ${campus.hours.open}`;
  if(m>=toMinutes(campus.hours.close)) return `tomorrow at ${campus.hours.open}`;
  const next=campus.breaks.find(x=>toMinutes(x.start)>m+5);
  if(next && m<toMinutes(campus.hours.close)) return `${next.label} at ${next.start}`;
  return `tomorrow at ${campus.hours.open}`;
}
