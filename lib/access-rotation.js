export const ACCESS_CODES = ["2847", "5193", "7602", "9418"];
export const ROTATION_START_UTC = Date.UTC(2024, 0, 1, 0, 0, 0, 0);
const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

export function getWeekSignature(date = new Date()) {
  const currentUtc = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    0,
    0,
    0,
    0
  );

  return Math.floor((currentUtc - ROTATION_START_UTC) / MS_PER_WEEK);
}

export function getRotationState(date = new Date()) {
  const weekSignature = getWeekSignature(date);
  const rotationIndex = ((weekSignature % ACCESS_CODES.length) + ACCESS_CODES.length) % ACCESS_CODES.length;

  return {
    weekSignature,
    rotationIndex,
    activeCode: ACCESS_CODES[rotationIndex]
  };
}
