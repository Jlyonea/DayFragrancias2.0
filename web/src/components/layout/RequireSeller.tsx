import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSellerToken } from '../../auth/useSellerToken';

export const LOGIN_PATH = '/admin/login';

export function loginRedirectPath(pathname: string, search: string): string {
  return `${LOGIN_PATH}?returnUrl=${encodeURIComponent(pathname + search)}`;
}

/**
 * Seller-only area: without a non-expired token nothing of the protected layout is rendered
 * (not even the header links); the visitor goes straight to the login page.
 */
export function RequireSeller({ children }: { children: ReactNode }) {
  const token = useSellerToken();
  const location = useLocation();

  if (!token) {
	return <Navigate to={loginRedirectPath(location.pathname, location.search)} replace />;
  }

  return <>{children}</>;
}
