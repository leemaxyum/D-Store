export type Product = { id:string; name:string; category:string; size:string; pricePaise:number; stock:number; color:string; emoji:string; image:string; description:string; available:boolean };
export type Room = { id:string; name:string; active:boolean };
export type Floor = { id:string; name:string; rooms:Room[] };
export type Block = { id:string; name:string; floors:Floor[] };
export type OrderStatus = 'placed'|'accepted'|'packing'|'out_for_delivery'|'delivered'|'cancelled';
export type OrderItem = { productId:string; name:string; size:string; pricePaise:number; quantity:number };
export type Order = { id:number; reference:string; trackingToken:string; status:OrderStatus; createdAt:string; updatedAt:string; studentName:string; mobile:string; blockId:string; destination:string; roomId:string; handoffNote:string; deliveryWindow:string; subtotalPaise:number; feePaise:number; totalPaise:number; cancelReason:string|null; items:OrderItem[] };
