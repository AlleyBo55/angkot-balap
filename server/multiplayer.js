import {createRaceServer} from './raceRoom.js'

const host=process.env.HOST||(process.env.NODE_ENV==='production'?'0.0.0.0':'127.0.0.1')
const port=Number(process.env.PORT||2567)
const server=createRaceServer(true)
await server.listen(port,host)
console.log('Angkot Balap multiplayer listening on http://'+host+':'+server.transport.server.address().port)
