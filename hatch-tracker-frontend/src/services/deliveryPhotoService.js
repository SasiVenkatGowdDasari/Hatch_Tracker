import {csrfPost} from "./csrfService";

export async function uploadDeliveryPhoto(id,file){
 const bitmap=await createImageBitmap(file);try{const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);let blob;for(const q of [.82,.65,.45,.25]){blob=await new Promise(r=>canvas.toBlob(r,"image/jpeg",q));if(blob&&blob.size<=900000)break;}if(!blob||blob.size>900000)throw new Error("Photo too large after compression.");const body=new FormData();body.append("file",blob,"delivery.jpg");return await csrfPost(`/delivery-photos/${id}`,body);}finally{bitmap.close();}
}
