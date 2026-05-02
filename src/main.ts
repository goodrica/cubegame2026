import './style.css';

import { ChromaCubeApp } from './app/ChromaCubeApp';

const root = document.querySelector<HTMLDivElement>('#app');

if (!root) {
  throw new Error('App root element was not found.');
}

const app = new ChromaCubeApp(root);
app.start();
