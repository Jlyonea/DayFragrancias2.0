import { Link } from 'react-router-dom';
import { ChatIcon, EmailIcon, InstagramIcon, WhatsAppLogo } from '../../components/Icons';
import { contactConfig } from '../../config';
import { formatPhone } from '../../domain/format';
import { storeTitle, useBodyClasses, useDocumentTitle } from '../../hooks/usePage';

const WHATSAPP_GREETING = 'Olá! Vim pelo site da DayFragrâncias e gostaria de ajuda para escolher um perfume.';

const HIGHLIGHTS = [
  'Indicação de perfumes pelo seu gosto e ocasião',
  'Decants para testar antes de comprar o frasco',
  'Pagamento e entrega combinados diretamente com você',
];

function CheckIcon() {
  return (
	<svg
	  viewBox="0 0 24 24"
	  fill="none"
	  stroke="currentColor"
	  strokeWidth="2.5"
	  strokeLinecap="round"
	  strokeLinejoin="round"
	  aria-hidden="true"
	>
	  <path d="M20 6 9 17l-5-5"></path>
	</svg>
  );
}

function ArrowIcon() {
  return (
	<svg
	  className="contact-channel-arrow"
	  viewBox="0 0 24 24"
	  fill="none"
	  stroke="currentColor"
	  strokeWidth="2"
	  strokeLinecap="round"
	  strokeLinejoin="round"
	  aria-hidden="true"
	>
	  <path d="M5 12h14M13 6l6 6-6 6"></path>
	</svg>
  );
}

/** Port of Home/Contact.cshtml. */
export function ContactPage() {
  const { whatsAppDigits, instagramHandle, email } = contactConfig;
  const whatsAppUrl = `https://wa.me/${whatsAppDigits}?text=${encodeURIComponent(WHATSAPP_GREETING)}`;

  useDocumentTitle(storeTitle('Contato'));
  useBodyClasses('theme-home theme-landing page-contact');

  return (
	<section className="contact" aria-labelledby="contact-title">
	  <div className="contact-panel">
		<div className="contact-intro">
		  <span className="contact-eyebrow">Atendimento</span>
		  <h1 className="contact-title" id="contact-title">
			Vamos encontrar a sua fragrância
		  </h1>
		  <p className="contact-subtitle">
			Tire dúvidas, peça uma indicação ou finalize o seu pedido. O atendimento é feito de forma pessoal, do primeiro
			contato até a entrega.
		  </p>

		  <ul className="contact-highlights">
			{HIGHLIGHTS.map((text) => (
			  <li key={text}>
				<CheckIcon />
				<span>{text}</span>
			  </li>
			))}
		  </ul>

		  {whatsAppDigits && (
			<a className="contact-cta" href={whatsAppUrl} target="_blank" rel="noopener noreferrer">
			  <WhatsAppLogo />
			  <span>Conversar no WhatsApp</span>
			</a>
		  )}
		</div>

		<div className="contact-channels">
		  <h2 className="contact-channels-title">Canais de atendimento</h2>

		  {whatsAppDigits && (
			<a className="contact-channel contact-channel-whatsapp" href={whatsAppUrl} target="_blank" rel="noopener noreferrer">
			  <span className="contact-channel-icon">
				<ChatIcon />
			  </span>
			  <span className="contact-channel-body">
				<span className="contact-channel-label">WhatsApp</span>
				<span className="contact-channel-value">{formatPhone(whatsAppDigits)}</span>
				<span className="contact-channel-hint">Resposta mais rápida</span>
			  </span>
			  <ArrowIcon />
			</a>
		  )}

		  {instagramHandle && (
			<a
			  className="contact-channel contact-channel-instagram"
			  href={`https://www.instagram.com/${instagramHandle}`}
			  target="_blank"
			  rel="noopener noreferrer"
			>
			  <span className="contact-channel-icon">
				<InstagramIcon />
			  </span>
			  <span className="contact-channel-body">
				<span className="contact-channel-label">Instagram</span>
				<span className="contact-channel-value">@{instagramHandle}</span>
				<span className="contact-channel-hint">Novidades e lançamentos</span>
			  </span>
			  <ArrowIcon />
			</a>
		  )}

		  {email && (
			<a className="contact-channel contact-channel-email" href={`mailto:${email}`}>
			  <span className="contact-channel-icon">
				<EmailIcon />
			  </span>
			  <span className="contact-channel-body">
				<span className="contact-channel-label">E-mail</span>
				<span className="contact-channel-value">{email}</span>
				<span className="contact-channel-hint">Parcerias e assuntos gerais</span>
			  </span>
			  <ArrowIcon />
			</a>
		  )}
		</div>
	  </div>

	  <div className="contact-shortcuts">
		<p className="contact-shortcuts-text">Prefere olhar primeiro? Navegue pelas coleções.</p>
		<div className="contact-shortcuts-links">
		  <Link className="contact-shortcut contact-shortcut-male" to="/store/Catalog/Male">
			Masculino &rarr;
		  </Link>
		  <Link className="contact-shortcut contact-shortcut-female" to="/store/Catalog/Female">
			Feminino &rarr;
		  </Link>
		</div>
	  </div>
	</section>
  );
}
