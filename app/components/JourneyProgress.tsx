'use client';
type Props={mode:'chat'|'plan'|'reset';planning:boolean;awaitingBudget:boolean};
const flightPath='M 75 123 C 218 117 222 42 365 47 S 529 90 641 39';
function Plane(){
 return <path d="M 24 0 L 5 -3 L -8 -18 L -13 -18 L -7 -3 L -22 -5 L -26 -11 L -29 -11 L -27 0 L -29 11 L -26 11 L -22 5 L -7 3 L -13 18 L -8 18 L 5 3 L 24 0 Z" fill="#f3cf87" stroke="#fff0c7" strokeWidth=".7" strokeLinejoin="round"/>;
}
function FlightScene(){
 return <div className="mio-flight-scene" aria-hidden="true">
   <div className="mio-flight-label"><span className="mio-flight-beacon"/> MIO / IN FLIGHT</div>
   <svg viewBox="0 0 720 180" className="mio-flight-art" focusable="false" aria-hidden="true">
     <circle cx="565" cy="60" r="30" fill="#e3b76c" opacity=".13"/>
     <circle cx="565" cy="60" r="21" fill="#e3b76c" opacity=".19"/>
     <circle cx="565" cy="60" r="13" fill="#f4cb88" opacity=".85"/>
     <g fill="#dbe7f7" opacity=".52"><circle cx="112" cy="36" r="1.2"/><circle cx="198" cy="22" r="1.1"/><circle cx="316" cy="29" r="1.2"/><circle cx="465" cy="19" r="1.1"/><circle cx="662" cy="85" r="1.2"/></g>
     <g className="mio-flight-cloud" fill="#8196b0" opacity=".16">
       <path d="M-30 77 Q-15 64 9 69 Q23 49 43 66 Q58 60 76 78 Z"/>
       <path d="M340 94 Q355 79 376 83 Q395 59 414 84 Q437 77 454 94 Z"/>
       <path d="M600 29 Q615 17 632 21 Q645 4 661 21 Q681 15 696 29 Z"/>
     </g>
     <path d="M0 149 L70 118 115 139 200 100 267 142 352 111 430 146 525 99 590 137 654 112 720 136 V180 H0Z" fill="#20364e"/>
     <path d="M0 165 L96 142 176 168 268 140 355 164 434 145 520 168 606 142 720 161 V180 H0Z" fill="#13283e"/>
     <path d="M0 174 Q180 159 360 174 T720 174 V180 H0Z" fill="#0c1b2d"/>
     <path d={flightPath} fill="none" stroke="#c9aa70" strokeWidth="1.6" strokeDasharray="4 7" opacity=".68"/>
     <circle cx="75" cy="123" r="5" fill="#14243a" stroke="#e2bd76" strokeWidth="1.6"/>
     <circle cx="641" cy="39" r="9" fill="none" stroke="#e2bd76" opacity=".35"/>
     <circle cx="641" cy="39" r="4" fill="#e2bd76"/>
     <g className="mio-flight-plane">
       <Plane/>
       <animateMotion dur="4.8s" repeatCount="indefinite" path={flightPath} rotate="auto"/>
     </g>
     <g className="mio-flight-plane-static" transform="translate(365 47)"><Plane/></g>
   </svg>
   <div className="mio-flight-caption">Every journey starts somewhere.</div>
 </div>;
}
export default function JourneyProgress({mode,planning,awaitingBudget}:Props){
 const waiting=mode==='plan'&&awaitingBudget;
 const title=waiting?'Your decision is needed':mode==='reset'?'Starting a new trip':mode==='chat'?'Mio is reviewing your message':planning?'Designing your personalised itinerary':'Preparing your trip plan';
 const description=waiting?'Choose whether to adjust your preferences or explore your itinerary.':mode==='reset'?'Clearing the current trip so you can start again.':mode==='chat'?'Checking your preferences and preparing the next response.':planning?'Building your day-by-day journey and checking the itinerary.':'Checking your trip brief, route and planning budget. This may take a moment.';
 return <div className="mio-journey-progress" role="status" aria-live="polite" aria-atomic="true">
   {!waiting&&mode==='plan'&&<FlightScene/>}
   <div className="mio-progress-copy"><span className="mio-progress-mark" aria-hidden="true">✦</span><div><strong>{title}</strong><p>{description}</p></div>{!waiting&&<span className="mio-flight-dots" aria-hidden="true"><i/><i/><i/></span>}</div>
 </div>;
}
