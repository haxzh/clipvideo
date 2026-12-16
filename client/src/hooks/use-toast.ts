import { createContext, useContext, useState, ReactNode } from 'react';

interface Toast {
  id: string;
  title: string;
  description?: string;
  action?: ReactNode;
}

interface ToastContextValue {
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const useToast = (): ToastContextValue => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = (toast: Omit<Toast, 'id'>) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, ...toast }]);
    // Auto-remove after 5 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
      {children}
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="rounded-2xl bg-[var(--color-paper-2)] p-4 shadow-lg max-w-md transform translate-y-1 opacity-100 transition-all duration-500"
          style={{
            transform: 'translateY(0)',
            opacity: 1,
          }}
        >
          <div className="flex items-start gap-3">
            {/* Default icon - can be overridden */}
            <div className="w-8 h-8 rounded bg-[var(--color-accent)] flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-[var(--color-accent-ink)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium">{toast.title}</p>
              {toast.description && <p className="text-sm text-muted-foreground line-clamp-2">{toast.description}</p>}
            </div>
          </div>
        </div>
      ))}
    </ToastContext.Provider>
  );
};