let currentPort = 9000;

export function getFreePort() {
  return currentPort++;
}
