import { useEffect } from 'react';
import { io } from 'socket.io-client';
export default function useWorkspaceSocket(workspaceId,onEvent){
 useEffect(()=>{if(!workspaceId)return;const token=localStorage.getItem('taskflow_token');const socket=io(import.meta.env.VITE_SOCKET_URL||'http://localhost:5000',{auth:{token},transports:['websocket','polling']});socket.on('connect',()=>socket.emit('workspace:join',workspaceId));socket.on('workspace:error',event=>onEvent({type:'error',...event}));socket.on('workspace:event',event=>onEvent({type:'event',...event}));return()=>socket.disconnect();},[workspaceId,onEvent]);
}
