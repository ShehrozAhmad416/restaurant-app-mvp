// Question 7: a pure reducer. It never mutates `state`; every branch returns
// a new object (or the same object when nothing changes).

export const CART_ACTIONS = {
  ADD_ITEM: 'ADD_ITEM',
  REMOVE_ITEM: 'REMOVE_ITEM',
  INCREMENT: 'INCREMENT',
  DECREMENT: 'DECREMENT',
  UPDATE_NOTE: 'UPDATE_NOTE',
  CLEAR_CART: 'CLEAR_CART',
  APPLY_PROMO: 'APPLY_PROMO',
  REMOVE_PROMO: 'REMOVE_PROMO',
};

export const initialCartState = {
  items: [], // [{ id, name, price, quantity, note }]
  promoCode: null,
  discountPercent: 0,
};

const updateItem = (items, id, update) =>
  items.map((line) => (line.id === id ? { ...line, ...update(line) } : line));

export function cartReducer(state, action) {
  switch (action.type) {
    case CART_ACTIONS.ADD_ITEM: {
      const menuItem = action.payload;
      if (!menuItem || !menuItem.isAvailable) return state;
      const exists = state.items.some((line) => line.id === menuItem.id);
      if (exists) {
        return {
          ...state,
          items: updateItem(state.items, menuItem.id, (line) => ({ quantity: line.quantity + 1 })),
        };
      }
      return {
        ...state,
        items: [
          ...state.items,
          { id: menuItem.id, name: menuItem.name, price: menuItem.price, quantity: 1, note: '' },
        ],
      };
    }

    case CART_ACTIONS.REMOVE_ITEM:
      return { ...state, items: state.items.filter((line) => line.id !== action.payload.id) };

    case CART_ACTIONS.INCREMENT:
      return {
        ...state,
        items: updateItem(state.items, action.payload.id, (line) => ({ quantity: line.quantity + 1 })),
      };

    case CART_ACTIONS.DECREMENT: {
      // Removes the item when its quantity reaches zero.
      const items = state.items
        .map((line) => (line.id === action.payload.id ? { ...line, quantity: line.quantity - 1 } : line))
        .filter((line) => line.quantity > 0);
      return { ...state, items };
    }

    case CART_ACTIONS.UPDATE_NOTE:
      return {
        ...state,
        items: updateItem(state.items, action.payload.id, () => ({ note: action.payload.note })),
      };

    case CART_ACTIONS.CLEAR_CART:
      return initialCartState;

    case CART_ACTIONS.APPLY_PROMO: {
      // A2: the code is checked by the server first (POST /api/promo/validate);
      // the reducer stores the result. The server checks it again when the order is placed.
      const code = (action.payload.code || '').trim().toUpperCase();
      const percent = Number(action.payload.discountPercent);
      if (!code || !Number.isFinite(percent) || percent <= 0 || percent > 100) return state;
      return { ...state, promoCode: code, discountPercent: percent };
    }

    case CART_ACTIONS.REMOVE_PROMO:
      return { ...state, promoCode: null, discountPercent: 0 };

    default:
      return state;
  }
}

export default cartReducer;
