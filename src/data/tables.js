// Tables now come from the server (GET /api/tables).
// Only the list of bookable hourly slots stays in the app, for the slot grid layout.
export const TIME_SLOTS = [
  '12:00', '13:00', '14:00', '15:00', '16:00', '17:00',
  '18:00', '19:00', '20:00', '21:00', '22:00',
];

export const ROLES = {
  CUSTOMER: 'customer',
  MANAGER: 'manager',
};
