import {featuredGreetings,additionalGreetings} from '../../lib/welcome-greetings.mjs';

export default function LanguageWelcome(){
 return <div className="mio-language-welcome">
  <p id="mio-language-help" className="mio-language-help">Chat with Mio in your preferred language. No need to switch to English.</p>
  <div className="mio-language-featured" aria-label="Multilingual greetings">
   {featuredGreetings.map(g=><span key={g.lang} title={g.name}><bdi lang={g.lang} dir="auto">{g.text}</bdi></span>)}
  </div>
  <details className="mio-language-more">
   <summary>More greetings</summary>
   <ul aria-label="Greetings from around the world">
    {additionalGreetings.map(g=><li key={g.lang}><bdi lang={g.lang} dir="auto">{g.text}</bdi><span>{g.name}</span></li>)}
   </ul>
  </details>
 </div>;
}
