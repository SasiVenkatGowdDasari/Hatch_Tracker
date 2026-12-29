import {useEffect,useRef} from "react";
import {launchParticle} from "../utils/launchMotion";

const LOGO = "/icons/venkat-512.png";
const GRID = 32;
const HOLD_MS = 420;
const FLIGHT_MS = 1450;
const MAX_WAIT_MS = 2400;

function centerOf(rect) {
    return {x:rect.left+rect.width/2,y:rect.top+rect.height/2,size:Math.min(rect.width,rect.height)};
}

function sampleLogo(img) {
    const sample = document.createElement("canvas");
    sample.width=sample.height=GRID;
    const ctx=sample.getContext("2d", {willReadFrequently:true});
    if(!ctx) return [];
    ctx.drawImage(img,0,0,GRID,GRID);
    const data=ctx.getImageData(0,0,GRID,GRID).data;
    const particles=[];
    for(let y=0;y<GRID;y++) for(let x=0;x<GRID;x++){
        // Match the rounded splash artwork rather than its invisible corners.
        const dx=Math.max(0,6-Math.min(x,GRID-1-x));
        const dy=Math.max(0,6-Math.min(y,GRID-1-y));
        if(dx*dx+dy*dy>36) continue;
        const i=(y*GRID+x)*4;
        if(data[i+3]<64) continue;
        particles.push({x:(x+.5)/GRID-.5,y:(y+.5)/GRID-.5,angle:(x*17+y*23)*.35,
            color:`rgb(${data[i]},${data[i+1]},${data[i+2]})`});
    }
    return particles;
}

export default function LaunchAnimation() {
    const overlayRef=useRef(null);
    const logoRef=useRef(null);
    const canvasRef=useRef(null);
    const formedRef=useRef(null);

    useEffect(()=>{
        const overlay=overlayRef.current;
        const logo=logoRef.current;
        const canvas=canvasRef.current;
        const formed=formedRef.current;
        const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)");
        let frame=0, finished=false, timeout=0;
        const startTime=performance.now();
        let flightStart=null, origin=null, particles=null, ctx=null;
        function finish(){
            if(finished)return;
            finished=true;
            cancelAnimationFrame(frame);
            clearTimeout(timeout);
            overlay.hidden=true;
            overlay.removeAttribute("data-active");
        }
        if(reduced?.matches){finish();return;}
        function tick(now){
            if(finished)return;
            const targetEl=document.querySelector("[data-launch-logo]");
            const targetRect=targetEl?.getBoundingClientRect();
            const visible=targetRect&&targetRect.width>0&&targetRect.height>0&&targetRect.top>=0&&targetRect.top<window.innerHeight;
            if(flightStart===null){
                if(now-startTime<MAX_WAIT_MS&&(!visible||!logo.complete||!logo.naturalWidth||now-startTime<HOLD_MS)){
                    frame=requestAnimationFrame(tick);return;
                }
                if(!visible||!logo.naturalWidth){finish();return;}
                try{
                    ctx=canvas.getContext("2d");
                    particles=sampleLogo(logo);
                    if(!ctx||!particles.length){finish();return;}
                }catch{finish();return;}
                origin=centerOf(logo.getBoundingClientRect());
                flightStart=now;
                overlay.dataset.phase="flight";
            }
            if(!visible){finish();return;}
            const width=overlay.clientWidth,height=overlay.clientHeight;
            const ratio=Math.min(window.devicePixelRatio||1,1.5);
            const pixelWidth=Math.round(width*ratio),pixelHeight=Math.round(height*ratio);
            if(canvas.width!==pixelWidth||canvas.height!==pixelHeight){canvas.width=pixelWidth;canvas.height=pixelHeight;}
            ctx.setTransform(ratio,0,0,ratio,0,0);
            ctx.clearRect(0,0,width,height);
            const progress=(now-flightStart)/FLIGHT_MS;
            if(progress>=1){finish();return;}
            const target=centerOf(targetRect);
            Object.assign(formed.style,{left:targetRect.left+"px",top:targetRect.top+"px",width:targetRect.width+"px",height:targetRect.height+"px",borderRadius:getComputedStyle(targetEl).borderRadius,opacity:String(Math.max(0,Math.min(1,(progress-.82)/.18)))});

            for(const particle of particles){
                const point=launchParticle(particle,progress,origin,target,{width,height});
                ctx.globalAlpha=point.alpha;
                ctx.fillStyle=particle.color;
                ctx.fillRect(point.x-point.size/2,point.y-point.size/2,point.size,point.size);
            }
            ctx.globalAlpha=1;
            frame=requestAnimationFrame(tick);
        }
        // Hard stop avoids blocking the app on slow connections or hidden tabs.
        timeout=window.setTimeout(finish,MAX_WAIT_MS+FLIGHT_MS+100);
        frame=requestAnimationFrame(tick);
        reduced?.addEventListener?.("change",finish);
        return ()=>{
            cancelAnimationFrame(frame);clearTimeout(timeout);
            reduced?.removeEventListener?.("change",finish);
        };
    },[]);

    return <div className="launch-overlay" data-active="" ref={overlayRef} aria-hidden="true">
        <div className="launch-backdrop"/>
        <img className="launch-art" src={LOGO} alt="" width={220} height={220} ref={logoRef} fetchPriority="high"/>
        <canvas className="launch-particles" ref={canvasRef}/>
        <img className="launch-formed" src="/logo.png" alt="" ref={formedRef}/>
    </div>;
}
