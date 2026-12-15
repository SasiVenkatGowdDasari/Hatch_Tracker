import {describe,it,expect} from "vitest";
import {distributionPreview} from "./distributionPreview";
const data={balance:1231,liabilities:0,partners:[{name:"Nagababu",remaining:554},{name:"Sasi",remaining:677}]};
describe("reserve distribution preview",()=>{
 it("updates both shares while retaining money",()=>expect(distributionPreview(data,"100")).toEqual({valid:true,nagababu:504,sasi:627,total:1131,bankAfter:100,nagababuRemaining:50,sasiRemaining:50}));
 it("caps smaller share",()=>expect(distributionPreview({balance:102,partners:[{name:"Nagababu",remaining:2},{name:"Sasi",remaining:100}]},"10.01").sasi).toBe(91.99));
 it("rejects invalid reserve",()=>{for(const r of ["","-1","1232","0.001"])expect(distributionPreview(data,r).valid).toBe(false);});
 it("allows zero reserve and blocks all-reserve distribution in UI",()=>{expect(distributionPreview(data,"0").total).toBe(1231);expect(distributionPreview(data,"1231").total).toBe(0);});
});
