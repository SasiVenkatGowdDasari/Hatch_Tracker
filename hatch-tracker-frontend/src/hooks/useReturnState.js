import {useState,useEffect} from "react";
import {useLocation} from "react-router-dom";
const cache=new Map();
export default function useReturnState(name,initial){
 const {key}=useLocation(); const id=key+":"+name;
 const [value,setValue]=useState(()=>cache.has(id)?cache.get(id):typeof initial==="function"?initial():initial);
 useEffect(()=>{cache.set(id,value);if(cache.size>200)cache.delete(cache.keys().next().value);},[id,value]);
 return [value,setValue];
}
