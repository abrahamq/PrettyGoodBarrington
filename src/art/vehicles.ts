// The cars and the truck parked on Main Street. Each is one painted PNG in public/assets/sprites/<key>.png, seen from the
// side, with its wheels on the bottom row over a shadow. src/data/schedules.ts says which days each is parked there.
// The red car is the blue one repainted and turned around. The junk truck was drawn from Meghan's photos.
export const VEHICLE_KEYS = ['car-blue', 'car-red', 'junk-truck'] as const;

export type VehicleKey = typeof VEHICLE_KEYS[number];
