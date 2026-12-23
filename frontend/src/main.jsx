import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { UserProvider } from './context/UserContext';
import { FavouritesProvider } from './context/FavouritesContext';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <UserProvider>
        <FavouritesProvider>
          <App />
        </FavouritesProvider>
      </UserProvider>
    </BrowserRouter>
  </StrictMode>
);