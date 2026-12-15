import '@reclaimprotocol/design/tokens.css';
import '@reclaimprotocol/design/fonts.css';
import '@reclaimprotocol/design/css';
import {themeInitScript} from '@reclaimprotocol/design/behaviors';
import {Behaviors} from './behaviors.jsx';

export const metadata = {title: 'Next.js consumer'};

export default function RootLayout({children}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{__html: themeInitScript()}} />
      </head>
      <body>
        <Behaviors />
        <div className="rc-surface" data-theme-root>
          {children}
        </div>
      </body>
    </html>
  );
}
