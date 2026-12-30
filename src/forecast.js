import {storage} from './storage.js'

export const weatherLabels={
 clear:'Broad daylight',random:'Random',hot:'Heat haze',
 gloom:'Gloomy dark rain',rain:'Daylight rain',storm:'Tornado storm',
 night:'Normal night','night-rain':'Night rain',citylight:'Night city lights',
 'night-fog':'Foggy night','night-fog-rain':'Foggy night rain',
 horror:'Horror night','horror-rain':'Horror rainy night'
}
// Midnight is a race rule and never part of a random weather roll.
export const raceLabels={...weatherLabels,midnight:'Midnight Race'}
export const raceWeather=(midnight,previous)=>midnight?'midnight':forecast(undefined,previous)
export function midnightMode(query,saved=storage.getItem('midnight')){
 // A shared race link may override the device for this visit only.
 return query.has('midnight')?query.get('midnight')!=='0':saved!=='off'
}
export function weatherMode(){
 const mode=storage.getItem('weather')
 return Object.hasOwn(weatherLabels,mode)?mode:'clear'
}
// Keep previous forecasts out of the next roll, including restarts. This
// randomness belongs to rendering only and never enters recorded inputs.
export function forecast(mode=weatherMode(),previous,roll=Math.random()){
 if(mode!=='random')return Object.hasOwn(weatherLabels,mode)?mode:'clear'
 const choices=Object.keys(weatherLabels).filter(v=>v!=='random'&&v!==previous)
 return choices[Math.max(0,Math.min(choices.length-1,Math.floor(roll*choices.length)))]
}
