import { bootstrapApplication } from '@angular/platform-browser';
import { provideZonelessChangeDetection } from '@angular/core';
import { AppComponent } from './app/app';
import { loadGpu } from './app/render/renderer-kind';

// Dev-only WebGPU A/B (render/renderer-kind.ts): its chunk loads before the first board; a no-op otherwise.
loadGpu().catch((e) => console.error(e))
  .then(() => bootstrapApplication(AppComponent, { providers: [provideZonelessChangeDetection()] }))
  .catch((e) => console.error(e));
