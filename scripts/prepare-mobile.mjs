// The app has no server on the phone, so start from the client-rendered page.
import { copyFileSync } from 'node:fs';

const dir = 'dist/dryfruits-frontend/browser';
copyFileSync(`${dir}/index.csr.html`, `${dir}/index.html`);
