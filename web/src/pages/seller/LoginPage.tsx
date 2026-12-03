import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, api } from '../../api/client';
import { safeReturnUrl, setToken } from '../../auth/token';
import { useSellerToken } from '../../auth/useSellerToken';
import { SellerLayout } from '../../components/layout/SellerLayout';
import { sellerTitle, useBodyClasses, useDocumentTitle } from '../../hooks/usePage';

const LOGIN_FAILED_MESSAGE = 'Não foi possível entrar. Tente novamente.';

function LoginForm({ returnUrl }: { returnUrl: string }) {
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
	event.preventDefault();
	if (submitting) {
	  return;
	}

	setSubmitting(true);
	setError(null);
	try {
	  const { token } = await api.sellerAuth(pin);
	  setToken(token);
	  navigate(returnUrl, { replace: true });
	} catch (caught: unknown) {
	  setError(caught instanceof ApiError ? caught.message : LOGIN_FAILED_MESSAGE);
	  setPin('');
	  setSubmitting(false);
	}
  };

  return (
	<section className="seller-login">
	  <form method="post" className="seller-login-card" onSubmit={onSubmit}>
		<h1 className="seller-login-title">Área do vendedor</h1>
		<p className="seller-login-text">Digite o PIN para acessar o catálogo de consulta.</p>

		<label className="seller-login-label" htmlFor="seller-pin">
		  PIN
		</label>
		<input
		  id="seller-pin"
		  className="seller-login-input"
		  type="password"
		  name="pin"
		  inputMode="numeric"
		  autoComplete="current-password"
		  autoFocus
		  required
		  value={pin}
		  onChange={(event) => setPin(event.target.value)}
		/>

		{error && (
		  <p className="seller-login-error" role="alert">
			{error}
		  </p>
		)}

		<button type="submit" className="seller-login-button" disabled={submitting}>
		  Entrar
		</button>
	  </form>
	</section>
  );
}

/** Port of Seller/Login.cshtml. Public page: renders the seller layout in its signed-out form. */
export function LoginPage() {
  const [params] = useSearchParams();
  const token = useSellerToken();
  const returnUrl = safeReturnUrl(params.get('returnUrl'));

  useDocumentTitle(sellerTitle('Entrar'), true);
  useBodyClasses('theme-home theme-landing');

  if (token) {
	return <Navigate to={returnUrl} replace />;
  }

  return (
	<SellerLayout signedIn={false}>
	  <LoginForm returnUrl={returnUrl} />
	</SellerLayout>
  );
}
