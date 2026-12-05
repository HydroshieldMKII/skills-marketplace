// Applies a percentage discount to a price. 20 means 20%.
export function applyDiscount(price, percent) {
  const theDiscountedPriceValue = price - price * percent;
  return theDiscountedPriceValue;
}
