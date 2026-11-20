import React, { createContext, useContext, useEffect, useState } from 'react';
import type { CartItem } from '../types/domain';

const CART_STORAGE_KEY = 'bewaba_tarbia_cart_v1';

interface CartContextValue {
  items: CartItem[];
  totalQuantity: number;
  addItem: (productId: string, quantity?: number, maxQuantity?: number) => void;
  updateQuantity: (productId: string, quantity: number, maxQuantity?: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore invalid storage
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore quota errors
    }
  }, [items]);

  const addItem = (productId: string, quantity = 1, maxQuantity = 50) => {
    const cap = Math.max(1, Math.min(50, maxQuantity));
    setItems((prev) => {
      const existing = prev.find((it) => it.productId === productId);
      if (existing) {
        return prev.map((it) =>
          it.productId === productId
            ? { ...it, quantity: Math.min(cap, it.quantity + quantity) }
            : it,
        );
      }
      return [...prev, { productId, quantity: Math.min(cap, Math.max(1, quantity)) }];
    });
  };

  const updateQuantity = (productId: string, quantity: number, maxQuantity = 50) => {
    if (quantity <= 0) {
      removeItem(productId);
      return;
    }
    const cap = Math.max(1, Math.min(50, maxQuantity));
    setItems((prev) =>
      prev.map((it) =>
        it.productId === productId ? { ...it, quantity: Math.min(cap, quantity) } : it,
      ),
    );
  };

  const removeItem = (productId: string) => {
    setItems((prev) => prev.filter((it) => it.productId !== productId));
  };

  const clearCart = () => setItems([]);

  const totalQuantity = items.reduce((sum, it) => sum + it.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalQuantity,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
