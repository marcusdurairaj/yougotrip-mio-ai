import './style.css';
import '../public/private-builder/wishlist.css';
import '../public/departure/departure.css';
import './conversation-focus.css';
import './customer-experience.css';
import './travel-studio.css';
import './editorial-escape.css';
import type {ReactNode} from 'react';
export const metadata={title:'Mio AI | Your Travel Architect'};
export default function Layout({children}:{children:ReactNode}){return <html lang="en"><body>{children}</body></html>}
