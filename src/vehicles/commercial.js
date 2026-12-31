import {wagon} from './wagon.js'
import {blindvan} from './blindvan.js'
import {pickup} from './pickup.js'
import {truck} from './truck.js'

export const commercialBodies={box:truck,van:blindvan,wagon,pickup}
export const cabs=Object.fromEntries(Object.values(commercialBodies).map(type=>[type.cab,type]))
