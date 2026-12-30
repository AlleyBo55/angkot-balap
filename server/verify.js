import {readFileSync} from 'node:fs'
import {verifier} from './verification.js'
export {Invalid} from './verification.js'
const bytes=readFileSync(new URL('../public/roads.bin',import.meta.url))
export const {course,verify,presetCourses}=verifier(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
