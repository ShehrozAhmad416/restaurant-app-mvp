import { useCallback, useEffect, useMemo, useState } from 'react';
import { TIME_SLOTS } from '../data/tables';
import { useAuth } from '../context/AuthContext';
import { reservationApi } from '../api/services';
import useApi from './useApi';
import { addDays, isAtLeastOneHourAhead, isPastDate, toISODate } from '../utils/date';
import { isValidPkMobile } from '../utils/validation';

export const MIN_PARTY = 1;
export const MAX_PARTY = 12;
const BOOKING_DAYS = 7;

/**
 * All reservation logic, so ReservationScreen only renders UI.
 * A2: availability, booking, My Reservations and cancelling all go through the server.
 * The quick checks below give instant feedback; the server's checks are the ones that count
 * (e.g. it returns 409 if someone else booked the table a moment ago).
 * Returns data and functions only — never JSX.
 */
export default function useReservation() {
  const { user } = useAuth();

  const [date, setDate] = useState(() => toISODate(addDays(new Date(), 1)));
  const [timeSlot, setTimeSlot] = useState(null);
  const [partySize, setPartySizeState] = useState(2);
  const [contact, setContact] = useState({ name: user?.name ?? '', phone: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const dates = useMemo(
    () => Array.from({ length: BOOKING_DAYS }, (_, i) => toISODate(addDays(new Date(), i))),
    [],
  );

  // GET /api/reservations/availability — re-runs when the date or party size changes.
  const availability = useApi(() => reservationApi.availability(date, partySize), [date, partySize]);

  // GET /api/reservations/my
  const mine = useApi(() => reservationApi.my(), []);

  const slots = useMemo(() => {
    const fromServer = new Map((availability.data?.slots || []).map((s) => [s.timeSlot, s]));
    return TIME_SLOTS.map((slot) => {
      const info = fromServer.get(slot);
      const tooSoon = !isAtLeastOneHourAhead(date, slot);
      return {
        slot,
        table: info?.table || null,
        tooSoon,
        disabled: tooSoon || !info || !info.available,
      };
    });
  }, [availability.data, date]);

  const selectedTable = useMemo(() => slots.find((s) => s.slot === timeSlot)?.table || null, [slots, timeSlot]);

  // If the chosen slot becomes unavailable after a refresh, clear it.
  useEffect(() => {
    if (timeSlot && slots.find((s) => s.slot === timeSlot)?.disabled) setTimeSlot(null);
  }, [slots, timeSlot]);

  const selectDate = useCallback((iso) => {
    setDate(iso);
    setTimeSlot(null);
    setErrors((prev) => ({ ...prev, date: undefined, timeSlot: undefined, server: undefined }));
  }, []);

  const selectTimeSlot = useCallback((slot) => {
    setTimeSlot(slot);
    setErrors((prev) => ({ ...prev, timeSlot: undefined, server: undefined }));
  }, []);

  const setPartySize = useCallback((size) => {
    setPartySizeState(Math.max(MIN_PARTY, Math.min(MAX_PARTY, size)));
    setTimeSlot(null); // availability depends on party size
  }, []);

  const updateContact = useCallback((field, value) => {
    setContact((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined, server: undefined }));
  }, []);

  const validate = useCallback(() => {
    const next = {};
    if (isPastDate(date)) next.date = 'The date cannot be in the past.';
    if (partySize < MIN_PARTY || partySize > MAX_PARTY) next.partySize = 'Party size must be 1 to 12.';
    if (!timeSlot) next.timeSlot = 'Choose a time slot.';
    else if (!isAtLeastOneHourAhead(date, timeSlot)) next.timeSlot = 'Bookings must be at least 1 hour ahead.';
    else if (!selectedTable) next.timeSlot = 'No table is free at that time. Pick another slot.';
    if (!contact.name.trim()) next.name = 'Enter a name for the booking.';
    if (!isValidPkMobile(contact.phone)) next.phone = 'Use the format 03XX-XXXXXXX.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }, [date, partySize, timeSlot, selectedTable, contact]);

  // POST /api/reservations. Returns the saved booking, or null if it failed.
  const createReservation = useCallback(async () => {
    if (!validate()) return null;
    setSubmitting(true);
    try {
      const saved = await reservationApi.create({
        date,
        timeSlot,
        partySize,
        name: contact.name.trim(),
        phone: contact.phone.trim(),
        table: selectedTable.id,
      });
      setTimeSlot(null);
      mine.refetch({ silent: true });
      availability.refetch({ silent: true });
      return saved;
    } catch (error) {
      // 409 = the table was booked by someone else in the meantime.
      setErrors({ server: error.message });
      availability.refetch({ silent: true });
      return null;
    } finally {
      setSubmitting(false);
    }
  }, [validate, date, timeSlot, partySize, contact, selectedTable, mine, availability]);

  // PATCH /api/reservations/:id/cancel
  const cancelReservation = useCallback(
    async (id) => {
      try {
        await reservationApi.cancel(id);
      } catch (error) {
        setErrors({ server: error.message });
      } finally {
        mine.refetch({ silent: true });
        availability.refetch({ silent: true });
      }
    },
    [mine, availability],
  );

  const refresh = useCallback(
    () => Promise.all([mine.refetch({ silent: true }), availability.refetch({ silent: true })]),
    [mine, availability],
  );

  return {
    dates,
    date,
    selectDate,
    slots,
    slotsLoading: availability.loading,
    slotsError: availability.error,
    timeSlot,
    selectTimeSlot,
    partySize,
    setPartySize,
    contact,
    updateContact,
    selectedTable,
    errors,
    validate,
    submitting,
    createReservation,
    cancelReservation,
    myReservations: mine.data || [],
    myReservationsLoading: mine.loading,
    myReservationsError: mine.error,
    refresh,
  };
}
