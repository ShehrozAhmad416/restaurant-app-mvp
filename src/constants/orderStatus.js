// Order lifecycle. The SERVER enforces these rules (PATCH /api/orders/:id/status);
// the app uses the same table only to decide which buttons to show.
export const ORDER_STATUS = {
  PENDING: 'Pending',
  PREPARING: 'Preparing',
  READY: 'Ready',
  SERVED: 'Served',
  CANCELLED: 'Cancelled',
};

export const STATUS_FLOW = [ORDER_STATUS.PENDING, ORDER_STATUS.PREPARING, ORDER_STATUS.READY, ORDER_STATUS.SERVED];

// Forward only. Cancel is allowed only while the order is still Pending.
export const ALLOWED_TRANSITIONS = {
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.READY],
  [ORDER_STATUS.READY]: [ORDER_STATUS.SERVED],
  [ORDER_STATUS.SERVED]: [],
  [ORDER_STATUS.CANCELLED]: [],
};

export const RESERVATION_STATUS = {
  PENDING: 'Pending',
  ACCEPTED: 'Accepted',
  DECLINED: 'Declined',
  CANCELLED: 'Cancelled',
};

// How often the Order Tracking screen asks the server for new statuses.
export const ORDER_POLL_INTERVAL_MS = 10000;

export const isTerminalStatus = (status) => ALLOWED_TRANSITIONS[status]?.length === 0;
