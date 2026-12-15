import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './css/index.css';
import App from './components/App';
import { SiteProvider } from './components/utils/site';

const root = document.getElementById('root');
if (root) {
	createRoot(root).render(
		<StrictMode>
			<SiteProvider>
				<App />
			</SiteProvider>
		</StrictMode>
	);
}
