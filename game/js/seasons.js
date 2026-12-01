// The calendar: four seasons of ten days, a three-day weather forecast,
// rain and frost. One job: what day it is and what the sky will do.
// The Game advances the clock; this module decides the weather.

import { DAYS_PER_SEASON, SEASONS } from './config.js';

// Weather kinds. rain waters beds for free; frost threatens unprotected
// crops that night (winter only); sun is a plain growing day.
export const WEATHER = {
  sun: { id: 'sun', label: 'Sunny', icon: '☀' },
  rain: { id: 'rain', label: 'Rain', icon: '☂' },
  frost: { id: 'frost', label: 'Frost', icon: '❄' },
  cloud: { id: 'cloud', label: 'Cloudy', icon: '☁' },
};

// Roll one day's weather for a season. Winter can frost; spring and
// autumn rain often; summer is mostly sun with the odd shower.
export function rollWeather(rng, seasonId) {
  const roll = rng.next();
  if (seasonId === 'winter') {
    if (roll < 0.22) return 'frost';
    if (roll < 0.42) return 'rain';
    if (roll < 0.62) return 'cloud';
    return 'sun';
  }
  if (seasonId === 'summer') {
    if (roll < 0.16) return 'rain';
    if (roll < 0.3) return 'cloud';
    return 'sun';
  }
  if (seasonId === 'spring') {
    if (roll < 0.3) return 'rain';
    if (roll < 0.5) return 'cloud';
    return 'sun';
  }
  // autumn
  if (roll < 0.34) return 'rain';
  if (roll < 0.52) return 'cloud';
  return 'sun';
}

// Build the forecast: today's weather plus the next two days, rolled
// from the game's RNG so a seed replays the same year.
export function makeForecast(rng, seasonId) {
  return [rollWeather(rng, seasonId), rollWeather(rng, seasonId), rollWeather(rng, seasonId)];
}

// Advance one day. Returns { festival: season|null, yearEnd: boolean }.
// A festival fires at the end of day 10 of each season; the year ends
// after winter's festival.
export function advanceDay(game) {
  game.day += 1;
  game.forecast.shift();
  game.forecast.push(rollWeather(game.rng, SEASONS[game.seasonIdx].id));
  if (game.day > DAYS_PER_SEASON) {
    const finished = SEASONS[game.seasonIdx];
    game.day = 1;
    game.seasonIdx += 1;
    if (game.seasonIdx >= SEASONS.length) {
      game.seasonIdx = SEASONS.length - 1;
      return { festival: finished, yearEnd: true };
    }
    return { festival: finished, yearEnd: false };
  }
  return { festival: null, yearEnd: false };
}

// The festival verdict: did this season's harvests meet the quota?
export function festivalResult(game, season) {
  const met = game.harvestsThisSeason >= season.quota;
  if (met) {
    game.stars += 1;
    game.coins += 15;
  }
  game.harvestsThisSeason = 0;
  return met;
}

export function dayLabel(game) {
  const season = SEASONS[game.seasonIdx];
  return `${season.name} · Day ${game.day} / ${DAYS_PER_SEASON}`;
}

export function todayWeather(game) {
  return game.forecast[0];
}
