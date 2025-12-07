export function humanMs(ms: number) {
  let milliseconds = Math.abs(ms);

  const oneSecond = 1000;
  const oneMinute = oneSecond * 60;
  const oneHour = oneMinute * 60;

  const hours = Math.floor(milliseconds / oneHour);
  milliseconds -= hours * oneHour;
  const minutes = Math.floor(milliseconds / oneMinute);
  milliseconds -= minutes * oneMinute;
  const seconds = Math.floor(milliseconds / oneSecond);
  milliseconds -= seconds * oneSecond;
  const leftMs = milliseconds.toFixed(0);

  const value = [hours, minutes, seconds].map(val => val.toString().padStart(2, "0")).join(":");

  return `${value}.${leftMs.padStart(3, "0")}`;
}