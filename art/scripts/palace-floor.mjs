import sharp from 'sharp';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<defs>
<filter id="marble"><feTurbulence type="fractalNoise" baseFrequency=".009 .024" numOctaves="5" seed="12"/><feColorMatrix type="saturate" values="0"/></filter>
<linearGradient id="stone" x2="1" y2="1"><stop stop-color="#dfd0ad"/><stop offset=".45" stop-color="#e5d7b9"/><stop offset="1" stop-color="#b9ac92"/></linearGradient>
<g id="leaf"><path d="M256 256 Q188 213 256 148 Q324 213 256 256Z" fill="#326368" stroke="#ad8042" stroke-width="5"/><path d="M256 248V174" stroke="#d7b477" stroke-width="3"/></g>
</defs>
<path fill="url(#stone)" d="M0 0h512v512H0z"/>
<path filter="url(#marble)" opacity=".16" d="M0 0h512v512H0z"/>
<path d="M5 5H507V507H5z M20 20H492V492H20z" fill="none" stroke="#9e783e" stroke-width="4"/>
<path d="M256 39L473 256 256 473 39 256Z" fill="#aa905d" fill-opacity=".26" stroke="#8c6935" stroke-width="5"/>
<path d="M256 60L452 256 256 452 60 256Z" fill="none" stroke="#b48b48" stroke-width="3"/>
<use href="#leaf"/><use href="#leaf" transform="rotate(90 256 256)"/><use href="#leaf" transform="rotate(180 256 256)"/><use href="#leaf" transform="rotate(270 256 256)"/>
<circle cx="256" cy="256" r="15" fill="#d9b36b" stroke="#846131" stroke-width="4"/>
</svg>`;
await sharp(Buffer.from(svg)).webp({quality: 92}).toFile('apps/web/public/assets/textures/tower/palace-floor.webp');
