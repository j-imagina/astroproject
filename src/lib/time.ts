export const timeTo12Format = (date: Date) => {
  const hours = date.getHours();
  const minutes = date.getMinutes();

  const period = hours >= 12 ? "PM" : "AM";
  const PHours = hours % 12 === 0 ? 12 : hours % 12;
  const pMinutes = minutes.toString().padStart(2, "0");
  return `${PHours}:${pMinutes} ${period}`;

}