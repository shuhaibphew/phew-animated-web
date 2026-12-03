export const shots = [
  { id: "strawberry", name: "Strawberry", start: 0 },
  { id: "tropical", name: "Tropical fruits", start: 5.5 },
  { id: "in-hand", name: "In hand", start: 10.5 },
  { id: "collection", name: "The collection", start: 14 },
] as const;
export const duration = 21;
export function shotAt(time: number) {
  return time < shots[1].start ? 0 : time < shots[2].start ? 1 : time < shots[3].start ? 2 : 3;
}
