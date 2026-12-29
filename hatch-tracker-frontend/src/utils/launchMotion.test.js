import {describe,it,expect} from "vitest";
import {launchParticle} from "./launchMotion";
const start={x:195,y:420,size:220},target={x:40,y:40,size:44},viewport={width:390,height:844};
describe("launch particle motion",()=>{
    it("starts at the sampled logo pixel, travels toward the right and ends at the header",()=>{
        const p={x:0,y:0,angle:0};
        expect(launchParticle(p,0,start,target,viewport)).toMatchObject({x:195,y:420,alpha:1});
        const halfway=launchParticle(p,.65,start,target,viewport);
        expect(halfway.x).toBeGreaterThan(start.x);
        expect(halfway.y).toBeLessThan(start.y);
        const finish=launchParticle(p,1,start,target,viewport);
        expect(finish).toMatchObject({x:40,y:40,alpha:0});
    });
    it("shrinks a particle and places it within the destination logo",()=>{
        const p={x:.25,y:-.25,angle:1};
        const initial=launchParticle(p,0,start,target,viewport);
        const end=launchParticle(p,1,start,target,viewport);
        expect(end.size).toBeLessThan(initial.size);
        expect(end.x).toBeCloseTo(51);
        expect(end.y).toBeCloseTo(29);
    });
});
