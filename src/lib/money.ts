export const toMoneyFormat = (value: number, currency: string) => {
  const total= new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(value);

  return total.toString().split(/\s+/).reverse().join(" ");
}