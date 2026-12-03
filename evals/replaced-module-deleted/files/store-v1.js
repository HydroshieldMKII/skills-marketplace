const items = [
  { id: 1, name: "espresso" },
  { id: 2, name: "latte" },
];

export function getItems(callback) {
  setImmediate(() => callback(null, items));
}
