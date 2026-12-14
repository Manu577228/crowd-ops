import {contract,socketEvents} from './contract.js';
export async function connectLive(session,handlers,mapping=contract.socket,createSocket){
  if(!mapping){handlers.status('Not configured');return ()=>{};}
  const io=createSocket??(await import('socket.io-client')).io;
  const socket=io(mapping.url,{...mapping.options(session),autoConnect:false});
  socket.on('connect',()=>handlers.status('Connected'));
  socket.on('disconnect',()=>handlers.status('Disconnected'));
  socket.on('connect_error',()=>handlers.status('Connection unavailable'));
  socket.on(socketEvents.alert,raw=>{try{handlers.alert(mapping.readAlert(raw));}catch{if(handlers.invalid)handlers.invalid('Unrecognized alert payload');else handlers.status('Invalid alert payload');}});
  socket.on(socketEvents.occupancy,raw=>{try{handlers.occupancy(mapping.readOccupancy(raw));}catch{if(handlers.invalid)handlers.invalid('Unrecognized live occupancy payload');else handlers.status('Invalid occupancy payload');}});
  socket.connect();
  return ()=>{socket.removeAllListeners();socket.disconnect();};
}
