// Adds up a list of numbers. An empty or missing list adds up to 0.
export function sum(numbers = []) {
  return numbers.reduce((total, n) => total + n, 0);
}
