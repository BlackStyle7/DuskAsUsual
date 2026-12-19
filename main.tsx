import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DuskScene } from './scene';

createRoot(document.getElementById('root')!).render(
	<StrictMode>
		<DuskScene />
	</StrictMode>,
);
