export type PhysicsPoint={x:number;y:number};
export class Body {
 constructor(x:number,y:number,vertices:PhysicsPoint[],options?:{radius?:number;bounce?:number;friction?:number;density?:number;static?:boolean});
 static rectangle(x:number,y:number,w:number,h:number,options?:{bounce?:number;friction?:number;density?:number;static?:boolean}):Body;
 x:number;y:number;vx:number;vy:number;angle:number;omega:number;static:boolean;invMass:number;invInertia:number;sleeping:boolean;group:number;
 aabb:{minX:number;minY:number;maxX:number;maxY:number};sync():void;wake():void;force(x:number,y:number,point?:PhysicsPoint):void;impulse(x:number,y:number):void;
}
export class World{constructor(w:number,h:number);bodies:Body[];bounds:Body[];gravity:number;gravityX:number;ceiling:number;onImpact:((a:Body,b:Body,speed:number,point:PhysicsPoint)=>void)|null;resize(w:number,h:number):void;add(body:Body):Body;remove(body:Body):void;step(dt:number):void;clear():void}
export const Physics:{Body:typeof Body;World:typeof World};
