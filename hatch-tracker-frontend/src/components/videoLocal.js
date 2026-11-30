export const LIMIT=90*1024*1024;
// Streaming playback/canvas capture avoids reading the original into a giant ArrayBuffer.
export async function compressLocal(file,quality,signal,progress){
 const video=document.createElement('video'); const url=URL.createObjectURL(file);video.src=url;video.playsInline=true;video.preload='metadata';
 let recorder,stream,audio,frame,source;
 try{
  await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(new Error('Video format cannot be decoded. Compress externally first.'));signal.addEventListener('abort',()=>reject(new DOMException('Cancelled','AbortError')),{once:true});});
  signal.throwIfAborted();
  if(!Number.isFinite(video.duration)||video.duration<=0)throw new Error('Unknown video duration.');
  const modes={fast:[480,800000],balanced:[720,1500000],high:[1080,3000000]};const [height,target]=modes[quality];
  const bitrate=Math.min(target,Math.floor(LIMIT*8*.9/video.duration)-96000);if(bitrate<250000)throw new Error('Video is too long. Trim it before uploading.');
  const canvas=document.createElement('canvas');const scale=Math.min(1,height/Math.min(video.videoWidth,video.videoHeight),1920/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.max(2,Math.floor(video.videoWidth*scale/2)*2);canvas.height=Math.max(2,Math.floor(video.videoHeight*scale/2)*2);
  if(!window.MediaRecorder||!canvas.captureStream||!window.AudioContext)throw new Error('Local compression unsupported. Choose an externally compressed video.');
  const mime=['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));if(!mime)throw new Error('No supported video encoder.');
  audio=new AudioContext();await audio.resume();source=audio.createMediaElementSource(video);const dest=audio.createMediaStreamDestination();source.connect(dest);stream=canvas.captureStream(30);dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
  recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:bitrate,audioBitsPerSecond:96000});const chunks=[];let bytes=0;
  const result=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{bytes+=e.data.size;if(bytes>LIMIT){reject(new Error('Compressed video exceeds 90 MiB. Choose lower quality.'));if(recorder.state!=='inactive')recorder.stop();}else chunks.push(e.data);};recorder.onerror=()=>reject(new Error('Video encoding failed.'));recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType.split(';')[0]}));signal.addEventListener('abort',()=>reject(new DOMException('Cancelled','AbortError')),{once:true});video.onended=()=>{if(recorder.state!=='inactive')recorder.stop();};video.onerror=()=>reject(new Error('Video decoding failed.'));});
  const ctx=canvas.getContext('2d');const draw=()=>{ctx.drawImage(video,0,0,canvas.width,canvas.height);progress(Math.min(99,Math.floor(video.currentTime/video.duration*100)));frame=requestAnimationFrame(draw);};
  recorder.start(1000);video.play().then(draw).catch(()=>{if(recorder.state!=='inactive')recorder.stop();});const blob=await result;if(!video.ended||!blob.size)throw new Error('Encoding stopped before video finished.');progress(100);return new File([blob],blob.type==='video/mp4'?'feedback.mp4':'feedback.webm',{type:blob.type});
 }finally{cancelAnimationFrame(frame);video.pause();if(recorder&&recorder.state!=='inactive')recorder.stop();stream?.getTracks().forEach(t=>t.stop());if(audio)await audio.close();video.removeAttribute('src');video.load();URL.revokeObjectURL(url);}
}
export function directUpload(auth,file,signal,progress){return new Promise((resolve,reject)=>{const xhr=new XMLHttpRequest();xhr.open('POST',auth.url);xhr.upload.onprogress=e=>{if(e.lengthComputable)progress(Math.round(e.loaded/e.total*100));};xhr.onload=()=>{if(xhr.status>=200&&xhr.status<300)resolve();else reject(new Error(`Cloudinary upload failed (HTTP ${xhr.status}).`));};xhr.onerror=()=>reject(new Error('Cloudinary connection failed.'));xhr.onabort=()=>reject(new DOMException('Cancelled','AbortError'));signal.addEventListener('abort',()=>xhr.abort(),{once:true});signal.throwIfAborted();const body=new FormData();Object.entries(auth.params).forEach(([k,v])=>body.append(k,v));body.append('file',file);xhr.send(body);});}
