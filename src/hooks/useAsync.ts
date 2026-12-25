import {useEffect,useState} from 'react';
export function useAsync<T>(fn:()=>Promise<T>){
 const [data,setData]=useState<T>();const [error,setError]=useState(false);
 useEffect(()=>{let live=true;fn().then(d=>{if(live)setData(d)}).catch(()=>{if(live)setError(true)});return()=>{live=false}},[]);
 return{data,error,loading:!data&&!error};
}
