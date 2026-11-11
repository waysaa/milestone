import React from 'react';
import {createRoot} from 'react-dom/client';
import {App} from './App';
import {MainVillageApp} from './MainVillageApp';
import './styles.css';

const retained=new URLSearchParams(location.search).get('worlds')==='retained';
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {retained?<App visualStyle="original"/>:<MainVillageApp visualStyle="original"/>}
  </React.StrictMode>,
);
