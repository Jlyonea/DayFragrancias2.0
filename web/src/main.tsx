import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './styles/site.css';
import './styles/storefront.css';
import './styles/seller.css';
import './styles/layout.css';
import { App } from './App';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Root element #root not found.');
}

createRoot(root).render(
  <StrictMode>
	<BrowserRouter>
	  <App />
	</BrowserRouter>
  </StrictMode>,
);
